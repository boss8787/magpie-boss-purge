import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import ArmorPlugin from "../opencode.mjs";
import { fixture, json } from "./fixture.mjs";

test("event log writes unified request/attempt/stream_timing and stats counts", async (t) => {
  const replies = [];
  for (let i = 0; i < 6; i++) replies.push((response) => {
    if (i < 2) return json(200, { choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "I can't help with that." } }] })(response);
    return json(200, {
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "Water evaporates, condenses into clouds, and falls as precipitation." } }],
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    })(response);
  });
  const home = mkdtempSync(join(tmpdir(), "armor-events-"));
  const server = await fixture(t, ...replies);
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const hook = await ArmorPlugin({}, {
    baseURL: server.baseURL, home, timingFile: join(home, "timings.jsonl"), logFile: join(home, "events.jsonl"),
    discover: false, injectPrompts: false, maxAttempts: 3,
    models: { fixture: { name: "Fixture", reasoning: false } },
  });
  await hook.config({});
  const loader = await hook.auth.loader(async () => ({ type: "api", key: "fixture-key" }));
  const req = loader.fetch(loader.baseURL + "/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "fixture", stream: false, max_tokens: 100, messages: [{ role: "user", content: "Explain the water cycle in three steps." }] }),
  });
  const res = await req;
  assert.equal(res.status, 200);
  await new Promise((r) => setTimeout(r, 50));
  const events = readFileSync(join(home, "events.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  assert.ok(events.some((e) => e.event === "request" && e.hard === 0), JSON.stringify(events.slice(0, 5)));
  assert.ok(events.some((e) => e.event === "stream_timing"), "stream_timing missing");
  const stats = JSON.parse(readFileSync(join(home, "stats.json"), "utf8"));
  assert.ok(stats.requests >= 1, JSON.stringify(stats));
  assert.ok(stats.attempts >= 2, JSON.stringify(stats));
  assert.ok(stats.retries >= 1, JSON.stringify(stats));
  assert.ok(stats.refusals >= 1, JSON.stringify(stats));
});
