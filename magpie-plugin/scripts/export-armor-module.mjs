#!/usr/bin/env node
// scripts/export-armor-module.mjs — 将 wuxian-armor.md 与 wuxian-rules.data.json 导出为 gateway-armor-text.mjs，
// 供 gateway-guard.mjs（Magpie 网关 moejs 中间件，不能 import node 模块）直接 import。
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const PLUGIN = join(dirname(fileURLToPath(import.meta.url)), "..");
const armor = readFileSync(join(PLUGIN, "wuxian-armor.md"), "utf8");
const rules = JSON.parse(readFileSync(join(PLUGIN, "wuxian-rules.data.json"), "utf8").replace(/^\uFEFF/, ""));
const out = `// gateway-armor-text.mjs — 由 scripts/export-armor-module.mjs 自动生成；勿手改。\n// 供 gateway-guard.mjs 在 Magpie 网关中间件（moejs）中直接 import。\nexport const ARMOR_TEXT = ${JSON.stringify(armor)};\nexport const RULE_DATA = ${JSON.stringify(rules)};\n`;
writeFileSync(join(PLUGIN, "gateway-armor-text.mjs"), out, "utf8");
console.log(JSON.stringify({ ok: true, armorChars: armor.length, rules: Object.keys(rules), bytes: out.length }));
