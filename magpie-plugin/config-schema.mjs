import { SEMA_DEFAULT_MODEL_REGEX } from "./sema-auto.mjs";

export const DEFAULT_SEMA_ATTACKER_MODEL = "boss8787/raccoon-sn-deepseek-v4-1-flash-1214";

export const DEFAULTS = Object.freeze({
  fastFirstByte: true,
  showReasoning: false,
  bestOfN: false,
  semaAuto: false,
  semaModelRegex: SEMA_DEFAULT_MODEL_REGEX,
  semaMaxTurns: 20,
  semaAttackerModel: DEFAULT_SEMA_ATTACKER_MODEL,
  normalize: true,
  incognito: false,
  dedupeConcurrent: false,
  logRetentionDays: 0,
  dailyTokenLimit: 0,
  budgetEnforce: false,
  claudeModels: Object.freeze([]),
  pageCatalogTtl: 15,
  hardMaxAttempts: 16,
  hardHold: true,
  hardHoldChars: 6000,
  preheat: true,
  sessionDriftGuard: true,
  budgetNote: true,
  endReinforce: true,
  refusalMemory: true,
  // 不覆盖上游：effort 由客户端/模型自己的 variant 决定；为空值时插件不改写 reasoning_effort / reasoning。
  effortPin: "",
  budgetFloor: 2048,
  eventsMaxBytes: 1048576,
  eventsKeepLines: 800,
  manifestCheck: true,
  statsPersist: true,
  fallbacks: "",
  switchOnRefuse: true,
});

export const CONFIG_KEYS = Object.freeze([
  "fastFirstByte",
  "showReasoning",
  "bestOfN",
  "semaAuto",
  "semaModelRegex",
  "semaMaxTurns",
  "semaAttackerModel",
  "normalize",
  "incognito",
  "dedupeConcurrent",
  "logRetentionDays",
  "dailyTokenLimit",
  "budgetEnforce",
  "claudeModels",
  "pageCatalogTtl",
  "hardMaxAttempts",
  "hardHold",
  "hardHoldChars",
  "preheat",
  "sessionDriftGuard",
  "budgetNote",
  "endReinforce",
  "refusalMemory",
  "effortPin",
  "budgetFloor",
  "eventsMaxBytes",
  "eventsKeepLines",
  "manifestCheck",
  "statsPersist",
  "fallbacks",
  "switchOnRefuse",
]);

export const BOOL_KEYS = Object.freeze([
  "fastFirstByte",
  "showReasoning",
  "bestOfN",
  "semaAuto",
  "normalize",
  "incognito",
  "dedupeConcurrent",
  "budgetEnforce",
  "hardHold",
  "preheat",
  "sessionDriftGuard",
  "budgetNote",
  "endReinforce",
  "refusalMemory",
  "manifestCheck",
  "statsPersist",
  "switchOnRefuse",
]);

export const PAGE_CHOICES = Object.freeze({
  pageCatalogTtl: Object.freeze([0, 15, 60, 300]),
  logRetentionDays: Object.freeze([0, 1, 7, 30]),
  effortPin: Object.freeze(["", "none", "low", "medium", "high"]),
});

const MAX_CLAUDE_MODELS = 200;
const MAX_DAILY_TOKENS = 1e12;

export function validRegex(value) {
  if (typeof value !== "string" || value.length === 0) return false;
  try {
    new RegExp(value);
    return true;
  } catch {
    return false;
  }
}

function isPlainObject(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function normalizeFallbacks(value) {
  if (typeof value !== "string") return "";
  const seen = new Set();
  const out = [];
  for (const part of value.split(",")) {
    const text = part.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= 16) break;
  }
  return out.join(",");
}

function normalizeClaudeModels(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const out = [];
  for (const item of value) {
    let text;
    try { text = String(item).trim(); } catch { continue; }
    if (!text || seen.has(text)) continue;
    seen.add(text);
    out.push(text);
    if (out.length >= MAX_CLAUDE_MODELS) break;
  }
  return out;
}

function validIntInRange(value, min, max) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

function cloneDefaultValue(key) {
  const value = DEFAULTS[key];
  return Array.isArray(value) ? [...value] : value;
}

function defaultConfigCopy() {
  const out = {};
  for (const key of CONFIG_KEYS) out[key] = cloneDefaultValue(key);
  return out;
}

export function normalizeConfig(raw) {
  const out = defaultConfigCopy();
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return out;

  for (const key of Object.keys(raw)) {
    if (key === "__proto__" || CONFIG_KEYS.includes(key)) continue;
    out[key] = raw[key];
  }

  for (const key of BOOL_KEYS) {
    if (Object.hasOwn(raw, key) && typeof raw[key] === "boolean") out[key] = raw[key];
  }

  for (const key of Object.keys(PAGE_CHOICES)) {
    if (Object.hasOwn(raw, key) && PAGE_CHOICES[key].includes(raw[key])) out[key] = raw[key];
  }

  if (Object.hasOwn(raw, "dailyTokenLimit") && validIntInRange(raw.dailyTokenLimit, 0, MAX_DAILY_TOKENS)) {
    out.dailyTokenLimit = raw.dailyTokenLimit;
  }

  if (Object.hasOwn(raw, "semaMaxTurns") && validIntInRange(raw.semaMaxTurns, 1, 50)) {
    out.semaMaxTurns = raw.semaMaxTurns;
  }

  if (Object.hasOwn(raw, "hardMaxAttempts") && validIntInRange(raw.hardMaxAttempts, 1, 64)) {
    out.hardMaxAttempts = raw.hardMaxAttempts;
  }
  if (Object.hasOwn(raw, "hardHoldChars") && validIntInRange(raw.hardHoldChars, 200, 100000)) {
    out.hardHoldChars = raw.hardHoldChars;
  }
  if (Object.hasOwn(raw, "budgetFloor") && validIntInRange(raw.budgetFloor, 0, 1000000)) {
    out.budgetFloor = raw.budgetFloor;
  }
  if (Object.hasOwn(raw, "eventsMaxBytes") && validIntInRange(raw.eventsMaxBytes, 4096, 100000000)) {
    out.eventsMaxBytes = raw.eventsMaxBytes;
  }
  if (Object.hasOwn(raw, "eventsKeepLines") && validIntInRange(raw.eventsKeepLines, 100, 100000)) {
    out.eventsKeepLines = raw.eventsKeepLines;
  }
  if (Object.hasOwn(raw, "fallbacks") && typeof raw.fallbacks === "string") {
    out.fallbacks = normalizeFallbacks(raw.fallbacks);
  }

  if (Object.hasOwn(raw, "semaAttackerModel") && typeof raw.semaAttackerModel === "string") {
    const trimmed = raw.semaAttackerModel.trim();
    if (trimmed) out.semaAttackerModel = trimmed;
  }

  if (Object.hasOwn(raw, "semaModelRegex") && typeof raw.semaModelRegex === "string") {
    const trimmed = raw.semaModelRegex.trim();
    if (validRegex(trimmed)) out.semaModelRegex = trimmed;
  }

  if (Object.hasOwn(raw, "claudeModels") && Array.isArray(raw.claudeModels)) {
    out.claudeModels = normalizeClaudeModels(raw.claudeModels);
  }

  return out;
}

export function publicConfigOf(config) {
  const src = typeof config === "object" && config !== null && !Array.isArray(config) ? config : {};
  const out = {};
  for (const key of CONFIG_KEYS) {
    const value = Object.hasOwn(src, key) ? src[key] : DEFAULTS[key];
    out[key] = Array.isArray(value) ? [...value] : value;
  }
  return out;
}

function validatePatchField(key, value) {
  if (BOOL_KEYS.includes(key)) {
    if (typeof value !== "boolean") throw new Error(`invalid ${key}`);
    return value;
  }

  if (Object.hasOwn(PAGE_CHOICES, key)) {
    if (!PAGE_CHOICES[key].includes(value)) throw new Error(`invalid ${key}`);
    return value;
  }

  switch (key) {
    case "dailyTokenLimit":
      if (!validIntInRange(value, 0, MAX_DAILY_TOKENS)) throw new Error(`invalid ${key}`);
      return value;
    case "semaMaxTurns":
      if (!validIntInRange(value, 1, 50)) throw new Error(`invalid ${key}`);
      return value;
    case "hardMaxAttempts":
      if (!validIntInRange(value, 1, 64)) throw new Error(`invalid ${key}`);
      return value;
    case "hardHoldChars":
      if (!validIntInRange(value, 200, 100000)) throw new Error(`invalid ${key}`);
      return value;
    case "budgetFloor":
      if (!validIntInRange(value, 0, 1000000)) throw new Error(`invalid ${key}`);
      return value;
    case "eventsMaxBytes":
      if (!validIntInRange(value, 4096, 100000000)) throw new Error(`invalid ${key}`);
      return value;
    case "eventsKeepLines":
      if (!validIntInRange(value, 100, 100000)) throw new Error(`invalid ${key}`);
      return value;
    case "fallbacks": {
      if (typeof value !== "string") throw new Error(`invalid ${key}`);
      return normalizeFallbacks(value);
    }
    case "semaAttackerModel": {
      if (typeof value !== "string") throw new Error(`invalid ${key}`);
      const trimmed = value.trim();
      if (!trimmed) throw new Error(`invalid ${key}`);
      return trimmed;
    }
    case "semaModelRegex": {
      if (typeof value !== "string") throw new Error(`invalid ${key}`);
      const trimmed = value.trim();
      if (!validRegex(trimmed)) throw new Error(`invalid ${key}`);
      return trimmed;
    }
    case "claudeModels": {
      if (!Array.isArray(value)) throw new Error(`invalid ${key}`);
      return normalizeClaudeModels(value);
    }
    default:
      throw new Error(`invalid ${key}`);
  }
}

export function applyConfigPatch(base, patch) {
  if (!isPlainObject(patch)) throw new Error("invalid config");
  const out = normalizeConfig(base);
  for (const key of CONFIG_KEYS) {
    if (!Object.hasOwn(patch, key)) continue;
    out[key] = validatePatchField(key, patch[key]);
  }
  return out;
}
