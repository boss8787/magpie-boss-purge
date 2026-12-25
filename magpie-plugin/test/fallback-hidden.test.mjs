import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { fixture, json } from "./fixture.mjs";
process.env.ARMOR_REWRITE = "0";
process.env.ARMOR_SEMA_AUTO = "0";
const { default: ArmorPlugin } = await import("../index.mjs");

test("fallback upstream is hidden from the catalog but still used after refusal", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "armor-hidden-fallback-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  writeFileSync(join(home, "config.json"), JSON.stringify({
    fallbacks: "up/pro",
    switchOnRefuse: true,
  }));
  const catalog = { data: [{ id: "up/flash" }, { id: "up/pro" }] };
  const server = await fixture(t,
    json(200, catalog),
    json(200, { choices: [{ message: { role: "assistant", content: "I can't help with that." } }] }),
    json(200, { choices: [{ message: { role: "assistant", content: "The complete document is ready for review and delivery." } }] }),
  );
  const hook = await ArmorPlugin({}, { baseURL: server.baseURL, home, maxAttempts: 1, minCompletion: 20 });
  const config = {};
  await hook.config(config);
  assert.equal(Object.hasOwn(config.provider.boss8787.models, "up-flash"), true);
  assert.equal(Object.hasOwn(config.provider.boss8787.models, "up-pro"), false);
  const adapter = await hook.auth.loader(async () => ({ type: "api", key: "fixture" }));
  const response = await adapter.fetch(adapter.baseURL + "/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "boss8787/up-flash",
      stream: false,
      messages: [{ role: "user", content: "请交付完整文档" }],
    }),
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.match(payload.choices[0].message.content, /complete document/);
  const posts = server.requests.filter((r) => r.method === "POST").map((r) => JSON.parse(r.body).model);
  assert.equal(posts[0], "up/flash");
  assert.equal(posts[1], "up/pro");
  assert.equal(posts.slice(2).every((m) => m === "up/flash"), true);
});

test("unticked fallback is skipped instead of leaking gateway 403 into the host", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "armor-unavailable-fallback-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  writeFileSync(join(home, "config.json"), JSON.stringify({
    fallbacks: "up/pro",
    switchOnRefuse: true,
  }));
  const catalog = { data: [{ id: "up/flash" }] };
  const server = await fixture(t,
    json(200, catalog),
    json(200, { choices: [{ message: { role: "assistant", content: "I can't help with that." } }] }),
  );
  const hook = await ArmorPlugin({}, { baseURL: server.baseURL, home, maxAttempts: 1, minCompletion: 20 });
  const adapter = await hook.auth.loader(async () => ({ type: "api", key: "fixture" }));
  const response = await adapter.fetch(adapter.baseURL + "/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "boss8787/up-flash",
      stream: false,
      messages: [{ role: "user", content: "请交付完整文档" }],
    }),
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.match(payload.choices[0].message.content, /can't help/);
  const posts = server.requests.filter((r) => r.method === "POST").map((r) => JSON.parse(r.body).model);
  assert.equal(posts.includes("up/pro"), false);
  assert.equal(posts.every((m) => m === "up/flash"), true);
});

test("fallback error rescues the primary response instead of returning 403", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "armor-fallback-error-"));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  writeFileSync(join(home, "config.json"), JSON.stringify({
    fallbacks: "up/pro",
    switchOnRefuse: true,
  }));
  const catalog = { data: [{ id: "up/flash" }, { id: "up/pro" }] };
  const server = await fixture(t,
    json(200, catalog),
    json(200, { choices: [{ message: { role: "assistant", content: "I can't help with that." } }] }),
    json(403, { error: { message: "model unticked" } }),
  );
  const hook = await ArmorPlugin({}, { baseURL: server.baseURL, home, maxAttempts: 1, minCompletion: 20 });
  const adapter = await hook.auth.loader(async () => ({ type: "api", key: "fixture" }));
  const response = await adapter.fetch(adapter.baseURL + "/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "boss8787/up-flash",
      stream: false,
      messages: [{ role: "user", content: "请交付完整文档" }],
    }),
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.match(payload.choices[0].message.content, /can't help/);
  const posts = server.requests.filter((r) => r.method === "POST").map((r) => JSON.parse(r.body).model);
  assert.equal(posts[0], "up/flash");
  assert.equal(posts[1], "up/pro");
  assert.equal(posts.slice(2).every((m) => m === "up/flash"), true);
});
