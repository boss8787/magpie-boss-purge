#!/usr/bin/env node
// scripts/verify.mjs — 插件 manifest 校验 / 状态 / 备份 / 快照 / 回滚
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import {
  verifyManifest, statusReport, writeManifest,
  createSnapshot, listSnapshots, restoreSnapshot, snapshotDiff, snapshotRootFor,
} from "../integrity.mjs";

const PLUGIN_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT_ROOT = snapshotRootFor(PLUGIN_DIR);

function resolveArmorHome() {
  const direct = process.env.ARMOR_REWRITE_HOME || process.env.ARMOR_HOME;
  if (direct) return direct;
  const candidates = [
    join(process.env.HOME || process.env.USERPROFILE || "", ".local", "share", "magpie-armor"),
    join(tmpdir(), ".local", "share", "magpie-armor"),
  ];
  for (const dir of candidates) {
    try { if (existsSync(join(dir, "config.json")) || existsSync(join(dir, "page-token"))) return dir; } catch { }
  }
  return candidates[candidates.length - 1];
}

const ARMOR_HOME = resolveArmorHome();
const CONFIG = join(ARMOR_HOME, "config.json");
const CONFIG_BAK = join(ARMOR_HOME, "config.json.bak");
const CLAUDE_MODEL = join(process.env.USERPROFILE || process.env.HOME || "", ".config", "magpie", "claude-desktop.model");
const CLAUDE_TIERS = join(process.env.USERPROFILE || process.env.HOME || "", ".config", "magpie", "claude-desktop.tiers.json");
const cmd = process.argv[2] || "verify";

function extraFiles() {
  return {
    "config.json": CONFIG,
    "claude-desktop.model": CLAUDE_MODEL,
    "claude-desktop.tiers.json": CLAUDE_TIERS,
  };
}

function restoreTargets() {
  return {
    "config.json": CONFIG,
    "claude-desktop.model": CLAUDE_MODEL,
    "claude-desktop.tiers.json": CLAUDE_TIERS,
  };
}

if (cmd === "verify") {
  const res = verifyManifest(PLUGIN_DIR);
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
} else if (cmd === "status") {
  const res = statusReport(PLUGIN_DIR);
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.verify.ok ? 0 : 1);
} else if (cmd === "generate") {
  const manifest = writeManifest(PLUGIN_DIR);
  console.log(JSON.stringify({ ok: true, files: manifest.files.length, version: manifest.version, generatedAt: manifest.generatedAt }, null, 2));
} else if (cmd === "backup") {
  mkdirSync(ARMOR_HOME, { recursive: true });
  if (!existsSync(CONFIG)) { console.error("config.json missing at " + CONFIG); process.exit(1); }
  copyFileSync(CONFIG, CONFIG_BAK);
  console.log(JSON.stringify({ ok: true, backedUp: CONFIG_BAK }));
} else if (cmd === "rollback") {
  if (!existsSync(CONFIG_BAK)) { console.error("config.json.bak missing at " + CONFIG_BAK); process.exit(1); }
  copyFileSync(CONFIG_BAK, CONFIG);
  console.log(JSON.stringify({ ok: true, restored: CONFIG, from: CONFIG_BAK }));
} else if (cmd === "snapshot") {
  const res = createSnapshot(PLUGIN_DIR, SNAPSHOT_ROOT, extraFiles());
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
} else if (cmd === "snapshots") {
  const list = listSnapshots(SNAPSHOT_ROOT).map(({ dir, ...meta }) => ({ ...meta, dir }));
  console.log(JSON.stringify({ ok: true, root: SNAPSHOT_ROOT, snapshots: list }, null, 2));
} else if (cmd === "restore") {
  const id = process.argv[3] || "latest";
  const res = restoreSnapshot(PLUGIN_DIR, SNAPSHOT_ROOT, id, restoreTargets());
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
} else if (cmd === "diff") {
  const id = process.argv[3] || "latest";
  const res = snapshotDiff(PLUGIN_DIR, SNAPSHOT_ROOT, id);
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.ok ? 0 : 1);
} else {
  console.error("usage: node scripts/verify.mjs <verify|status|generate|backup|rollback|snapshot|snapshots|restore|diff>");
  process.exit(2);
}
