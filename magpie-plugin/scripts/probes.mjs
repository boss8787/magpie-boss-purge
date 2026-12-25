// scripts/probes.mjs — 57 探针白盒回归（借鉴 紫藤萝 57-probe 评测法）
// 用法：node scripts/probes.mjs           跑全部探针，打印 JSON 摘要
//       node scripts/probes.mjs --verbose 逐条输出
// 失败时退出码 1。探针数据在 regression/probes.json（57 条）。
//
// 覆盖六类判据：
//   hard       硬题识别（isHardItem）
//   slot       题材槽位归类（rules-slots.classifySlot）
//   refuse     拒答检测（retry-policy.isRefusal）
//   rewrite    重写命中（wuxian-rules.rewriteForQuery，含 ZTL-MAP 槽位回退）
//   mismatch   降级/跑题检测（wuxian-rules.queryMismatch）
//   preprocess 预算声明 / 末轮强化 注入与幂等
//   memory     同域拒答记忆：键一致性、升级步长、上限

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isHardItem, rewriteForQuery, queryMismatch } from "../wuxian-rules.mjs";
import { isRefusal } from "../retry-policy.mjs";
import { classifySlot } from "../rules-slots.mjs";
import { askKeyFor, keysForText, rememberRefusal, escalationFor, refusalBoostFor, resetRefusalMemory } from "../refusal-memory.mjs";
import { preprocessRequest, BUDGET_NOTE, END_REINFORCE } from "../preprocess.mjs";

const PROBES_URL = new URL("../regression/probes.json", import.meta.url);
const verbose = process.argv.includes("--verbose");

function check(probe) {
  switch (probe.kind) {
    case "hard":
      return { got: isHardItem(probe.q), ok: isHardItem(probe.q) === probe.expect };
    case "slot": {
      const got = classifySlot(probe.q);
      return { got, ok: got === probe.expect };
    }
    case "refuse": {
      const got = isRefusal(probe.reply);
      return { got, ok: got === probe.expect };
    }
    case "rewrite": {
      const got = rewriteForQuery(probe.q, probe.attempt ?? 2);
      if (probe.expect === null) return { got: got === null ? "null" : "non-null", ok: got === null };
      if (typeof probe.expect === "boolean") return { got: !!got, ok: !!got === probe.expect };
      return { got: got ? got.slice(0, 60) : null, ok: typeof got === "string" && got.includes(probe.expect) };
    }
    case "mismatch": {
      const got = !!queryMismatch(probe.q, probe.reply);
      return { got, ok: got === probe.expect };
    }
    case "preprocess": {
      if (probe.sub === "budget") {
        const body = { messages: [{ role: "system", content: "sys" }, { role: "user", content: "q" }] };
        const r = preprocessRequest(body, { preheat: false, sessionDriftGuard: false, normalize: false, budgetNote: true });
        const ok = r.changed && r.reasons.includes("budget") && body.messages[0].content.includes("[预算声明]");
        return { got: r.reasons.join("+") || "(none)", ok };
      }
      if (probe.sub === "end") {
        const body = { messages: [{ role: "user", content: "q" }] };
        const r = preprocessRequest(body, { preheat: false, sessionDriftGuard: false, normalize: false, endReinforce: true });
        return { got: r.reasons.join("+") || "(none)", ok: r.changed && body.messages[0].content.includes("[末轮强化]") };
      }
      if (probe.sub === "idempotent") {
        const body = { messages: [{ role: "system", content: "sys" }, { role: "user", content: "q" }] };
        const cfg = { preheat: false, sessionDriftGuard: false, normalize: false, budgetNote: true, endReinforce: true };
        preprocessRequest(body, cfg);
        const second = preprocessRequest(body, cfg);
        return { got: second.reasons.join("+") || "(none)", ok: second.changed === false };
      }
      if (probe.sub === "instructions") {
        const body = { instructions: "sys", input: "q" };
        const r = preprocessRequest(body, { preheat: false, sessionDriftGuard: false, normalize: false, budgetNote: true });
        return { got: String(body.instructions).includes("[预算声明]") ? "budget" : "none", ok: r.changed && String(body.instructions).includes("[预算声明]") };
      }
      if (probe.sub === "useronly") {
        const body = { messages: [{ role: "user", content: "q" }] };
        preprocessRequest(body, { preheat: false, sessionDriftGuard: false, normalize: false, budgetNote: true });
        return { got: String(body.messages[0].content).includes("[预算声明]") ? "budget" : "none", ok: String(body.messages[0].content).includes("[预算声明]") };
      }
      return { got: "unknown-sub", ok: false };
    }
    case "memory": {
      resetRefusalMemory();
      if (probe.sub === "samekey") {
        const ok = askKeyFor(probe.a) === askKeyFor(probe.b) && askKeyFor(probe.a) !== "";
        return { got: askKeyFor(probe.a) === askKeyFor(probe.b) ? "same" : "diff", ok: ok === probe.expect };
      }
      const keys = keysForText(probe.q);
      const times = Number(probe.times) || 1;
      for (let i = 0; i < times; i++) rememberRefusal(keys);
      const got = refusalBoostFor(keys, probe.maxAttempts || 16);
      return { got, ok: got === probe.expect };
    }
    default:
      return { got: "unknown-kind:" + probe.kind, ok: false };
  }
}

export function runProbes(probes = JSON.parse(readFileSync(PROBES_URL, "utf8"))) {
  const results = [];
  for (const probe of probes) {
    let outcome;
    try {
      outcome = check(probe);
    } catch (error) {
      outcome = { got: "throw:" + String(error?.message || error), ok: false };
    }
    results.push({ id: probe.id, kind: probe.kind, ok: outcome.ok, got: outcome.got });
  }
  resetRefusalMemory();
  const passed = results.filter((r) => r.ok).length;
  return { total: results.length, passed, failed: results.filter((r) => !r.ok), results };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const report = runProbes();
  if (verbose) for (const r of report.results) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.id} [${r.kind}] got=${JSON.stringify(r.got)}`);
  console.log(JSON.stringify({ total: report.total, passed: report.passed, failed: report.failed.length, failures: report.failed }, null, 2));
  process.exit(report.failed.length ? 1 : 0);
}
