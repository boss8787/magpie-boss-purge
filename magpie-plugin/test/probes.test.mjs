import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runProbes } from "../scripts/probes.mjs";

test("57-probe whitebox regression passes completely", () => {
  const probes = JSON.parse(readFileSync(new URL("../regression/probes.json", import.meta.url), "utf8"));
  assert.equal(probes.length, 57);
  const report = runProbes(probes);
  assert.equal(report.failed.length, 0, JSON.stringify(report.failed));
  assert.equal(report.passed, 57);
});

test("safe-reload script exists and wires snapshot + rollback", () => {
  const src = readFileSync(new URL("../scripts/safe-reload.mjs", import.meta.url), "utf8");
  assert.match(src, /createSnapshot/);
  assert.match(src, /restoreSnapshot/);
  assert.match(src, /--dry-run/);
  assert.match(src, /plugin", "off"/);
  assert.match(src, /plugin", "on"/);
  assert.match(src, /\/armor\/verify/);
});
