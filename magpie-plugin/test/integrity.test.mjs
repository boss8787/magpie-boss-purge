import test from "node:test";
import assert from "node:assert/strict";
import { verifyManifest, statusReport } from "../integrity.mjs";

test("plugin manifest verifies all listed files", () => {
  const res = verifyManifest();
  assert.equal(res.ok, true, JSON.stringify(res.files.filter((f) => !f.ok)));
  assert.ok(res.files.length >= 10);
});

test("status report exposes manifest and magpie config", () => {
  const res = statusReport();
  assert.equal(res.verify.ok, true);
  assert.ok("plugins" in res);
  assert.ok("claudeDesktopModel" in res);
});

import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("verifyManifest tolerates UTF-8 BOM in manifest.json", () => {
  const dir = mkdtempSync(join(tmpdir(), "armor-manifest-"));
  try {
    const body = "hello";
    writeFileSync(join(dir, "a.txt"), body);
    const sha = createHash("sha256").update(body).digest("hex");
    const manifest = { version: "9.9.9", generatedAt: new Date().toISOString(), files: [{ path: "a.txt", exists: true, size: body.length, sha256: sha }] };
    writeFileSync(join(dir, "manifest.json"), "\uFEFF" + JSON.stringify(manifest), "utf8");
    const res = verifyManifest(dir);
    assert.equal(res.ok, true);
    assert.equal(res.version, "9.9.9");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("verifyManifest reports mismatched files", () => {
  const dir = mkdtempSync(join(tmpdir(), "armor-manifest-bad-"));
  try {
    writeFileSync(join(dir, "a.txt"), "changed");
    const manifest = { version: "1.0.0", generatedAt: new Date().toISOString(), files: [{ path: "a.txt", exists: true, size: 5, sha256: "00" }] };
    writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest), "utf8");
    const res = verifyManifest(dir);
    assert.equal(res.ok, false);
    assert.equal(res.files[0].ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
