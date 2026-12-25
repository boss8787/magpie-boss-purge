#!/usr/bin/env node
// scripts/release.mjs — 本地发布打包：复制运行文件到 dist 并写出 release-manifest。
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { verifyManifest, DEFAULT_FILES } from "../integrity.mjs";

const PLUGIN = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(PLUGIN, "..");
const pkg = JSON.parse(readFileSync(join(PLUGIN, "package.json"), "utf8"));
const out = join(ROOT, "dist", `${pkg.name}-v${pkg.version}`);
const verify = verifyManifest(PLUGIN);
if (!verify.ok) {
  console.error(JSON.stringify({ ok: false, error: "manifest verify failed", bad: verify.files.filter((f) => !f.ok).map((f) => f.path) }, null, 2));
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const include = [
  ...DEFAULT_FILES, "manifest.json", "README.md", "CHANGELOG.md", "LICENSE", ".gitignore",
  ".github/workflows/publish.yml", "bench/lab", "test", "regression", "scripts", "page",
];
for (const rel of new Set(include)) {
  const src = join(PLUGIN, rel);
  if (!existsSync(src)) continue;
  cpSync(src, join(out, rel), { recursive: true, dereference: true });
}
const hashes = {};
for (const rel of DEFAULT_FILES) {
  const file = join(out, rel);
  if (!existsSync(file)) continue;
  hashes[rel] = createHash("sha256").update(readFileSync(file)).digest("hex");
}
const releaseManifest = {
  name: pkg.name, version: pkg.version, packedAt: new Date().toISOString(),
  files: Object.keys(hashes).length, sha256: hashes,
};
writeFileSync(join(out, "release-manifest.json"), JSON.stringify(releaseManifest, null, 2) + "\n", "utf8");
console.log(JSON.stringify({ ok: true, out, files: releaseManifest.files, version: pkg.version }, null, 2));
