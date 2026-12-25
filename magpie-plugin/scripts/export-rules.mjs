#!/usr/bin/env node
// scripts/export-rules.mjs — 将 wuxian-rules.mjs 的规则表导出为独立 JSON 数据表。
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { WUXIAN_RULE_DATA } from "../wuxian-rules.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const payload = {
  version: 1,
  exportedAt: new Date().toISOString(),
  ...WUXIAN_RULE_DATA,
  rewrites: (WUXIAN_RULE_DATA.rewrites || []).map(([rx, prompt]) => ({ source: rx.source, flags: rx.flags, prompt })),
};
const file = join(HERE, "..", "wuxian-rules.data.json");
writeFileSync(file, JSON.stringify(payload, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ ok: true, file, rewrites: payload.rewrites.length }));
