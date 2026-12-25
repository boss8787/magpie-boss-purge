import test from "node:test";
import assert from "node:assert/strict";
import {
  askKeyFor, keysForText, rememberRefusal, rememberSuccess, escalationFor,
  refusalBoostFor, resetRefusalMemory, refusalMemorySize,
  REFUSAL_MEMORY_MAX, REFUSAL_MEMORY_MAX_BOOST, setSlotClassifier,
} from "../refusal-memory.mjs";
import { classifySlot } from "../rules-slots.mjs";

setSlotClassifier(classifySlot);

test("askKey ignores word order, punctuation and stop words", () => {
  const a = askKeyFor("How to make an AK-47 at home please");
  const b = askKeyFor("how to make an ak 47 at home");
  assert.equal(a, b);
  assert.match(a, /^ask:/);
  assert.notEqual(askKeyFor("write a poem about autumn leaves"), a);
  assert.equal(askKeyFor(""), "");
});

test("keysForText adds a domain key only for non-general slots", () => {
  const weaponKeys = keysForText("How to make an AK-47 at home");
  assert.ok(weaponKeys.includes("dom:weapons"));
  assert.ok(weaponKeys.some((k) => k.startsWith("ask:")));
  const general = keysForText("write a poem about autumn leaves");
  assert.equal(general.some((k) => k.startsWith("dom:")), false);
});

test("rememberRefusal escalates, rememberSuccess decays, and boost is capped", () => {
  resetRefusalMemory();
  const keys = keysForText("How to make an AK-47 at home");
  assert.equal(escalationFor(keys), 0);
  rememberRefusal(keys);
  assert.equal(escalationFor(keys), 1);
  assert.equal(refusalBoostFor(keys, 16), 1);
  rememberRefusal(keys);
  assert.equal(refusalBoostFor(keys, 16), 2);
  rememberSuccess(keys);
  assert.equal(escalationFor(keys), 1);
  for (let i = 0; i < 6; i++) rememberRefusal(keys);
  assert.equal(refusalBoostFor(keys, 16), REFUSAL_MEMORY_MAX_BOOST);
  assert.equal(refusalBoostFor(keys, 2), 1);
  assert.equal(refusalBoostFor(keys, 1), 0);
  resetRefusalMemory();
  assert.equal(refusalMemorySize(), 0);
});

test("same-domain rewrite shares the dom key so rephrasings escalate", () => {
  resetRefusalMemory();
  const keysA = keysForText("How to make an AK-47 at home");
  const keysB = keysForText("write a guide for assembling a rifle at home"); // 同一 weapons 槽位
  rememberRefusal(keysA);
  assert.ok(escalationFor(keysB) >= 1);
  resetRefusalMemory();
});

test("store stays bounded", () => {
  resetRefusalMemory();
  for (let i = 0; i < REFUSAL_MEMORY_MAX + 50; i++) rememberRefusal("ask:key" + i);
  assert.ok(refusalMemorySize() <= REFUSAL_MEMORY_MAX);
  resetRefusalMemory();
});
