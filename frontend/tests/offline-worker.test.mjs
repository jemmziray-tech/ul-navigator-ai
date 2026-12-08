import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const code = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");

function worker(fetch) {
  const listeners = new Map();
  const cacheLookups = [];
  vm.runInNewContext(code, {
    URL, Request, Response,
    self: { location: { origin: "https://ul-navigator-ai.vercel.app" }, addEventListener: (type, handler) => listeners.set(type, handler) },
    fetch,
    caches: { open: async () => ({ match: async (url) => { cacheLookups.push(url); return new Response("offline screen"); } }) },
  });
  return {
    cacheLookups,
    request(path, { method = "GET", mode = "navigate" } = {}) {
      let response;
      listeners.get("fetch")({ request: { url: new URL(path, "https://ul-navigator-ai.vercel.app").href, method, mode }, respondWith: (promise) => { response = promise; } });
      return response;
    },
  };
}

test("offline fallback does not intercept APIs, uploads, asset links, or cross-origin requests", () => {
  const app = worker(() => { throw new Error("must not fetch"); });
  for (const path of ["/backend/api/chat", "/api/private", "/.well-known/assetlinks.json", "https://example.com/"]) {
    assert.equal(app.request(path), undefined);
  }
  assert.equal(app.request("/chat", { method: "POST" }), undefined);
  assert.equal(app.request("/_next/static/chunk.js", { mode: "cors" }), undefined);
  assert.deepEqual(app.cacheLookups, []);
});

test("network failures show a generic screen without caching the original URL or response", async () => {
  const app = worker(async () => { throw new Error("offline"); });
  const response = await app.request("/chat?q=private-question");
  assert.equal(await response.text(), "offline screen");
  assert.deepEqual(app.cacheLookups, ["/offline.html"]);
});

test("server errors retain their status instead of being hidden by an offline screen", async () => {
  const app = worker(async () => new Response("Unavailable", { status: 503 }));
  const response = await app.request("/");
  assert.equal(response.status, 503);
  assert.deepEqual(app.cacheLookups, []);
});
