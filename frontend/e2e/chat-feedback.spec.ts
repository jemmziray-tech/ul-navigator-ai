import { expect, test, type Page, type Route } from "@playwright/test";
import { confirmAdultForWorkflow } from "./adult-confirmation";

const clientId = "playwright-feedback-client";
const conversationId = "c".repeat(32);
const messageId = "a".repeat(32);
const answer = "An example answer used to test reporting.";

async function setup(page: Page, submit: (route: Route, path: string) => Promise<void>, saved = true) {
  await confirmAdultForWorkflow(page);
  await page.addInitScript(id => localStorage.setItem("uln_client_id", id), clientId);
  await page.route("**/backend/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/feedback") || path.endsWith("/reports")) return submit(route, path);
    if (path.endsWith(`/conversations/${conversationId}`)) return route.fulfill({ json: {
      id: conversationId, messages: [
        { id: "u".repeat(32), role: "user", content: "A test question" },
        { id: messageId, role: "assistant", content: answer, citations: [], meta: {} },
      ],
    } });
    if (path.endsWith("/conversations")) return route.fulfill({ json: saved ? [{ id: conversationId, title: "A test conversation" }] : [] });
    if (path.endsWith("/chat")) return route.fulfill({ contentType: "text/event-stream", body:
      `event: meta\ndata: {"conversation_id":null}\n\nevent: done\ndata: ${JSON.stringify({
        message_id: null, conversation_id: null, answer, citations: [], sources: [], follow_ups: [],
        mode: "generative", answered: true, flags: [], category: "general", high_stakes: false,
      })}\n\n` });
    return route.fulfill({ json: { years: [] } });
  });
  await page.goto(saved ? `/chat?c=${conversationId}` : "/chat");
  if (!saved) {
    await page.getByRole("textbox", { name: "Your question" }).fill("A test question");
    await page.getByRole("button", { name: "Send", exact: true }).click();
  }
  await expect(page.getByRole("button", { name: "Report answer", exact: true })).toBeVisible();
}

test("feedback is acknowledged only after a successful response and can retry a failure", async ({ page }) => {
  let release: (() => void) | undefined;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let submissions = 0;
  await setup(page, async route => {
    const payload = route.request().postDataJSON();
    expect(payload).toEqual({ client_id: clientId, message_id: messageId, rating: 1 });
    submissions++;
    if (submissions === 1) {
      await pending;
      await route.fulfill({ status: 503, json: { detail: "Temporarily unavailable" } });
    } else await route.fulfill({ json: { ok: true } });
  });
  const helpful = page.getByRole("button", { name: "Helpful", exact: true });
  await helpful.click();
  await expect(helpful).toBeDisabled();
  await expect(helpful).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("Feedback received.", { exact: true })).toHaveCount(0);
  release?.();
  await expect(page.getByRole("alert")).toHaveText("Your feedback wasn’t sent. Please try again.");
  await expect(helpful).toBeEnabled();
  await helpful.click();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Feedback received.", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("a failed report preserves the reason and note for retry", async ({ page }) => {
  let submissions = 0;
  await setup(page, async (route, path) => {
    expect(path).toBe("/backend/api/reports");
    expect(route.request().postDataJSON()).toEqual({ client_id: clientId, message_id: messageId,
      reason: "privacy", comment: "This needs a privacy review." });
    submissions++;
    await route.fulfill(submissions === 1 ? { status: 503, json: { detail: "Try again" } } :
      { json: { ok: true, report_id: "r".repeat(32) } });
  });
  await page.getByRole("button", { name: "Report answer", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Report this answer" });
  await dialog.getByLabel("Reason", { exact: true }).selectOption("privacy");
  await dialog.getByLabel("Tell us more (optional)").fill("This needs a privacy review.");
  await dialog.getByRole("button", { name: "Send report", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Your report wasn’t sent.");
  await expect(dialog.getByLabel("Reason", { exact: true })).toHaveValue("privacy");
  await expect(dialog.getByLabel("Tell us more (optional)")).toHaveValue("This needs a privacy review.");
  await expect(page.getByRole("button", { name: "Report sent", exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Send report", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Report sent", exact: true })).toBeDisabled();
  await expect(page.getByText("Report received. Thank you for helping improve UL Navigator AI.", { exact: true })).toBeVisible();
});

test("an answer can be reported when conversation storage is unavailable", async ({ page }) => {
  await setup(page, async (route, path) => {
    expect(path).toBe("/backend/api/reports");
    expect(route.request().postDataJSON()).toEqual({ client_id: clientId, message_id: null,
      answer, reason: "unsafe", comment: null });
    await route.fulfill({ json: { ok: true, report_id: "r".repeat(32) } });
  }, false);
  await expect(page.getByRole("button", { name: "Helpful", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Report answer", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Send report", exact: true }).click();
  await expect(page.getByRole("button", { name: "Report sent", exact: true })).toBeVisible();
});
