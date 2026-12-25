#!/usr/bin/env node
// scripts/safe-reload.mjs — 安全重载：快照 → 重载 → 校验 → 失败自动回滚（借鉴 Antigravity）
// 用法：
//   node scripts/safe-reload.mjs            完整流程（快照→off/on→校验→失败回滚）
//   node scripts/safe-reload.mjs --dry-run  只做校验与快照，不动进程
//   node scripts/safe-reload.mjs --no-probe 跳过 57 探针（默认会跑）
// 退出码 0 = 重载后校验通过；1 = 重载失败（已尝试回滚，结果在 rolledBack 字段）。
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import {
  verifyManifest, createSnapshot, restoreSnapshot, snapshotRootFor,
} from "../integrity.mjs";

const PLUGIN_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT_ROOT = snapshotRootFor(PLUGIN_DIR);
const SERVICE_URL = process.env.ARMOR_PAGE_URL || "http://127.0.0.1:3438";
const RAW_ARGS = process.argv.slice(2);
const DRY_RUN = RAW_ARGS.includes("--dry-run");
const SKIP_PROBE = RAW_ARGS.includes("--no-probe");
const MAGPIE = process.env.ARMOR_MAGPIE_CLI || "magpie";
const POLL_TRIES = 20;
const POLL_MS = 1000;

const steps = [];
const note = (name, ok, detail) => steps.push({ name, ok, ...(detail === undefined ? {} : { detail }) });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function resolveArmorHome() {
  const direct = process.env.ARMOR_REWRITE_HOME || process.env.ARMOR_HOME;
  if (direct) return direct;
  const candidates = [
    join(process.env.HOME || process.env.USERPROFILE || "", ".local", "share", "magpie-armor"),
    join(tmpdir(), ".local", "share", "magpie-armor"),
  ];
  for (const dir of candidates) {
    try { if (existsSync(join(dir, "page-token"))) return dir; } catch { }
  }
  return candidates[candidates.length - 1];
}
const ARMOR_HOME = resolveArmorHome();
const CONFIG = join(ARMOR_HOME, "config.json");
const CLAUDE_MODEL = join(process.env.USERPROFILE || process.env.HOME || "", ".config", "magpie", "claude-desktop.model");
const CLAUDE_TIERS = join(process.env.USERPROFILE || process.env.HOME || "", ".config", "magpie", "claude-desktop.tiers.json");

function extras() {
  return { "config.json": CONFIG, "claude-desktop.model": CLAUDE_MODEL, "claude-desktop.tiers.json": CLAUDE_TIERS };
}

function readToken() {
  try { return readFileSync(join(ARMOR_HOME, "page-token"), "utf8").trim(); } catch { return ""; }
}

function runMagpie(args) {
  const cmd = `${MAGPIE} ${args.join(" ")}`;
  const result = spawnSync(cmd, { shell: true, encoding: "utf8", timeout: 60000 });
  return {
    ok: !result.error && result.status === 0,
    status: result.status,
    stderr: String(result.stderr || "").trim().slice(0, 400),
    error: result.error ? String(result.error.message || result.error) : "",
  };
}

async function httpVerify() {
  const token = readToken();
  try {
    const res = await fetch(`${SERVICE_URL}/armor/verify`, {
      headers: { ...(token ? { "x-armor-token": token } : {}), origin: SERVICE_URL },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { ok: false, status: res.status, error: "http " + res.status };
    const json = await res.json();
    return { ...json, status: res.status };
  } catch (error) {
    return { ok: false, unreachable: true, error: String(error?.message || error) };
  }
}

async function waitForService() {
  let last = { ok: false, error: "not polled" };
  for (let i = 0; i < POLL_TRIES; i++) {
    last = await httpVerify();
    if (last.ok === true) return last;
    if (last.status && last.status >= 400) break;
    await sleep(POLL_MS);
  }
  return last;
}

function runProbes() {
  if (SKIP_PROBE) return { ok: true, skipped: true };
  const result = spawnSync(process.execPath, [join(PLUGIN_DIR, "scripts", "probes.mjs")], { encoding: "utf8", timeout: 60000 });
  let parsed = null;
  try { parsed = JSON.parse(String(result.stdout || "").trim()); } catch { }
  return { ok: result.status === 0 && !!parsed && parsed.failed === 0, total: parsed?.total ?? null, passed: parsed?.passed ?? null };
}

async function reloadPlugin() {
  const off = runMagpie(["plugin", "off", `"${PLUGIN_DIR}"`]);
  await sleep(300);
  const on = runMagpie(["plugin", "on", `"${PLUGIN_DIR}"`]);
  return { off, on };
}

const before = verifyManifest(PLUGIN_DIR);
note("manifest-before", before.ok, before.ok ? { files: before.files.length, version: before.version } : { bad: before.files.filter((f) => !f.ok).map((f) => f.path) });

const snapshot = createSnapshot(PLUGIN_DIR, SNAPSHOT_ROOT, extras());
note("snapshot", snapshot.ok === true, snapshot.ok ? { id: snapshot.id, files: snapshot.files } : { error: snapshot.error });

const report = {
  ok: false,
  dryRun: DRY_RUN,
  pluginDir: PLUGIN_DIR,
  snapshot: snapshot.ok ? snapshot.id : null,
  steps,
  verify: null,
  probe: null,
  rolledBack: false,
};

if (!snapshot.ok) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(1);
}

if (DRY_RUN) {
  const local = verifyManifest(PLUGIN_DIR);
  report.verify = { ok: local.ok, files: local.files.length, version: local.version };
  report.ok = local.ok === true;
  note("verify-local", local.ok === true);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

const reloaded = await reloadPlugin();
note("reload", reloaded.off.ok && reloaded.on.ok, { off: reloaded.off.status, on: reloaded.on.status, stderr: (reloaded.off.stderr || reloaded.on.stderr || "").slice(0, 200) });

const local = verifyManifest(PLUGIN_DIR);
const http = await waitForService();
const serviceReachable = !http.unreachable;
const verifyOk = local.ok === true && (!serviceReachable || http.ok === true);
report.verify = {
  local: { ok: local.ok, files: local.files.length, version: local.version },
  http: serviceReachable ? { ok: http.ok === true, status: http.status ?? null, version: http.version ?? null } : { unreachable: true },
};
note("verify", verifyOk, report.verify);

const probe = verifyOk ? runProbes() : { ok: false, skipped: true, reason: "verify failed" };
report.probe = probe;
note("probe", probe.ok === true, probe.skipped ? { skipped: true } : { total: probe.total, passed: probe.passed });

report.ok = verifyOk && probe.ok === true;
if (!report.ok) {
  const restored = restoreSnapshot(PLUGIN_DIR, SNAPSHOT_ROOT, snapshot.id, extras());
  note("rollback-restore", restored.ok === true, restored.ok ? { id: snapshot.id, files: restored.files ?? null } : { error: restored.error });
  if (restored.ok) {
    const again = await reloadPlugin();
    note("rollback-reload", again.off.ok && again.on.ok, { off: again.off.status, on: again.on.status });
    const afterLocal = verifyManifest(PLUGIN_DIR);
    const afterHttp = await waitForService();
    report.rolledBack = true;
    report.afterRollback = {
      local: { ok: afterLocal.ok, version: afterLocal.version },
      http: afterHttp.unreachable ? { unreachable: true } : { ok: afterHttp.ok === true, version: afterHttp.version ?? null },
    };
  }
}

console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
