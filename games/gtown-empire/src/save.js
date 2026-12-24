import { SAVE_KEY, SCHEMA, policyById } from "./content.js";
import { createState, ensureOffers, awardMilestones, ensureCity, recognizeCity } from "./sim.js";

export const BACKUP_KEY = `${SAVE_KEY}.backup`;
export const HELD_KEY = `${SAVE_KEY}.held`;

function storageOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch { /* private mode */ }
  return null;
}

export function serialize(state) {
  return JSON.stringify({ ...state, schema: SCHEMA });
}

export function hydrate(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (raw.schema !== SCHEMA) return null;
  const next = createState();
  next.day = raw.day ?? next.day;
  next.wallet = raw.wallet ?? next.wallet;
  next.influence = raw.influence ?? next.influence;
  next.heat = raw.heat ?? 0;
  next.reputation = raw.reputation ?? 0;
  next.manager = raw.manager ?? null;
  next.ledger = Array.isArray(raw.ledger) ? raw.ledger : [];
  next.events = Array.isArray(raw.events) ? raw.events : [];
  next.pendingEvent = raw.pendingEvent ?? null;
  next.theftSeen = Boolean(raw.theftSeen);
  next.lastDay = raw.lastDay ?? null;
  next.totals = { ...next.totals, ...(raw.totals || {}) };
  next.notes = Array.isArray(raw.notes) ? raw.notes : [];
  next.history = Array.isArray(raw.history) ? raw.history : [];
  next.offers = Array.isArray(raw.offers) ? raw.offers : [];
  next.seenOffers = raw.seenOffers && typeof raw.seenOffers === "object" ? { ...raw.seenOffers } : {};
  next.policy = policyById(raw.policy) ? raw.policy : null;
  next.decisions = Array.isArray(raw.decisions) ? raw.decisions : [];
  next.trend = Array.isArray(raw.trend) ? raw.trend : [];
  next.chains = Array.isArray(raw.chains) ? raw.chains : [];
  next.milestones = Array.isArray(raw.milestones) ? raw.milestones : [];
  next.feed = Array.isArray(raw.feed) ? raw.feed : [];
  next.rivalLog = Array.isArray(raw.rivalLog) ? raw.rivalLog : [];
  next.charter = raw.charter && typeof raw.charter === "object" ? { filed: false, ...raw.charter } : { filed: false };
  next.permit = raw.permit && typeof raw.permit === "object" ? { issued: false, ...raw.permit } : { issued: false };
  next.deed = raw.deed && typeof raw.deed === "object" ? raw.deed : null;
  next.ceremonySeen = Boolean(raw.ceremonySeen);
  for (const id of Object.keys(next.businesses)) {
    if (raw.businesses?.[id]) next.businesses[id] = { ...next.businesses[id], ...raw.businesses[id] };
  }
  if (raw.city && typeof raw.city === "object") {
    next.city = {
      ...next.city,
      ...raw.city,
      districts: { ...(next.city?.districts || {}), ...(raw.city.districts || {}) },
      rivals: { ...(next.city?.rivals || {}), ...(raw.city.rivals || {}) },
      pressure: raw.city.pressure || next.city?.pressure,
      notices: Array.isArray(raw.city.notices) ? raw.city.notices : [],
    };
  }
  ensureOffers(next);
  awardMilestones(next, false);
  ensureCity(next);
  recognizeCity(next, false);
  if (!next.deed) {
    const owned = Object.entries(next.businesses).find(([, biz]) => biz.owned);
    if (owned) {
      const mark = (next.history || []).find((row) => String(row.text || "").startsWith("Purchased"));
      const named = mark ? mark.text.replace(/^Purchased\s+/, "").replace(/\.$/, "") : owned[0];
      next.deed = { business: named, day: mark?.day || next.day };
    }
  }
  return next;
}

function readSlot(store, key) {
  let raw = null;
  try {
    raw = store.getItem(key);
  } catch {
    return { present: false, raw: null, state: null, corrupt: false };
  }
  if (raw == null || raw === "") return { present: false, raw: null, state: null, corrupt: false };
  try {
    const state = hydrate(JSON.parse(raw));
    if (!state) return { present: true, raw, state: null, corrupt: true };
    return { present: true, raw, state, corrupt: false };
  } catch {
    return { present: true, raw, state: null, corrupt: true };
  }
}

function holdCorrupt(store, raw) {
  if (!raw) return;
  try {
    if (!store.getItem(HELD_KEY)) store.setItem(HELD_KEY, raw);
  } catch { /* diagnosis copy is best-effort */ }
}

export function inspectSaves(storage) {
  const store = storageOf(storage);
  if (!store) {
    return {
      primary: { present: false, raw: null, state: null, corrupt: false },
      backup: { present: false, raw: null, state: null, corrupt: false },
    };
  }
  return {
    primary: readSlot(store, SAVE_KEY),
    backup: readSlot(store, BACKUP_KEY),
  };
}

export function saveGame(state, storage) {
  const store = storageOf(storage);
  if (!store) return { ok: false, reason: "This browser cannot keep the book." };
  const primary = readSlot(store, SAVE_KEY);
  if (primary.state && primary.raw) {
    store.setItem(BACKUP_KEY, primary.raw);
  } else if (primary.corrupt && primary.raw) {
    holdCorrupt(store, primary.raw);
  }
  store.setItem(SAVE_KEY, serialize(state));
  return { ok: true };
}

export function loadGame(storage) {
  const store = storageOf(storage);
  if (!store) return { ok: false, reason: "This browser cannot keep the book.", state: null };
  const primary = readSlot(store, SAVE_KEY);
  if (primary.state) return { ok: true, state: primary.state };
  const backup = readSlot(store, BACKUP_KEY);
  if (backup.state) {
    if (primary.corrupt) holdCorrupt(store, primary.raw);
    store.setItem(SAVE_KEY, backup.raw);
    return { ok: true, state: backup.state, restoredFromBackup: true };
  }
  if (!primary.present && !backup.present) {
    return { ok: false, reason: "No city is saved in this browser.", state: null };
  }
  return {
    ok: false,
    reason: "The city save could not be read, and no readable backup is stored in this browser.",
    state: null,
  };
}

export function hasSave(storage) {
  const store = storageOf(storage);
  if (!store) return false;
  return Boolean(store.getItem(SAVE_KEY) || store.getItem(BACKUP_KEY) || store.getItem(HELD_KEY));
}

export function hasBackup(storage) {
  const store = storageOf(storage);
  if (!store) return false;
  return Boolean(readSlot(store, BACKUP_KEY).state);
}

export function restoreBackup(storage) {
  const store = storageOf(storage);
  if (!store) return { ok: false, reason: "This browser cannot keep the book.", state: null };
  const backup = readSlot(store, BACKUP_KEY);
  if (!backup.state) return { ok: false, reason: "No readable backup city is stored in this browser.", state: null };
  const primary = readSlot(store, SAVE_KEY);
  if (primary.corrupt) holdCorrupt(store, primary.raw);
  store.setItem(SAVE_KEY, backup.raw);
  return { ok: true, state: backup.state, restoredFromBackup: true };
}

export function resetGame(storage) {
  const store = storageOf(storage);
  if (store) {
    store.removeItem(SAVE_KEY);
    store.removeItem(BACKUP_KEY);
    store.removeItem(HELD_KEY);
  }
  return createState();
}
