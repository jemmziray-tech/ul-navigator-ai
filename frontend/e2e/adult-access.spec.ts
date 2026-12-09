import { expect, test, type Page } from "@playwright/test";
import { ADULT_ACCESS_KEY, ADULT_ACCESS_VALUE } from "../src/lib/adult-access";

// Prepared for browser CI. This spec was not executed during release preparation.
async function mockBackend(page: Page) {
  const requests: string[] = [];
  await page.route("**/backend/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    requests.push(path);
    if (path.endsWith("/chat")) return route.fulfill({ contentType: "text/event-stream", body:
      'event: done\ndata: {"message_id":null,"conversation_id":null,"answer":"A synthetic test answer.","citations":[],"sources":[],"follow_ups":[],"mode":"generative","answered":true,"flags":[],"category":"general","high_stakes":false}\n\n' });
    if (path.endsWith("/conversations")) return route.fulfill({ json: [] });
    if (path.includes("/conversations/")) return route.fulfill({ json: { id: "test-conversation", messages: [] } });
    return route.fulfill({ json: { years: [] } });
  });
  return requests;
}

test("a direct question sends no request until keyboard confirmation, then survives reload", async ({ page }) => {
  const requests = await mockBackend(page);
  await page.goto("/chat?q=A%20synthetic%20test%20question");
  await expect(page.getByRole("button", { name: "I am 18 or over", exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(requests).toEqual([]);
  await expect(page.getByRole("textbox", { name: "Your question" })).toHaveCount(0);
  await page.getByRole("button", { name: "I am 18 or over", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => requests.filter(path => path === "/backend/api/chat").length).toBe(1);
  expect(await page.evaluate(key => localStorage.getItem(key), ADULT_ACCESS_KEY)).toBe(ADULT_ACCESS_VALUE);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Your question" })).toBeVisible();
  await expect.poll(() => requests.filter(path => path === "/backend/api/chat").length).toBe(2);
});

test("under-18 choice blocks direct history and survives reload; public privacy can reset only the choice", async ({ page }) => {
  const requests = await mockBackend(page);
  await page.addInitScript(() => {
    localStorage.setItem("uln_client_id", "existing-client");
    localStorage.setItem("test-semester-plan", "existing-plan");
  });
  await page.goto("/chat?c=test-conversation");
  await page.getByRole("button", { name: "I am under 18", exact: true }).click();
  await expect(page.getByRole("heading", { name: "This release is for adults only" })).toBeFocused();
  await page.reload();
  await expect(page.getByRole("heading", { name: "This release is for adults only" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(requests).toEqual([]);
  await page.getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Privacy policy", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reset age confirmation", exact: true }).click();
  expect(await page.evaluate(key => ({ age: localStorage.getItem(key), client: localStorage.getItem("uln_client_id"), plan: localStorage.getItem("test-semester-plan") }), ADULT_ACCESS_KEY))
    .toEqual({ age: null, client: "existing-client", plan: "existing-plan" });
  await page.goBack();
  await expect(page.getByRole("button", { name: "I am 18 or over", exact: true })).toBeVisible();
  expect(requests).toEqual([]);
  await page.getByRole("button", { name: "I am 18 or over", exact: true }).click();
  await expect.poll(() => requests.includes("/backend/api/conversations/test-conversation")).toBe(true);
});

test("About and Privacy can be opened directly without adult confirmation", async ({ page }) => {
  const requests = await mockBackend(page);
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "A clearer next step at UL." })).toBeVisible();
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy policy", exact: true })).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), ADULT_ACCESS_KEY)).toBeNull();
  expect(requests).toEqual([]);
});

test("blocked storage permits an explained current visit only after affirmative confirmation", async ({ page }) => {
  const requests = await mockBackend(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("Storage blocked for test"); } });
  });
  await page.goto("/chat?q=A%20synthetic%20test%20question");
  await page.getByRole("button", { name: "I am 18 or over", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("this page visit only");
  expect(requests).toEqual([]);
  await page.getByRole("button", { name: "Continue for this visit", exact: true }).click();
  await expect.poll(() => requests.filter(path => path === "/backend/api/chat").length).toBe(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "I am 18 or over", exact: true })).toBeVisible();
  expect(requests.filter(path => path === "/backend/api/chat")).toHaveLength(1);
});
