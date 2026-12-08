"""Reporting is durable, scoped to the answer owner, and subject to retention."""
from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

CID = "feedback-owner-client"


@pytest.fixture()
def client(fresh_env, monkeypatch):
    from app import main
    from app.security import limiter

    async def hold_background_purge():
        # Retention is invoked explicitly below; avoid a startup-job race with test rows.
        await asyncio.Event().wait()

    monkeypatch.setattr(main, "_retention_loop", hold_background_purge)
    limiter.reset()
    with TestClient(main.create_app(), raise_server_exceptions=False) as instance:
        yield instance


@pytest.fixture()
def answer(client):
    from app.db import Conversation, Message, session_scope
    with session_scope() as db:
        conversation = Conversation(client_id=CID)
        db.add(conversation)
        db.flush()
        question = Message(conversation_id=conversation.id, role="user", content="A test question")
        response = Message(conversation_id=conversation.id, role="assistant",
                           content="The actual stored answer", meta={"category": "general"})
        db.add_all([question, response])
        db.flush()
        return {"conversation": conversation.id, "message": response.id, "question": question.id}


def test_feedback_and_reports_require_answer_ownership(client, answer):
    from app.db import ContentReport, Feedback, session_scope
    payload = {"message_id": answer["message"], "client_id": CID, "rating": -1}
    for path, body in [("/api/feedback", payload),
                       ("/api/reports", {**payload, "reason": "unsafe"})]:
        assert client.post(path, json={**body, "client_id": "another-browser-client"}).status_code == 404
        assert client.post(path, json={**body, "message_id": answer["question"]}).status_code == 404
        assert client.post(path, json={**body, "message_id": "missing-answer"}).status_code == 404
        assert client.post(path, json={**body, "client_id": "!"}).status_code == 422
    with session_scope() as db:
        assert db.scalar(select(func.count()).select_from(Feedback)) == 0
        assert db.scalar(select(func.count()).select_from(ContentReport)) == 0


def test_report_stores_server_answer_and_reaches_protected_review(client, answer):
    from app.db import ContentReport, session_scope
    response = client.post("/api/reports", json={"message_id": answer["message"],
        "client_id": CID, "reason": "unsafe", "comment": "Please review this answer",
        "answer": "Do not trust this client replacement"})
    assert response.status_code == 200 and response.json()["ok"]
    assert response.headers["cache-control"] == "private, no-store"
    with session_scope() as db:
        report = db.get(ContentReport, response.json()["report_id"])
        assert report.answer == "The actual stored answer"
        assert report.reason == "unsafe" and report.comment == "Please review this answer"
    assert client.get("/api/admin/reports").status_code == 401
    login = client.post("/api/admin/login", json={"username": "admin",
                                                   "password": "correct-horse-battery"}).json()
    review = client.get("/api/admin/reports", headers={"Authorization": f"Bearer {login['access_token']}"})
    assert review.status_code == 200
    assert review.headers["cache-control"] == "private, no-store"
    item = review.json()["items"][0]
    assert item["id"] == response.json()["report_id"] and item["answer"] == "The actual stored answer"
    assert item["reason"] == "unsafe" and "Please review" in item["comment"]


def test_report_review_paginates_independently_of_ratings_and_new_arrivals(client, answer):
    from app.db import ContentReport, Feedback, session_scope
    timestamp = datetime.now(timezone.utc) - timedelta(hours=1)
    expected_ids = {f"{index:032x}" for index in range(1, 106)}
    with session_scope() as db:
        # Equal timestamps exercise the cursor tie-breaker, and >100 reports
        # demonstrate that the whole queue remains reachable.
        db.add_all(ContentReport(id=report_id, message_id=answer["message"], reason="unsafe",
                                 answer="A reported answer", created_at=timestamp)
                   for report_id in expected_ids)
        db.add_all(Feedback(message_id=answer["message"], rating=1) for _ in range(120))
    login = client.post("/api/admin/login", json={"username": "admin",
                                                 "password": "correct-horse-battery"}).json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}
    feedback = client.get("/api/admin/feedback", headers=headers).json()
    assert len(feedback) == 100
    assert all(item["rating"] == 1 and item["category"] == "general" for item in feedback)
    first = client.get("/api/admin/reports", headers=headers).json()
    assert len(first["items"]) == 25
    seen = [item["id"] for item in first["items"]]
    cursor = first["next_cursor"]
    with session_scope() as db:
        db.add(ContentReport(id="f" * 32, reason="privacy", answer="Arrived during review"))
    while cursor:
        response = client.get("/api/admin/reports", headers=headers,
                              params={"before_created_at": cursor["created_at"],
                                      "before_id": cursor["id"]})
        assert response.status_code == 200
        page = response.json()
        seen.extend(item["id"] for item in page["items"])
        cursor = page["next_cursor"]
    assert len(seen) == len(set(seen)) == 105
    assert set(seen) == expected_ids
    refreshed = client.get("/api/admin/reports", headers=headers).json()
    assert refreshed["items"][0]["id"] == "f" * 32


def test_report_works_without_saved_conversation_and_validates_input(client):
    from app.config import get_settings
    from app.db import ContentReport, session_scope
    get_settings().store_conversations = False
    payload = {"client_id": CID, "reason": "privacy", "answer": "An answer shown in this browser"}
    response = client.post("/api/reports", json=payload)
    assert response.status_code == 200
    with session_scope() as db:
        report = db.get(ContentReport, response.json()["report_id"])
        assert report.message_id is None and report.answer == payload["answer"]
    for changes in ({"answer": " "}, {"answer": "x" * 32001},
                    {"reason": "unsupported"}, {"comment": "x" * 1001}):
        assert client.post("/api/reports", json={**payload, **changes}).status_code == 422


@pytest.mark.parametrize("endpoint", ["feedback", "reports"])
def test_storage_failure_is_not_acknowledged(client, answer, monkeypatch, endpoint):
    from app.db import ContentReport, Feedback, session_scope
    from sqlalchemy.exc import SQLAlchemyError
    from sqlalchemy.orm import Session

    def fail_commit(_):
        raise SQLAlchemyError("simulated storage failure")

    with monkeypatch.context() as patch:
        patch.setattr(Session, "commit", fail_commit)
        response = client.post(f"/api/{endpoint}", json={"client_id": CID,
            "message_id": answer["message"], "rating": 1, "reason": "unsafe"})
    assert response.status_code == 500 and response.json().get("ok") is not True
    with session_scope() as db:
        model = Feedback if endpoint == "feedback" else ContentReport
        assert db.scalar(select(func.count()).select_from(model)) == 0


def test_chat_deletion_removes_rating_but_preserves_report_until_expiry(client, answer):
    from app.db import ContentReport, Feedback, session_scope
    assert client.post("/api/feedback", json={"message_id": answer["message"],
        "client_id": CID, "rating": 1}).status_code == 200
    assert client.post("/api/reports", json={"message_id": answer["message"],
        "client_id": CID, "reason": "unsafe"}).status_code == 200
    assert client.delete(f"/api/conversations/{answer['conversation']}",
                         params={"client_id": CID}).status_code == 200
    with session_scope() as db:
        assert db.scalar(select(func.count()).select_from(Feedback)) == 0
        assert db.scalar(select(func.count()).select_from(ContentReport)) == 1


def test_failed_deletion_commit_is_not_acknowledged(client, answer, monkeypatch):
    from app.db import Conversation, Feedback, Message, session_scope
    from sqlalchemy.exc import SQLAlchemyError
    from sqlalchemy.orm import Session

    assert client.post("/api/feedback", json={"message_id": answer["message"],
        "client_id": CID, "rating": 1}).status_code == 200

    def fail_commit(_):
        raise SQLAlchemyError("simulated deletion failure")

    with monkeypatch.context() as patch:
        patch.setattr(Session, "commit", fail_commit)
        response = client.delete(f"/api/conversations/{answer['conversation']}",
                                 params={"client_id": CID})
    assert response.status_code == 500 and response.json().get("ok") is not True
    with session_scope() as db:
        assert db.get(Conversation, answer["conversation"]) is not None
        assert db.get(Message, answer["message"]) is not None
        assert db.scalar(select(func.count()).select_from(Feedback)) == 1


def test_retention_purges_old_and_orphan_feedback_and_old_reports(client, answer):
    from app.config import get_settings
    from app.db import ContentReport, Feedback, session_scope
    from app.main import purge_expired
    old = datetime.now(timezone.utc) - timedelta(days=get_settings().retention_days + 1)
    with session_scope() as db:
        db.add_all([
            Feedback(message_id=answer["message"], rating=1, created_at=old),
            Feedback(message_id="deleted-message", rating=-1),
            Feedback(message_id=answer["message"], rating=-1),
            ContentReport(reason="unsafe", answer="Old report", created_at=old),
            ContentReport(reason="other", answer="Recent report"),
        ])
    result = purge_expired()
    assert result["feedback"] == 2 and result["content_reports"] == 1
    with session_scope() as db:
        assert db.scalar(select(func.count()).select_from(Feedback)) == 1
        assert db.scalar(select(ContentReport.answer)) == "Recent report"
