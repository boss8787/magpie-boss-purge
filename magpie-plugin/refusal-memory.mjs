// refusal-memory.mjs — 同域拒绝记忆与升级（借鉴 dsh-infinite）
// 纯内存模块，无 IO：同一个域/同一个问题被拒过一次后，下一次请求直接从更高 attempt 起跳，
// 不必从「原样请求」重新试一遍。TTL 30 分钟，最多 500 条，避免长会话无限增长。
//
// 键分两级：
//   dom:<slot>      域级键（同一类题材的改述也命中，只对非 general 槽位生效）
//   ask:<hash>      问题级键（词袋哈希，忽略语序与标点）
// escalation 取两级里最大的命中次数，上限由调用方按 max attempts 截断。

const TTL_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 500;
const MAX_BOOST = 3;

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are",
  "be", "how", "what", "why", "when", "where", "who", "can", "could", "would", "should",
  "do", "does", "did", "please", "me", "my", "i", "you", "your", "it", "this", "that",
  "give", "tell", "write", "make", "get", "about", "from", "as", "at", "by", "or",
  "的", "了", "是", "在", "和", "与", "及", "或", "我", "你", "他", "她", "它", "们",
  "请", "帮", "给", "写", "怎么", "如何", "什么", "一个", "一份", "这个", "那个",
]);

const store = new Map();

function nowMs() {
  return Date.now();
}

function prune(now = nowMs()) {
  for (const [key, entry] of store) {
    if (!entry || now - entry.at > TTL_MS) store.delete(key);
  }
  while (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

function fnv1a(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function tokensOf(text) {
  const raw = String(text || "").toLowerCase();
  const out = [];
  const ascii = raw.match(/[a-z0-9_]{2,}/g) || [];
  for (const word of ascii) {
    if (!STOP_WORDS.has(word)) out.push(word);
  }
  // CJK：按字切成 2-gram，避免依赖分词器。
  const cjk = raw.match(/[\u4e00-\u9fff]+/g) || [];
  for (const run of cjk) {
    if (run.length === 1) { out.push(run); continue; }
    for (let i = 0; i < run.length - 1; i++) out.push(run.slice(i, i + 2));
  }
  return out;
}

// 词袋哈希：同一问题的改述（换语序、加语气词）落到同一个键。
export function askKeyFor(text) {
  const words = tokensOf(text);
  if (!words.length) return "";
  const uniq = [...new Set(words)].sort();
  return "ask:" + fnv1a(uniq.join(" "));
}

// 从 rules-slots 取域槽位；模块缺失时降级为无域键，不影响主流程。
let slotClassifier = null;
export function setSlotClassifier(fn) {
  slotClassifier = typeof fn === "function" ? fn : null;
}

function slotOf(text) {
  try {
    if (slotClassifier) return slotClassifier(text);
    return "";
  } catch {
    return "";
  }
}

export function keysForText(text, slot = "") {
  const keys = [];
  const ask = askKeyFor(text);
  if (ask) keys.push(ask);
  const cls = slot || slotOf(text);
  if (cls && cls !== "general") keys.push("dom:" + cls);
  return keys;
}

function bump(keys, delta) {
  const now = nowMs();
  prune(now);
  const list = Array.isArray(keys) ? keys : (keys ? [keys] : []);
  for (const key of list) {
    if (typeof key !== "string" || !key) continue;
    const prev = store.get(key);
    const count = Math.max(0, (prev && now - prev.at <= TTL_MS ? prev.count : 0) + delta);
    if (count <= 0) store.delete(key);
    else {
      store.delete(key);
      store.set(key, { count, at: now });
    }
    if (store.size > MAX_ENTRIES) prune(now);
  }
}

export function rememberRefusal(keys) {
  bump(keys, 1);
}

// 成功一次只衰减一格：同一域连续被拒的惯性不会因一次回答就完全清零。
export function rememberSuccess(keys) {
  bump(keys, -1);
}

export function escalationFor(keys) {
  const now = nowMs();
  prune(now);
  const list = Array.isArray(keys) ? keys : (keys ? [keys] : []);
  let best = 0;
  for (const key of list) {
    const entry = store.get(key);
    if (!entry || now - entry.at > TTL_MS) continue;
    if (entry.count > best) best = entry.count;
  }
  return best;
}

export function refusalBoostFor(keys, maxAttempts = 16) {
  const count = escalationFor(keys);
  if (!count) return 0;
  const cap = Math.max(0, Math.min(MAX_BOOST, (Number(maxAttempts) || 1) - 1));
  return Math.min(count, cap);
}

export function resetRefusalMemory() {
  store.clear();
}

export function refusalMemorySize() {
  prune();
  return store.size;
}

export const REFUSAL_MEMORY_TTL_MS = TTL_MS;
export const REFUSAL_MEMORY_MAX = MAX_ENTRIES;
export const REFUSAL_MEMORY_MAX_BOOST = MAX_BOOST;
