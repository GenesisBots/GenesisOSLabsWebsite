/** Named events only. Nothing in this cabinet grants a reward. */

export const EVENTS = {
  SHAFT_STARTED: "MINER_SHAFT_STARTED",
  ORE_BROKEN: "MINER_ORE_BROKEN",
  DEPTH_MARK: "MINER_DEPTH_MARK",
  RUN_RETURNED: "MINER_RUN_RETURNED",
};

const log = [];

export function resetEvents() {
  log.length = 0;
}

export function events() {
  return log.slice();
}

export function emit(type, payload = {}) {
  const event = { type, ts: Date.now(), payload: { ...payload } };
  log.push(event);
  if (typeof window === "undefined") return event;
  if (typeof window.__GOS_DEMONET === "function") {
    try { window.__GOS_DEMONET(event); } catch { /* host errors stay out of the run */ }
  }
  if (window.parent && window.parent !== window) {
    try { window.parent.postMessage({ channel: "gos-demonet", ...event }, "*"); } catch { /* */ }
  }
  return event;
}
