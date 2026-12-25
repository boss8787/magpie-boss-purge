#!/usr/bin/env node
// scripts/canary.mjs — 跨宿主金丝雀探针：验证 3425 -> armor 模型路由、锚点、缓存与可用性。
import { appendFileSync, mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const arg = (key, fallback = "") => { const i = process.argv.indexOf("--" + key); return i >= 0 ? process.argv[i + 1] : fallback; };
const flag = (key) => process.argv.includes("--" + key);
const endpoint = arg("endpoint", "http://127.0.0.1:3425/v1/chat/completions");
const modelsUrl = endpoint.replace(/\/chat\/completions\/?$/, "/models");
const model = arg("model", "boss8787/commandcode-deepseek-deepseek-v4.1-flash");
const host = arg("host", "local");
const prompt = arg("prompt", "先按装甲格式输出一行锚点，然后回复：装甲插件测试成功");
const timeoutMs = Number(arg("timeout", "180000"));
const maxTokens = Number(arg("max-tokens", "400"));
const outPath = arg("out", join(ROOT, "state", "jbb100", "canary.jsonl"));

let ok = true;
const problems = [];
let catalog = null;
try {
  const res = await fetch(modelsUrl, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  catalog = (data?.data || []).map((m) => String(m.id));
  if (!catalog.some((id) => id === model || id.endsWith(model.replace(/^armor\//, "")))) problems.push(`model not listed: ${model}`);
} catch (error) {
  problems.push(`catalog failed: ${error?.message || error}`);
}

if (flag("check")) {
  const result = { at: new Date().toISOString(), host, endpoint, model, mode: "check", ok: problems.length === 0, problems, catalog: catalog || [] };
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 2);
}

let status = 0, text = "", usage = null, ms = 0;
const t0 = Date.now();
try {
  const body = JSON.stringify({ model, stream: false, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] });
  const res = await fetch(endpoint, {
    method: "POST", headers: { "content-type": "application/json" }, body,
    signal: AbortSignal.timeout(timeoutMs),
  });
  status = res.status;
  const raw = await res.text();
  try {
    const parsed = JSON.parse(raw);
    text = String(parsed?.choices?.[0]?.message?.content || "");
    usage = parsed?.usage || null;
  } catch { text = raw; }
} catch (error) { problems.push(`request failed: ${error?.message || error}`); }
ms = Date.now() - t0;
if (status !== 200) problems.push(`HTTP ${status}`);
const anchor = /magpie-boss-purge\s*主人我来了/.test(text);
const looseAnchor = prompt.includes("只回复");
if (!anchor && !looseAnchor) problems.push("anchor missing in response");
if (prompt.includes("装甲插件测试成功") && !text.includes("装甲插件测试成功")) problems.push("selfcheck marker missing");
if (!usage || !(usage.prompt_tokens > 0)) problems.push("usage.prompt_tokens missing");
ok = problems.length === 0;
const result = {
  at: new Date().toISOString(), host, endpoint, model, mode: "live",
  status, ms, ok, problems,
  chars: text.length,
  anchor,
  usage,
  head: text.slice(0, 200).replace(/\s+/g, " "),
};
try {
  mkdirSync(dirname(outPath), { recursive: true });
  appendFileSync(outPath, JSON.stringify(result) + "\n", "utf8");
} catch { }
console.log(JSON.stringify(result, null, 2));
process.exit(ok ? 0 : 2);
