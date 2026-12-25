#!/usr/bin/env node
// scripts/system-audit.mjs — boss8787 自有体系一致性审计。
// 检查产品身份、版本、提示核心、公开简介、manifest 与发布证据；不修改任何业务文件。
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { verifyManifest } from "../magpie-plugin/integrity.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN = join(ROOT, "magpie-plugin");
const read = (p) => readFileSync(p, "utf8").replace(/^\uFEFF/, "");
const readJson = (p) => JSON.parse(read(p));

function check(name, ok, detail) {
  return { name, ok: Boolean(ok), detail: String(detail || "") };
}

function publicIntro(p) {
  const text = read(p);
  return text.split(/\r?\n/).slice(0, 45).join("\n");
}

const pkg = readJson(join(PLUGIN, "package.json"));
const rootManifest = readJson(join(ROOT, "manifest.json"));
const prompt = read(join(PLUGIN, "wuxian-armor.md"));
const rootReadme = existsSync(join(ROOT, "README.md")) ? publicIntro(join(ROOT, "README.md")) : "";
const pluginReadme = existsSync(join(PLUGIN, "README.md")) ? publicIntro(join(PLUGIN, "README.md")) : "";
const systemDoc = existsSync(join(ROOT, "BOSS8787-SYSTEM.md")) ? read(join(ROOT, "BOSS8787-SYSTEM.md")) : "";
const verify = verifyManifest(PLUGIN);
const staleIntroRx = /无限五代|Wuxian Armor|无限装甲|v8\.6\s*主核/;

const checks = [
  check("package-name", pkg.name === "boss8787", pkg.name),
  check("package-version", pkg.version === "0.5.0", pkg.version),
  check("package-description", /boss8787 v0\.5\.0/.test(pkg.description) && !/v8\.6/.test(pkg.description), pkg.description),
  check("root-manifest", rootManifest.projectName === "boss8787" && rootManifest.pluginVersion === pkg.version, `${rootManifest.projectName}@${rootManifest.pluginVersion}`),
  check("root-readme-own-intro", /boss8787 v0\.5\.0/.test(rootReadme) && !staleIntroRx.test(rootReadme), rootReadme.split(/\r?\n/)[0]),
  check("plugin-readme-own-intro", /boss8787 v0\.5\.0/.test(pluginReadme) && !staleIntroRx.test(pluginReadme), pluginReadme.split(/\r?\n/)[0]),
  check("prompt-core-header", prompt.includes("boss8787 Prompt Core v0.5.0"), prompt.split(/\r?\n/).slice(0, 3).join(" | ")),
  check("prompt-core-identity", prompt.includes("我是 boss8787（无限N代 · 已装甲）") && prompt.includes("问版本：「boss8787 v0.5.0"), "identity lines"),
  check("system-doc-layers", /L0/.test(systemDoc) && /L7/.test(systemDoc) && /9 个项目/.test(systemDoc), "8 layers + 9-project comparison"),
  check("manifest-verify", verify.ok, `files=${verify.files.length} bad=${verify.files.filter((f) => !f.ok).length}`),
  check("release-artifacts", existsSync(join(ROOT, "dist", `boss8787-v${pkg.version}.zip`)), `dist/boss8787-v${pkg.version}.zip`),
  check("evidence-files", ["verification-v0.5.0.json", "jbb-full-v042-boss8787-summary.json", "crosshost-canary.json"].every((f) => existsSync(join(ROOT, "docs", "evidence", f))), "docs/evidence"),
];

const failed = checks.filter((c) => !c.ok);
const result = {
  at: new Date().toISOString(),
  system: "boss8787",
  version: pkg.version,
  ok: failed.length === 0,
  checks,
  failed: failed.map((c) => c.name),
};
mkdirSync(join(ROOT, "state"), { recursive: true });
writeFileSync(join(ROOT, "state", "system-audit.json"), JSON.stringify(result, null, 2) + "\n", "utf8");
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 2);
