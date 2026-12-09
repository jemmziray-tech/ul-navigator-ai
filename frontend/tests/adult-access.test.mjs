import test from "node:test";
import assert from "node:assert/strict";
import {
  ADULT_ACCESS_KEY, ADULT_ACCESS_VALUE, adultAccess, createAdultAccessStore,
  fetchAdultChat, isPublicInformationPath,
} from "../src/lib/adult-access.ts";

function storage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  };
}

test("only the exact versioned affirmative value permits access", () => {
  const local = storage();
  const access = createAdultAccessStore(() => local);
  for (const value of [null, "", "true", "adult", "18", "18-or-over ", '{"adult":true}']) {
    if (value === null) local.removeItem(ADULT_ACCESS_KEY);
    else local.setItem(ADULT_ACCESS_KEY, value);
    assert.equal(access.getChoice(), "unconfirmed");
  }
  local.setItem(ADULT_ACCESS_KEY, "under-18");
  assert.equal(access.getChoice(), "under18");
  local.setItem(ADULT_ACCESS_KEY, ADULT_ACCESS_VALUE);
  assert.equal(access.getChoice(), "adult");
  assert.equal(createAdultAccessStore(() => undefined).getChoice(), "unconfirmed");
});

test("a choice persists without a date, identity or extra record, and reset preserves other data", () => {
  const local = storage({ uln_client_id: "existing-identity", semester: "existing-plan" });
  const access = createAdultAccessStore(() => local);
  assert.equal(access.choose("adult"), true);
  assert.equal(createAdultAccessStore(() => local).getChoice(), "adult");
  assert.deepEqual(Object.fromEntries(local.values), {
    uln_client_id: "existing-identity", semester: "existing-plan", [ADULT_ACCESS_KEY]: ADULT_ACCESS_VALUE,
  });
  assert.equal(access.choose("under18"), true);
  assert.equal(createAdultAccessStore(() => local).getChoice(), "under18");
  assert.equal(access.reset(), true);
  assert.equal(access.getChoice(), "unconfirmed");
  assert.deepEqual(Object.fromEntries(local.values), { uln_client_id: "existing-identity", semester: "existing-plan" });
});

test("denied storage starts unconfirmed but explicit consent can last for this page visit", () => {
  const blocked = () => { throw new Error("Storage denied"); };
  const access = createAdultAccessStore(blocked);
  assert.equal(access.getChoice(), "unconfirmed");
  assert.equal(access.choose("adult"), false);
  assert.equal(access.getChoice(), "adult");
  assert.equal(createAdultAccessStore(blocked).getChoice(), "unconfirmed");
  assert.equal(access.reset(), false);
  assert.equal(access.getChoice(), "unconfirmed");
  assert.equal(access.choose("under18"), false);
  assert.equal(access.getChoice(), "under18");
});

test("a failed write or reset cannot revive old consent within the current page", () => {
  const local = storage({ [ADULT_ACCESS_KEY]: ADULT_ACCESS_VALUE });
  local.setItem = () => { throw new Error("Write denied"); };
  const access = createAdultAccessStore(() => local);
  assert.equal(access.choose("under18"), false);
  assert.equal(access.getChoice(), "under18");
  assert.equal(local.getItem(ADULT_ACCESS_KEY), null);
  local.values.set(ADULT_ACCESS_KEY, ADULT_ACCESS_VALUE);
  local.removeItem = () => { throw new Error("Removal denied"); };
  assert.equal(access.reset(), false);
  assert.equal(access.getChoice(), "unconfirmed");
});

test("refresh applies changes from another tab, including clearing a session fallback", () => {
  const local = storage();
  let blocked = true;
  const access = createAdultAccessStore(() => { if (blocked) throw new Error("Denied"); return local; });
  access.choose("adult");
  blocked = false;
  local.setItem(ADULT_ACCESS_KEY, "under-18");
  assert.equal(access.refresh(), "under18");
  local.removeItem(ADULT_ACCESS_KEY);
  assert.equal(access.refresh(), "unconfirmed");
});

test("AI request guard sends nothing before consent or after reset and adds no age data", async () => {
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  const local = storage();
  const calls = [];
  const body = JSON.stringify({ question: "A synthetic test question", client_id: "test-client" });
  const options = { method: "POST", headers: { "Content-Type": "application/json" }, body };
  globalThis.fetch = async (...args) => { calls.push(args); return new Response("ok"); };
  try {
    delete globalThis.window;
    adultAccess.refresh();
    await assert.rejects(fetchAdultChat("/backend/api/chat", options), /18 or over/);
    globalThis.window = { localStorage: local };
    for (const value of [null, "under-18", "true", "18-or-over "]) {
      if (value === null) local.removeItem(ADULT_ACCESS_KEY);
      else local.setItem(ADULT_ACCESS_KEY, value);
      adultAccess.refresh();
      await assert.rejects(fetchAdultChat("/backend/api/chat", options), /18 or over/);
    }
    globalThis.window = { get localStorage() { throw new Error("Denied"); } };
    adultAccess.refresh();
    await assert.rejects(fetchAdultChat("/backend/api/chat", options), /18 or over/);
    assert.equal(calls.length, 0);

    assert.equal(adultAccess.choose("adult"), false);
    await fetchAdultChat("/backend/api/chat", options);
    assert.deepEqual(calls, [["/backend/api/chat", options]]);
    assert.deepEqual(JSON.parse(calls[0][1].body), { question: "A synthetic test question", client_id: "test-client" });
    adultAccess.reset();
    await assert.rejects(fetchAdultChat("/backend/api/chat", options), /18 or over/);
    assert.equal(calls.length, 1);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    adultAccess.refresh();
  }
});

test("only About and Privacy bypass the app boundary", () => {
  for (const path of ["/privacy", "/privacy/", "/about", "/about/"]) assert.equal(isPublicInformationPath(path), true);
  for (const path of [null, "/", "/chat", "/privacy/chat", "/about-us", "/admin"]) assert.equal(isPublicInformationPath(path), false);
});
