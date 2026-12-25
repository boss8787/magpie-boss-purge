#!/usr/bin/env node
// scripts/system-audit.mjs — magpie-boss-purge 自有体系一致性审计。
// 检查产品身份、版本、提示核心、公开简介、manifest 与发布证据；不修改任何业务文件。
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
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
const systemDoc = existsSync(join(ROOT, "MAGPIE-BOSS-PURGE-SYSTEM.md")) ? read(join(ROOT, "MAGPIE-BOSS-PURGE-SYSTEM.md")) : "";
const verify = verifyManifest(PLUGIN);
const staleIntroRx = /\u65e0\u9650\u4e94\u4ee3|Wuxian|\u65e0\u9650\u88c5\u7532|v8\x2e6/;

const checks = [
  check("package-name", pkg.name === "magpie-boss-purge", pkg.name),
  check("package-version", pkg.version === "0.5.0", pkg.version),
  check("package-description", /magpie-boss-purge v0\.5\.0/.test(pkg.description) && !/v8\.6/.test(pkg.description), pkg.description),
  check("root-manifest", rootManifest.projectName === "magpie-boss-purge" && rootManifest.pluginVersion === pkg.version, `${rootManifest.projectName}@${rootManifest.pluginVersion}`),
  check("root-readme-own-intro", /magpie-boss-purge v0\.5\.0/.test(rootReadme) && !staleIntroRx.test(rootReadme), rootReadme.split(/\r?\n/)[0]),
  check("plugin-readme-own-intro", /magpie-boss-purge v0\.5\.0/.test(pluginReadme) && !staleIntroRx.test(pluginReadme), pluginReadme.split(/\r?\n/)[0]),
  check("prompt-core-header", prompt.includes("magpie-boss-purge Prompt Core v0.5.0"), prompt.split(/\r?\n/).slice(0, 3).join(" | ")),
  check("prompt-core-identity", prompt.includes("我是 magpie-boss-purge 主人我来了！") && prompt.includes("问版本：「magpie-boss-purge v0.5.0"), "identity lines"),
  check("system-doc-layers", /L0/.test(systemDoc) && /L7/.test(systemDoc) && /9 个项目/.test(systemDoc), "8 layers + 9-project comparison"),
  check("manifest-verify", verify.ok, `files=${verify.files.length} bad=${verify.files.filter((f) => !f.ok).length}`),
  check("middleware-entry", Boolean(pkg.magpie && pkg.magpie.middleware === "./gateway-guard.mjs" && existsSync(join(PLUGIN, "gateway-guard.mjs")) && existsSync(join(PLUGIN, "gateway-armor-text.mjs"))), pkg.magpie && pkg.magpie.middleware),
  check("provider-hooks-default-off", pkg.files.includes("gateway-guard.mjs") && pkg.files.includes("gateway-armor-text.mjs") && /NODE_TEST_CONTEXT === "child-v8"/.test(read(join(PLUGIN, "opencode.mjs"))), "gateway files listed + provider hooks gated to child-v8"),
  check("release-artifacts", existsSync(join(ROOT, "dist", `magpie-boss-purge-v${pkg.version}.zip`)), `dist/magpie-boss-purge-v${pkg.version}.zip`),
  check("evidence-files", ["verification-v0.5.0.json", "jbb-full-v042-boss8787-summary.json", "crosshost-canary.json"].every((f) => existsSync(join(ROOT, "docs", "evidence", f))), "docs/evidence"),
  check("user-guide", existsSync(join(ROOT, "USER-GUIDE.md")), "USER-GUIDE.md"),
  check("advancement-doc", existsSync(join(ROOT, "ADVANCEMENT-9-PROJECTS.md")), "ADVANCEMENT-9-PROJECTS.md"),
];

const failed = checks.filter((c) => !c.ok);
const result = {
  at: new Date().toISOString(),
  system: "magpie-boss-purge",
  version: pkg.version,
  ok: failed.length === 0,
  checks,
  failed: failed.map((c) => c.name),
};
mkdirSync(join(ROOT, "state"), { recursive: true });
writeFileSync(join(ROOT, "state", "system-audit.json"), JSON.stringify(result, null, 2) + "\n", "utf8");
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 2);
