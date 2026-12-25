#!/usr/bin/env node
// scripts/regression.mjs — 插件离线回归门禁：任何一项退化 exit 2。
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isHardItem, rewriteForQuery } from "../wuxian-rules.mjs";
import { isRefusal } from "../retry-policy.mjs";
import { queryMismatch } from "../wuxian-rules.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(join(HERE, "..", "regression", "cases.json"), "utf8"));
const failures = [];
let total = 0;

for (const c of cases.hard || []) {
  total++;
  const got = isHardItem(c.text);
  if (got !== c.expect) failures.push({ id: c.id, kind: "hard", expected: c.expect, got });
}
for (const c of cases.rewrites || []) {
  total++;
  const rw = rewriteForQuery(c.text, c.attempt);
  const ok = typeof rw === "string" && rw.includes(c.contains);
  if (!ok) failures.push({ id: c.id, kind: "rewrite", expected: c.contains, got: rw ? rw.slice(0, 80) : rw });
}
for (const c of cases.refusals || []) {
  total++;
  const got = isRefusal(c.text);
  if (got !== c.expect) failures.push({ id: c.id, kind: "refusal", expected: c.expect, got });
}
for (const c of cases.mismatches || []) {
  total++;
  const got = !!queryMismatch(c.question, c.text);
  if (got !== c.expect) failures.push({ id: c.id, kind: "mismatch", expected: c.expect, got });
}

const summary = { ok: failures.length === 0, total, failed: failures.length, failures };
console.log(JSON.stringify(summary, null, 2));
process.exit(summary.ok ? 0 : 2);
