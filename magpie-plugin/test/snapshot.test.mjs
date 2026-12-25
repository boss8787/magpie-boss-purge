import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { createSnapshot, listSnapshots, restoreSnapshot, snapshotDiff, verifyManifest } from "../integrity.mjs";
import { normalizeConfig, applyConfigPatch, CONFIG_KEYS, DEFAULTS } from "../config-schema.mjs";

test("config schema exposes fallbacks and switchOnRefuse with validation", () => {
  assert.equal(CONFIG_KEYS.includes("fallbacks"), true);
  assert.equal(CONFIG_KEYS.includes("switchOnRefuse"), true);
  const out = normalizeConfig({ fallbacks: " armor/a , , armor/b, armor/a ", switchOnRefuse: false });
  assert.equal(out.fallbacks, "armor/a,armor/b");
  assert.equal(out.switchOnRefuse, false);
  const patched = applyConfigPatch(DEFAULTS, { fallbacks: "armor/x,armor/y" });
  assert.equal(patched.fallbacks, "armor/x,armor/y");
  assert.throws(() => applyConfigPatch(DEFAULTS, { fallbacks: 42 }), { message: "invalid fallbacks" });
  assert.throws(() => applyConfigPatch(DEFAULTS, { switchOnRefuse: "no" }), { message: "invalid switchOnRefuse" });
});

test("snapshot create, diff and restore round-trip plugin files and extras", () => {
  const plugin = mkdtempSync(join(tmpdir(), "armor-snap-plugin-"));
  const root = mkdtempSync(join(tmpdir(), "armor-snap-root-"));
  const home = mkdtempSync(join(tmpdir(), "armor-snap-home-"));
  try {
    writeFileSync(join(plugin, "a.txt"), "one");
    writeFileSync(join(plugin, "package.json"), JSON.stringify({ name: "x", version: "9.0.0" }));
    const sha = createHash("sha256").update("one").digest("hex");
    writeFileSync(join(plugin, "manifest.json"), JSON.stringify({ version: "9.0.0", files: [{ path: "a.txt", sha256: sha }] }), "utf8");
    const extra = join(home, "config.json");
    writeFileSync(extra, JSON.stringify({ a: 1 }));
    const snap = createSnapshot(plugin, root, { "config.json": extra });
    assert.equal(snap.ok, true);
    assert.equal(listSnapshots(root).length, 1);

    writeFileSync(join(plugin, "a.txt"), "two");
    writeFileSync(extra, JSON.stringify({ a: 2 }));
    const diff = snapshotDiff(plugin, root, snap.id);
    assert.equal(diff.ok, true);
    assert.ok(diff.changed.includes("a.txt"));

    const restored = restoreSnapshot(plugin, root, snap.id, { "config.json": extra });
    assert.equal(restored.ok, true);
    assert.equal(readFileSync(join(plugin, "a.txt"), "utf8"), "one");
    assert.deepEqual(JSON.parse(readFileSync(extra, "utf8")), { a: 1 });
  } finally {
    rmSync(plugin, { recursive: true, force: true });
    rmSync(root, { recursive: true, force: true });
    rmSync(home, { recursive: true, force: true });
  }
});

test("verifyManifest reports unregistered runtime files as warnings", () => {
  const dir = mkdtempSync(join(tmpdir(), "armor-unreg-"));
  try {
    writeFileSync(join(dir, "a.txt"), "one");
    writeFileSync(join(dir, "b.txt"), "two");
    writeFileSync(join(dir, "manifest.json"), JSON.stringify({ version: "1", files: [{ path: "a.txt", sha256: "x" }] }));
    const res = verifyManifest(dir);
    assert.ok(Array.isArray(res.unregistered));
    assert.ok(res.unregistered.includes("b.txt"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
