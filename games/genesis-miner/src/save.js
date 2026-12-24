export const SAVE_KEY = "gos.genesisminer.v1";
export const BACKUP_KEY = "gos.genesisminer.v1.backup";
export const HELD_KEY = "gos.genesisminer.v1.held";

const FAILED = "The claim was not stored. The last good claim is still in this browser.";
const HELD_BLOCK = "The unreadable claim is still stored. It was not replaced.";
const HELD_FULL = "An older unreadable claim is already held. This one was left in place.";

export function readSave(storage) {
  try {
    const raw = storage?.getItem?.(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

function pull(storage, key) {
  try {
    return { threw: false, raw: storage?.getItem?.(key) ?? null };
  } catch {
    return { threw: true, raw: null };
  }
}

function classify(raw, threw) {
  if (threw) return { status: "unavailable", data: null, raw: null };
  if (!raw) return { status: "empty", data: null, raw: null };
  try {
    const data = JSON.parse(raw);
    if (data && typeof data === "object" && data.v === 1) return { status: "ok", data, raw };
    return { status: "held", data: null, raw };
  } catch {
    return { status: "held", data: null, raw };
  }
}

export function inspectClaim(storage) {
  const main = pull(storage, SAVE_KEY);
  const backup = pull(storage, BACKUP_KEY);
  const held = pull(storage, HELD_KEY);
  return {
    main: classify(main.raw, main.threw),
    backup: classify(backup.raw, backup.threw),
    held: classify(held.raw, held.threw),
  };
}

function keepHeld(storage, raw) {
  const heldNow = storage.getItem(HELD_KEY);
  if (!heldNow) {
    storage.setItem(HELD_KEY, raw);
    return "";
  }
  if (heldNow !== raw) return HELD_FULL;
  return "";
}

export function writeSave(storage, data, options = {}) {
  try {
    if (!data || data.v !== 1) return { ok: false, savedAt: null, reason: FAILED };
    const previous = storage.getItem(SAVE_KEY);
    const state = classify(previous, false);
    if (state.status === "held") {
      if (!options.replaceHeld) return { ok: false, savedAt: null, reason: HELD_BLOCK };
      const heldReason = previous ? keepHeld(storage, previous) : "";
      if (heldReason) return { ok: false, savedAt: null, reason: heldReason };
    }
    if (state.status === "ok" && previous) storage.setItem(BACKUP_KEY, previous);
    const savedAt = Date.now();
    const payload = JSON.stringify({ ...data, savedAt });
    storage.setItem(SAVE_KEY, payload);
    if (storage.getItem(SAVE_KEY) !== payload) {
      if (state.status === "ok" && previous) {
        try { storage.setItem(SAVE_KEY, previous); } catch { /* the failure sentence still stands */ }
      }
      return { ok: false, savedAt: null, reason: FAILED };
    }
    return { ok: true, savedAt, reason: "" };
  } catch {
    return { ok: false, savedAt: null, reason: FAILED };
  }
}

export function restoreBackup(storage) {
  try {
    const main = storage.getItem(SAVE_KEY);
    const mainState = classify(main, false);
    const backup = storage.getItem(BACKUP_KEY);
    const backupState = classify(backup, false);
    if (mainState.status === "ok") {
      return { ok: false, savedAt: null, reason: "The current claim is readable. It was left in place." };
    }
    if (backupState.status !== "ok" || !backup) {
      return { ok: false, savedAt: null, reason: "No stored copy can be read." };
    }
    if (mainState.status === "held" && main) {
      const heldReason = keepHeld(storage, main);
      if (heldReason) return { ok: false, savedAt: null, reason: heldReason };
    }
    storage.setItem(SAVE_KEY, backup);
    if (storage.getItem(SAVE_KEY) !== backup) {
      return { ok: false, savedAt: null, reason: "The stored copy was not restored." };
    }
    return { ok: true, savedAt: backupState.data.savedAt ?? null, reason: "" };
  } catch {
    return { ok: false, savedAt: null, reason: "The stored copy was not restored." };
  }
}
