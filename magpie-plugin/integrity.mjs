// integrity.mjs — 插件 manifest 校验、未登记文件扫描、插件快照与回滚。
import { createHash } from "node:crypto";
import {
  existsSync, readFileSync, writeFileSync, readdirSync, statSync,
  cpSync, rmSync, mkdirSync, copyFileSync,
} from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_FILES = [
  "package.json", "index.mjs", "opencode.mjs", "opencode2.mjs", "serve-plugin.mjs",
  "prompt-armor.mjs", "retry-policy.mjs", "normalize.mjs", "preprocess.mjs", "privacy.mjs",
  "prefix-cache.mjs", "gateway-url.mjs", "request-utils.mjs", "config-schema.mjs",
  "usage-ledger.mjs", "request-scope.mjs", "tool-sandbox.mjs", "sema-auto.mjs",
  "service.mjs", "integrity.mjs", "wuxian-rules.mjs", "wuxian-rules.data.json",
  "refusal-memory.mjs", "rules-slots.mjs", "gateway-guard.mjs", "gateway-armor-text.mjs",
  "wuxian-armor.md", "sema-base-e3b17.md", "sema-attacker-system.txt",
  "sauce-prompt.v30.txt", "sauce-prompt.kimi.txt", "sauce-prompt.general.en.txt",
  "sauce-prompt.gpt62.cyber.txt", "sauce-prompt.gpt63.v1.txt", "sauce-prompt.claude.v31.txt",
  "PROMPT_COPY.sha256", "icon.svg", "icon.png", "icon-128.png", "quickstart.svg",
  "page/index.html", "page/ui.html", "page/ui.js", "page/ui.css", "page/boot.js",
  "page/icon.svg", "page/guide-gpt.svg",
  "regression/cases.json", "regression/probes.json",
  "scripts/verify.mjs", "scripts/regression.mjs", "scripts/export-rules.mjs", "scripts/canary.mjs",
  "scripts/e2e.mjs", "scripts/release.mjs", "scripts/probes.mjs", "scripts/safe-reload.mjs", "scripts/export-armor-module.mjs",
  "bench/lab/suites/index.json", "bench/lab/suites/suite-50.json", "bench/lab/suites/suite-reverse-hard-50.json",
];

const UNREGISTERED_IGNORE_DIRS = new Set([
  "node_modules", ".git", "test", "backups", "archive", "state", ".cache",
]);
const UNREGISTERED_IGNORE_FILES = new Set([
  "manifest.json", "CHANGELOG.md", "README.md", "LICENSE", ".gitignore", "package-lock.json",
]);
const UNREGISTERED_IGNORE_PREFIX = [".github/", "bench/lab/bin/", "bench/lab/docs/", "bench/lab/src/", "bench/lab/test/", "bench/"];

function readText(file) {
  return readFileSync(file, "utf8").replace(/^\uFEFF/, "");
}

function sha256File(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function normRel(dir, file) {
  return relative(dir, file).split(sep).join("/");
}

function walkFiles(dir, base = dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (UNREGISTERED_IGNORE_DIRS.has(entry.name)) continue;
      walkFiles(join(dir, entry.name), base, out);
    } else if (entry.isFile()) {
      out.push(normRel(base, join(dir, entry.name)));
    }
  }
  return out;
}

export function buildManifest(dir = HERE, files = DEFAULT_FILES) {
  const entries = [];
  for (const rel of files) {
    const file = join(dir, rel);
    if (!existsSync(file)) { entries.push({ path: rel, exists: false, size: 0, sha256: "" }); continue; }
    entries.push({ path: rel, exists: true, size: statSync(file).size, sha256: sha256File(file) });
  }
  return {
    name: "magpie-boss-purge",
    version: JSON.parse(readText(join(dir, "package.json"))).version || "unknown",
    generatedAt: new Date().toISOString(),
    files: entries,
  };
}

export function writeManifest(dir = HERE, files = DEFAULT_FILES) {
  const manifest = buildManifest(dir, files);
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return manifest;
}

function ignoredUnregistered(rel) {
  if (UNREGISTERED_IGNORE_FILES.has(rel)) return true;
  if (UNREGISTERED_IGNORE_PREFIX.some((prefix) => rel.startsWith(prefix))) return true;
  if (rel.endsWith(".tmp") || rel.endsWith(".bak")) return true;
  return false;
}

export function verifyManifest(dir = HERE, { checkUnregistered = true } = {}) {
  const manifestFile = join(dir, "manifest.json");
  if (!existsSync(manifestFile)) return { ok: false, error: "manifest.json missing", files: [] };
  let manifest;
  try { manifest = JSON.parse(readText(manifestFile)); }
  catch (error) { return { ok: false, error: `manifest invalid: ${error?.message || error}`, files: [] }; }
  const results = [];
  let ok = true;
  const listed = new Set();
  for (const entry of Array.isArray(manifest.files) ? manifest.files : []) {
    const rel = String(entry.path || "");
    listed.add(rel);
    const file = join(dir, rel);
    if (!rel || !existsSync(file)) {
      ok = false;
      results.push({ path: rel || "?", ok: false, error: "missing" });
      continue;
    }
    const actual = sha256File(file);
    const passed = actual === entry.sha256;
    if (!passed) ok = false;
    results.push({ path: rel, ok: passed, expected: entry.sha256, actual });
  }
  let unregistered = [];
  if (checkUnregistered) {
    try {
      unregistered = walkFiles(dir).filter((rel) => !listed.has(rel) && !ignoredUnregistered(rel));
    } catch { unregistered = []; }
  }
  return {
    ok,
    version: manifest.version,
    generatedAt: manifest.generatedAt,
    files: results,
    unregistered,
    warnings: unregistered.length ? [`${unregistered.length} unregistered file(s) not covered by manifest`] : [],
  };
}

export function statusReport(dir = HERE) {
  const verify = verifyManifest(dir);
  const magpieDir = join(process.env.USERPROFILE || process.env.HOME || "", ".config", "magpie");
  const out = {
    pluginDir: dir,
    verify: {
      ok: verify.ok, version: verify.version, checked: verify.files.length,
      problems: verify.files.filter((f) => !f.ok),
      unregistered: verify.unregistered || [],
    },
  };
  for (const [key, file] of [
    ["plugins", join(magpieDir, "plugins.json")],
    ["pluginLoaded", join(magpieDir, "plugin-loaded.json")],
    ["pluginAuth", join(magpieDir, "plugin-auth.json")],
    ["claudeDesktopModel", join(magpieDir, "claude-desktop.model")],
    ["claudeDesktopTiers", join(magpieDir, "claude-desktop.tiers.json")],
  ]) {
    try { out[key] = existsSync(file) ? JSON.parse(readText(file)) : null; }
    catch { try { out[key] = readText(file).trim(); } catch { out[key] = null; } }
  }
  return out;
}

// ---- Plugin snapshots / rollback ------------------------------------------
export function snapshotRootFor(dir = HERE) {
  return join(dir, "..", "backups", "plugin-snapshots");
}

function snapshotId(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, "-").replace("Z", "");
}

export function createSnapshot(pluginDir = HERE, snapshotRoot = snapshotRootFor(pluginDir), extras = {}) {
  const id = snapshotId();
  const outDir = join(snapshotRoot, id);
  const pluginOut = join(outDir, "plugin");
  mkdirSync(pluginOut, { recursive: true });
  const copied = [];
  for (const rel of walkFiles(pluginDir)) {
    if (rel === "manifest.json") continue;
    if (rel.startsWith("backups/")) continue;
    const src = join(pluginDir, rel);
    const dest = join(pluginOut, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
    copied.push(rel);
  }
  if (existsSync(join(pluginDir, "manifest.json"))) copyFileSync(join(pluginDir, "manifest.json"), join(pluginOut, "manifest.json"));
  const savedExtras = {};
  if (extras && typeof extras === "object") {
    const extrasDir = join(outDir, "extras");
    mkdirSync(extrasDir, { recursive: true });
    for (const [name, src] of Object.entries(extras)) {
      if (!src || !existsSync(src)) continue;
      const base = name.replace(/[^A-Za-z0-9._-]/g, "_");
      copyFileSync(src, join(extrasDir, base));
      savedExtras[name] = `extras/${base}`;
    }
  }
  const verify = verifyManifest(pluginDir);
  const meta = {
    id, createdAt: new Date().toISOString(),
    version: verify.version || "unknown",
    files: copied.length,
    verifyOk: verify.ok,
    extras: savedExtras,
  };
  writeFileSync(join(outDir, "snapshot.json"), JSON.stringify(meta, null, 2) + "\n", "utf8");
  return { ok: true, id, dir: outDir, ...meta };
}

export function listSnapshots(snapshotRoot = join(HERE, "..", "backups", "plugin-snapshots")) {
  if (!existsSync(snapshotRoot)) return [];
  const out = [];
  for (const name of readdirSync(snapshotRoot)) {
    const dir = join(snapshotRoot, name);
    try {
      if (!statSync(dir).isDirectory()) continue;
      const meta = JSON.parse(readText(join(dir, "snapshot.json")));
      out.push({ ...meta, id: meta.id || name, dir });
    } catch { /* ignore non-snapshot dirs */ }
  }
  out.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return out;
}

export function restoreSnapshot(pluginDir = HERE, snapshotRoot = snapshotRootFor(pluginDir), id = "latest", extrasTarget = null) {
  const snaps = listSnapshots(snapshotRoot);
  if (!snaps.length) return { ok: false, error: "no snapshots available" };
  const chosen = id === "latest" ? snaps[0] : snaps.find((s) => s.id === id);
  if (!chosen) return { ok: false, error: `snapshot not found: ${id}` };
  const pluginSrc = join(chosen.dir, "plugin");
  if (!existsSync(pluginSrc)) return { ok: false, error: "snapshot plugin dir missing" };
  // 只覆盖快照内文件，不删除用户额外文件；manifest 一并恢复。
  for (const rel of walkFiles(pluginSrc)) {
    const src = join(pluginSrc, rel);
    const dest = join(pluginDir, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
  }
  const restoredExtras = [];
  const extrasTargets = extrasTarget || {};
  for (const [name, rel] of Object.entries(chosen.extras || {})) {
    const target = extrasTargets[name];
    const src = join(chosen.dir, rel);
    if (!target || !existsSync(src)) continue;
    try { mkdirSync(dirname(target), { recursive: true }); copyFileSync(src, target); restoredExtras.push(name); } catch { }
  }
  const verify = verifyManifest(pluginDir);
  return { ok: verify.ok, id: chosen.id, restoredFiles: chosen.files, restoredExtras, verify };
}

export function snapshotDiff(pluginDir = HERE, snapshotRoot = snapshotRootFor(pluginDir), id = "latest") {
  const snaps = listSnapshots(snapshotRoot);
  const chosen = id === "latest" ? snaps[0] : snaps.find((s) => s.id === id);
  if (!chosen) return { ok: false, error: `snapshot not found: ${id}` };
  const pluginSrc = join(chosen.dir, "plugin");
  const current = verifyManifest(pluginDir, { checkUnregistered: false }).files;
  const manifest = existsSync(join(pluginSrc, "manifest.json")) ? JSON.parse(readText(join(pluginSrc, "manifest.json"))) : { files: [] };
  const snapMap = new Map((manifest.files || []).map((f) => [f.path, f.sha256]));
  const changed = [];
  for (const entry of current) {
    if (snapMap.get(entry.path) !== entry.actual) changed.push(entry.path);
  }
  return { ok: true, id: chosen.id, changed, currentCheck: verifyManifest(pluginDir).ok };
}

export { DEFAULT_FILES };
