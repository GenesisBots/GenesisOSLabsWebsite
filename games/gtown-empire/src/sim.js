import {
  BUSINESS_ORDER, BUSINESSES, DISTRICT_AGENDAS, FACTIONS, MANAGER, PRESSURES, RIVAL_AMBITIONS, SCHEMA,
  START_CASH, START_DAY, START_INFLUENCE, businessRevenue, cityTax, influenceTier, placeName, policyById,
} from "./content.js";

export function createState() {
  const businesses = {};
  for (const id of BUSINESS_ORDER) {
    businesses[id] = { owned: false, level: 0, status: "For sale" };
  }
  const state = {
    schema: SCHEMA,
    day: START_DAY,
    wallet: START_CASH,
    influence: START_INFLUENCE,
    heat: 0,
    reputation: 0,
    businesses,
    manager: null,
    ledger: [],
    events: [],
    pendingEvent: null,
    theftSeen: false,
    lastDay: null,
    totals: { revenue: 0, expenses: 0, profit: 0 },
    notes: [],
    history: [],
    offers: [],
    seenOffers: {},
    policy: null,
    decisions: [],
    trend: [],
    chains: [],
    milestones: [],
    feed: [],
    rivalLog: [],
    charter: { filed: false },
    permit: { issued: false },
    deed: null,
    ceremonySeen: false,
    city: null,
  };
  ensureOffers(state);
  ensureCity(state);
  return state;
}

const RIVAL_ORDER = ["dock", "union", "heights"];
const PRESSURE_TONE = ["", "Gentle", "Present", "Loud"];

export function ensureCity(state) {
  if (!state.city || typeof state.city !== "object") state.city = {};
  if (!state.city.districts || typeof state.city.districts !== "object") state.city.districts = {};
  if (!state.city.pressure?.id) state.city.pressure = { id: PRESSURES[0].id, name: PRESSURES[0].name, level: 1 };
  for (const id of Object.keys(DISTRICT_AGENDAS)) {
    const prior = state.city.districts[id] || {};
    state.city.districts[id] = {
      mood: prior.mood || moodFor(state, id),
      activity: activityFor(state, id),
    };
  }
  if (!state.city.rivals || typeof state.city.rivals !== "object") state.city.rivals = {};
  for (const faction of FACTIONS) {
    const prior = state.city.rivals[faction.id] || {};
    state.city.rivals[faction.id] = {
      progress: Number.isFinite(prior.progress) ? prior.progress : faction.influence,
      base: faction.influence,
      activity: prior.activity || faction.activity,
    };
  }
  if (!state.city.paper) state.city.paper = "Southport Shipping Activity Rising";
  if (!Array.isArray(state.city.notices)) state.city.notices = [];
  return state.city;
}

function addNotice(state, id, title, text, write) {
  ensureCity(state);
  if (state.city.notices.some((notice) => notice.id === id)) return false;
  state.city.notices.unshift({ id, day: state.day, title, text });
  state.city.notices = state.city.notices.slice(0, 6);
  if (write) pushHistory(state, text, "city");
  return true;
}

export function recognizeCity(state, write) {
  ensureCity(state);
  if (ownedCount(state) >= 1) addNotice(state, "city-notices", "City notice", "The city notices a new name on the Market.", write);
  if (state.influence >= 34) addNotice(state, "rivals-notice", "Rival notice", "Rivals notice the growth on the Market.", write);
  if (state.reputation >= 8) addNotice(state, "market-name", "Recognition letter", "Market District reputation is rising.", write);
  if (state.charter?.filed) addNotice(state, "charter-seen", "Recognition letter", "The hall filed the charter. The other districts have heard.", write);
  const labels = {
    oldharbor: "Old Harbor",
    westheights: "West Heights",
    southport: "Southport",
    industrial: "Industrial Zone",
    downtown: "Downtown",
    market: "Market District",
  };
  for (const id of Object.keys(DISTRICT_AGENDAS)) {
    const board = state.city.districts[id];
    const mood = moodFor(state, id);
    board.activity = activityFor(state, id);
    if (board.mood !== mood) {
      board.mood = mood;
      if (write) pushHistory(state, `${labels[id]} is ${mood.toLowerCase()}.`, "city");
    }
  }
  rememberClip(state);
}

function rememberClip(state) {
  const memory = [
    { id: "charter-seen", rank: 2 },
    { id: "city-notices", rank: 1 },
  ];
  let best = null;
  let rank = 0;
  for (const spec of memory) {
    const notice = (state.city.notices || []).find((item) => item.id === spec.id);
    if (notice && spec.rank >= rank) {
      best = notice;
      rank = spec.rank;
    }
  }
  const kept = state.city.pinned;
  const keptRank = memory.find((spec) => spec.id === kept?.id)?.rank || 0;
  if (best && rank >= keptRank) {
    state.city.pinned = { id: best.id, day: best.day, title: best.title, text: best.text };
  }
}

function moodFor(state, id) {
  const threat = (state.offers || []).some((offer) => offer.district === id && offer.kind === "threat");
  if (threat) return "Tense";
  if (id === "market") {
    if (state.charter?.filed || state.influence >= 67) return "Prospering";
    if (state.influence >= 34) return "Optimistic";
    return "Stable";
  }
  const pressure = state.city.pressure?.id;
  if (id === "oldharbor" && (pressure === "dock-expansion" || pressure === "labor-movement")) return "Tense";
  if (id === "downtown" && pressure === "political-shift") return "Optimistic";
  if (id === "westheights" && pressure === "property-demand") return "Prospering";
  if (id === "industrial" && pressure === "economic-growth") return "Tense";
  if (id === "southport") return "Optimistic";
  return DISTRICT_AGENDAS[id].mood;
}

function activityFor(state, id) {
  const agenda = DISTRICT_AGENDAS[id];
  if (id === "market") {
    if (state.charter?.filed) return "The charter is on the desk. The block is keeping the name.";
    if (ownedCount(state) > 0) return "The street is watching the empty frame.";
    return "The block is waiting for a name.";
  }
  const focus = PRESSURES.find((item) => item.id === state.city.pressure?.id);
  if (focus?.focus === id) return `${agenda.activity} ${focus.name} is on this block.`;
  return agenda.activity;
}

export function pressureTone(state) {
  ensureCity(state);
  return PRESSURE_TONE[state.city.pressure.level] || "Gentle";
}

export function tickCity(state) {
  ensureCity(state);
  const wallet = state.wallet;
  const influence = state.influence;
  const reputation = state.reputation;
  if (state.day % 4 === 0) {
    const id = RIVAL_ORDER[(Math.floor(state.day / 4) - 1) % RIVAL_ORDER.length];
    const rival = state.city.rivals[id];
    const faction = FACTIONS.find((item) => item.id === id);
    const ambition = RIVAL_AMBITIONS[id];
    if (rival && rival.progress < rival.base + 12) {
      rival.progress += 1;
      rival.activity = `Moved to ${rival.progress}%. Still watching from their own ground.`;
      state.city.paper = ambition.headline;
      pushHistory(state, `${faction.name} influence ${rival.progress}%.`, "city");
      pushFeed(state, ambition.headline);
      pushRival(state, faction.name, `Influence ${rival.progress}%.`);
    }
  }
  const index = Math.floor((state.day - 1) / 5) % PRESSURES.length;
  const next = PRESSURES[index];
  if (state.city.pressure.id !== next.id) {
    state.city.pressure = { id: next.id, name: next.name, level: 1 + (Math.floor(state.day / 10) % 3) };
    state.city.paper = next.headline;
    pushHistory(state, `${next.name}. ${next.line}`, "city");
    pushFeed(state, next.headline);
  }
  recognizeCity(state, true);
  state.wallet = wallet;
  state.influence = influence;
  state.reputation = reputation;
  return state.city;
}

function pushHistory(state, text, kind = "") {
  if (!Array.isArray(state.history)) state.history = [];
  state.history.unshift({ day: state.day, text, kind });
  const pinned = state.history.filter((row) => row.kind === "charter");
  const rest = state.history.filter((row) => row.kind !== "charter").slice(0, 24);
  state.history = [...pinned, ...rest];
}

function pushDecision(state, text) {
  pushHistory(state, text);
  if (!Array.isArray(state.decisions)) state.decisions = [];
  state.decisions.unshift({ day: state.day, text });
  state.decisions = state.decisions.slice(0, 24);
}

function pushFeed(state, text) {
  if (!Array.isArray(state.feed)) state.feed = [];
  state.feed.unshift({ day: state.day, text });
  state.feed = state.feed.slice(0, 16);
}

function pushRival(state, name, text) {
  if (!Array.isArray(state.rivalLog)) state.rivalLog = [];
  state.rivalLog.unshift({ day: state.day, name, text });
  state.rivalLog = state.rivalLog.slice(0, 12);
}

export const MILESTONES = [
  { id: "first-business", name: "First Business", test: (state) => ownedCount(state) >= 1 },
  { id: "first-manager", name: "First Manager", test: (state) => Boolean(state.manager) },
  { id: "ten-days", name: "10 Days Survived", test: (state) => state.day >= 11 },
  { id: "established", name: "Established Presence", test: (state) => state.influence >= 34 },
  { id: "respected", name: "Respected Status", test: (state) => state.reputation >= 8 },
  { id: "fifty", name: "50,000 GC", test: (state) => state.wallet >= 50000 },
  { id: "operator", name: "District Operator", test: (state) => state.influence >= 67 },
];

export function awardMilestones(state, write) {
  if (!Array.isArray(state.milestones)) state.milestones = [];
  for (const milestone of MILESTONES) {
    if (state.milestones.includes(milestone.id)) continue;
    if (!milestone.test(state)) continue;
    state.milestones.push(milestone.id);
    if (write) {
      pushHistory(state, `Milestone: ${milestone.name}.`);
      pushFeed(state, `${milestone.name}.`);
    }
  }
  return state.milestones;
}

export const CHARTER_INFLUENCE = 90;
export const CHARTER_STANDING = 50;

export function charterPace(state) {
  if (ownedCount(state) <= 0) return { influenceGain: 0, reputationGain: 0 };
  let influenceGain = 1;
  let reputationGain = 1;
  if (state.policy === "growth") influenceGain += 1;
  if (state.policy === "community") reputationGain += 1;
  if (state.policy === "security") influenceGain = 0;
  if (state.policy === "business") reputationGain = 0;
  return { influenceGain, reputationGain };
}

export function charterStatus(state) {
  const lots = ownedCount(state);
  const reqs = [
    { id: "lots", label: "Own all Market lots", current: lots, required: 3, done: lots >= 3 },
    { id: "influence", label: "Reach 90 influence", current: state.influence, required: CHARTER_INFLUENCE, done: state.influence >= CHARTER_INFLUENCE },
    { id: "standing", label: "Reach Influential standing", current: state.reputation, required: CHARTER_STANDING, done: state.reputation >= CHARTER_STANDING },
  ];
  const percent = Math.round(reqs.reduce((sum, req) => sum + Math.min(100, (req.current / req.required) * 100), 0) / reqs.length);
  const pace = charterPace(state);
  const days = (gap, gain) => (gap <= 0 ? 0 : gain > 0 ? Math.ceil(gap / gain) : null);
  const infDays = days(CHARTER_INFLUENCE - state.influence, pace.influenceGain);
  const repDays = days(CHARTER_STANDING - state.reputation, pace.reputationGain);
  const numbered = [infDays, repDays].filter((value) => value != null);
  const wait = numbered.length ? Math.max(...numbered) : null;
  let paceText = "Buy a Market lot. The charter does not get closer until the block is yours.";
  if (state.charter?.filed) paceText = "Filed.";
  else if (reqs.every((req) => req.done)) paceText = "Ready to file.";
  else if (lots === 0) paceText = "Buy a Market lot. The charter does not get closer until the block is yours.";
  else if (lots < 3 && wait == null) paceText = "Own the remaining lots. This direction is not moving the short meter.";
  else if (lots < 3 && wait === 0) paceText = "Own the remaining lots. The meters are already there.";
  else if (lots < 3) paceText = `Own the remaining lots. Approximately ${wait} day${wait === 1 ? "" : "s"} remaining on the meters.`;
  else if (wait == null) paceText = "This direction holds the meter that is still short.";
  else paceText = `Approximately ${wait} day${wait === 1 ? "" : "s"} remaining.`;
  return {
    reqs,
    percent,
    paceText,
    ready: reqs.every((req) => req.done) && !state.charter?.filed,
    filed: Boolean(state.charter?.filed),
  };
}

export function fileCharter(state) {
  const status = charterStatus(state);
  if (state.charter?.filed) return { ok: false, reason: "The charter is already on the desk." };
  if (!status.ready) return { ok: false, reason: "The hall will not file it yet." };
  state.charter = {
    filed: true,
    day: state.day,
    holder: "Market Holder",
    influence: state.influence,
    reputation: state.reputation,
  };
  state.permit = { id: "downtown-qualification", issued: true, day: state.day };
  state.ceremonySeen = false;
  state.reputation = Math.min(100, state.reputation + 8);
  if (!state.seenOffers) state.seenOffers = {};
  state.seenOffers["expansion-permit"] = true;
  state.offers = (state.offers || []).filter((offer) => offer.id !== "expansion-permit");
  pushHistory(state, "Market District Charter filed.", "charter");
  pushHistory(state, "Downtown Qualification Permit issued.", "charter");
  pushFeed(state, "Market District Charter filed.");
  pushEvent(state, "The hall filed the Market District Charter. Downtown stays locked.");
  recognizeCity(state, true);
  return { ok: true };
}

function followStory(state, id, choice) {
  const link = STORY_LINKS[id];
  if (!link?.[choice]) return;
  const [next, inDays] = link[choice];
  if (!next || state.seenOffers?.[next]) return;
  if (!state.seenOffers) state.seenOffers = {};
  if (!Array.isArray(state.chains)) state.chains = [];
  state.seenOffers[next] = true;
  state.chains.push({ id: next, due: state.day + inDays });
  const spec = STORY_SPECS.find((item) => item.id === next);
  pushFeed(state, `${spec ? spec.offer.title : next} follows in ${inDays} day${inDays === 1 ? "" : "s"}.`);
}

function releaseChains(state) {
  if (!Array.isArray(state.chains)) state.chains = [];
  const waiting = [];
  for (const item of state.chains) {
    if (item.due > state.day) {
      waiting.push(item);
      continue;
    }
    const spec = STORY_SPECS.find((entry) => entry.id === item.id);
    if (spec && !(state.offers || []).some((offer) => offer.id === spec.id)) {
      state.offers.push({ id: spec.id, born: state.day, ...spec.offer });
      pushHistory(state, `${spec.offer.title} reached the desk.`);
      pushFeed(state, `${spec.offer.title} followed the last choice.`);
      if (spec.offer.rival) pushRival(state, spec.offer.rival, spec.offer.title);
    }
  }
  state.chains = waiting;
}

const OFFER_SPECS = [
  {
    id: "competitor-watch",
    when: () => true,
    offer: {
      kind: "threat",
      title: "Competitor activity",
      district: "oldharbor",
      description: "The Dock Syndicate is watching the Market from the harbor. No fight. A presence.",
      reward: "Answer them: influence +1 and reputation +3.",
      daysLeft: 6,
      amount: 0,
    },
  },
  {
    id: "business-discount",
    when: (state) => BUSINESS_ORDER.some((id) => !state.businesses[id].owned),
    offer: {
      kind: "opportunity",
      title: "Business discount",
      district: "market",
      description: "A stall on the Market will take less this week.",
      reward: "Accept: +300 GC and reputation +2.",
      daysLeft: 5,
      amount: 300,
    },
  },
  {
    id: "market-boom",
    when: (state) => ownedCount(state) > 0 && state.day >= 3,
    offer: {
      kind: "opportunity",
      title: "Market boom",
      district: "market",
      description: "The awnings are busy. The week pays if you take it.",
      reward: "Accept: +200 GC and reputation +4.",
      daysLeft: 4,
      amount: 200,
    },
  },
  {
    id: "property-auction",
    when: (state) => ownedCount(state) > 0 && state.day >= 5,
    offer: {
      kind: "opportunity",
      title: "Property auction",
      district: "market",
      description: "A small lot beside the wash is on the block. It does not open a new district.",
      reward: "Bid 800 GC: influence +2 and reputation +3.",
      daysLeft: 4,
      amount: -800,
    },
  },
  {
    id: "labor",
    when: (state) => state.influence >= 34,
    offer: {
      kind: "threat",
      title: "Labor problems",
      district: "market",
      description: "The bay crew wants the week settled before the next rush.",
      reward: "Settle: −150 GC and reputation +4.",
      daysLeft: 5,
      amount: -150,
    },
  },
  {
    id: "inspection",
    when: (state) => ownedCount(state) > 0 && state.day >= 8,
    offer: {
      kind: "threat",
      title: "Inspection",
      district: "downtown",
      description: "Downtown sends a clerk. The books are the whole visit.",
      reward: "Open the books: −80 GC and reputation +2.",
      daysLeft: 4,
      amount: -80,
    },
  },
  {
    id: "supply",
    when: (state) => ownedCount(state) > 0 && state.day >= 12,
    offer: {
      kind: "threat",
      title: "Supply disruption",
      district: "industrial",
      description: "The yard is short a part. The wash can wait, or you can pay.",
      reward: "Pay the yard: −100 GC.",
      daysLeft: 4,
      amount: -100,
    },
  },
  {
    id: "expansion-permit",
    when: () => false,
    offer: {
      kind: "opportunity",
      title: "Expansion permit",
      district: "downtown",
      description: "District Control lets you file. Downtown stays locked. The permit is the claim.",
      reward: "File: reputation +8. No new district.",
      daysLeft: 7,
      amount: 0,
    },
  },
  {
    id: "land-sale",
    when: (state) => ownedCount(state) > 0 && state.day >= 6,
    offer: {
      kind: "opportunity",
      title: "Land sale",
      district: "market",
      description: "A strip beside the wash is for sale. It does not open another district.",
      reward: "Accept: pay 600 GC, influence +3. Ignore: standing −1. Delay: three more days.",
      daysLeft: 5,
      amount: -600,
    },
  },
  {
    id: "warehouse-expansion",
    when: (state) => state.businesses.warehouse?.owned,
    offer: {
      kind: "opportunity",
      title: "Warehouse expansion",
      district: "market",
      description: "The dock can take one more bay. Still the Market. Still no new district.",
      reward: "Accept: pay 500 GC, influence +2. Ignore: standing −1. Delay: three more days.",
      daysLeft: 5,
      amount: -500,
    },
  },
  {
    id: "trend",
    when: (state) => ownedCount(state) > 0 && state.day >= 4,
    offer: {
      kind: "opportunity",
      title: "Popular business trend",
      district: "market",
      description: "The street wants the wash busy. Take the week or let it pass.",
      reward: "Accept: influence +1 and standing +3. Ignore: standing −1. Delay: three more days.",
      daysLeft: 4,
      amount: 0,
    },
  },
  {
    id: "merchant-event",
    when: (state) => ownedCount(state) > 0 && state.day >= 7,
    offer: {
      kind: "opportunity",
      title: "Merchant event",
      district: "market",
      description: "A day of stalls on the awnings. You host it or you don't.",
      reward: "Accept: +250 GC and standing +2. Ignore: standing −1. Delay: three more days.",
      daysLeft: 4,
      amount: 250,
    },
  },
  {
    id: "partnership",
    when: (state) => ownedCount(state) > 0 && state.day >= 9,
    offer: {
      kind: "opportunity",
      title: "Business partnership",
      district: "market",
      description: "A merchant wants a share of the week. You keep the lot.",
      reward: "Accept: +180 GC and standing +5, influence −1. Ignore: standing −1. Delay: three more days.",
      daysLeft: 4,
      amount: 180,
    },
  },
  {
    id: "competitor-expansion",
    when: (state) => state.influence >= 30,
    offer: {
      kind: "threat",
      title: "Competitor expansion",
      district: "oldharbor",
      description: "The Dock Syndicate is talking about a stall closer to the Market. They have not bought it.",
      reward: "Answer: influence +1, standing +2. Ignore: influence −2. Delay: three more days.",
      daysLeft: 5,
      amount: 0,
    },
  },
  {
    id: "crew-dispute",
    when: (state) => Boolean(state.manager),
    offer: {
      kind: "threat",
      title: "Crew dispute",
      district: "market",
      description: "The manager and the bay crew want different weeks.",
      reward: "Pay them: −120 GC and standing +2. Ignore: standing −2. Delay: three more days.",
      daysLeft: 4,
      amount: -120,
    },
  },
  {
    id: "downturn",
    when: (state) => ownedCount(state) > 0 && state.day >= 11,
    offer: {
      kind: "threat",
      title: "Economic downturn",
      district: "market",
      description: "The week is thin. You can take a smaller day or wait it out.",
      reward: "Take the thin week: −100 GC. Ignore: influence −1. Delay: three more days.",
      daysLeft: 4,
      amount: -100,
    },
  },
];

const STORY_SPECS = [
  story("merchant-festival", "opportunity", "market", "Merchant festival", "The awnings fill for a day. Host it or let it pass.", "Accept: +220 GC and standing +2.", 5, 220, (state) => ownedCount(state) > 0 && state.day >= 5),
  story("business-fire", "threat", "market", "Business fire", "Smoke at the wash bay. It is not a scene. It is a bill.", "Contain it: −350 GC. Ignore: the next week is worse.", 5, -350, (state) => ownedCount(state) > 0 && state.day >= 10),
  story("dock-strike", "threat", "oldharbor", "Dock strike", "The channel stops. Ships wait. The Market will feel it.", "Settle: −200 GC. The delay still comes. Ignore: it comes sooner.", 6, -200, (state) => ownedCount(state) > 0 && state.day >= 8, "Dock Syndicate"),
  story("crime-wave", "threat", "oldharbor", "Crime wave", "The Dock Syndicate is louder. No fight. A week of missing crates.", "Pay for watchers: −160 GC and standing +1.", 5, -160, (state) => ownedCount(state) > 0 && state.day >= 14, "Dock Syndicate"),
  story("festival-weekend", "opportunity", "southport", "Festival weekend", "Southport is bright. Visitors spend, then leave. No casino.", "Host a stall: +180 GC.", 4, 180, (state) => ownedCount(state) > 0 && state.day >= 6),
  story("neighborhood-improvement", "opportunity", "westheights", "Neighborhood improvement", "The hill wants a cleaner street. Money is quiet.", "Contribute: −90 GC and standing +4.", 5, -90, (state) => ownedCount(state) > 0 && state.day >= 9, "West Heights Group"),
  story("union-activity", "threat", "oldharbor", "Union activity", "The Old Harbor Union posts a notice. The crews are talking.", "Hear them: standing +2. Ignore: they remember.", 5, 0, (state) => state.day >= 7, "Old Harbor Union"),
  story("tourism-surge", "opportunity", "southport", "Tourism surge", "More visitors than the cafes can seat.", "Take the week: +200 GC.", 4, 200, (state) => ownedCount(state) > 0 && state.day >= 12),
  story("shipping-delay", "threat", "oldharbor", "Shipping delay", "The strike is over or it is not. The ships are still late.", "Pay the wait: −150 GC. The shortage follows.", 4, -150, () => false, "Dock Syndicate"),
  story("goods-shortage", "threat", "industrial", "Goods shortage", "The yard is short. The wash feels it next.", "Buy the part: −100 GC. Prices jump after.", 4, -100, () => false),
  story("price-spike", "opportunity", "market", "Price spike", "What is scarce costs more. The week can pay.", "Sell into it: +400 GC.", 4, 400, () => false),
  story("business-slowdown", "threat", "market", "Business slowdown", "The bay is quiet after the labor trouble.", "Keep the lights on: −120 GC.", 4, -120, () => false),
  story("competitor-advantage", "threat", "oldharbor", "Competitor advantage", "The Dock Syndicate used the quiet week. They did not buy your lot.", "Answer: influence −1 is already the cost of waiting. A meeting costs standing +2.", 4, 0, () => false, "Dock Syndicate"),
  story("lot-income", "opportunity", "market", "Won lot paying", "The strip from the auction is earning. It is still the Market.", "Take the week: +120 GC.", 4, 120, () => false),
];

const STORY_LINKS = {
  "dock-strike": { accept: ["shipping-delay", 3], ignore: ["shipping-delay", 1] },
  "shipping-delay": { accept: ["goods-shortage", 2], ignore: ["goods-shortage", 1] },
  "goods-shortage": { accept: ["price-spike", 2], ignore: ["price-spike", 1] },
  labor: { ignore: ["business-slowdown", 2] },
  "business-slowdown": { ignore: ["competitor-advantage", 2] },
  "property-auction": { accept: ["lot-income", 3] },
};

function story(id, kind, district, title, description, reward, daysLeft, amount, when, rival = "") {
  return { id, when, offer: { kind, district, title, description, reward, daysLeft, amount, rival } };
}

function pushEvent(state, text) {
  state.events.unshift({ day: state.day, text });
  state.events = state.events.slice(0, 8);
}

function pushNote(state, text, kind) {
  if (!Array.isArray(state.notes)) state.notes = [];
  state.notes.unshift({ day: state.day, text, kind });
  state.notes = state.notes.slice(0, 12);
}

export function ownedCount(state) {
  return BUSINESS_ORDER.filter((id) => state.businesses[id].owned).length;
}

export function canAfford(state, amount) {
  return state.wallet >= amount;
}

function gc(amount) {
  return `${Math.abs(amount).toLocaleString("en-US")} GC`;
}

function shortOf(state, cost, name) {
  const gap = Math.max(0, cost - state.wallet);
  return `Not enough GC. ${name} costs ${gc(cost)}. Current wallet is ${gc(state.wallet)}. Shortfall is ${gc(gap)}.`;
}

export function buyBusiness(state, id) {
  const def = BUSINESSES[id];
  const biz = state.businesses[id];
  if (!def || !biz) return { ok: false, reason: "Unknown business." };
  if (biz.owned) return { ok: false, reason: "You already own that." };
  if (!canAfford(state, def.cost)) return { ok: false, reason: shortOf(state, def.cost, placeName(id)) };
  state.wallet -= def.cost;
  biz.owned = true;
  biz.level = 1;
  biz.status = "Operating";
  pushEvent(state, `Bought the ${def.name} for ${def.cost} GC.`);
  pushNote(state, `You own the ${def.name}.`, "own");
  pushHistory(state, `Purchased ${def.name}.`);
  if (!state.deed) state.deed = { business: def.name, day: state.day };
  state.reputation = Math.min(100, state.reputation + 2);
  awardMilestones(state, true);
  recognizeCity(state, true);
  return { ok: true };
}

export function upgradeBusiness(state, id) {
  const def = BUSINESSES[id];
  const biz = state.businesses[id];
  if (!biz?.owned) return { ok: false, reason: "Buy it first." };
  if (biz.level >= 2) return { ok: false, reason: "Further upgrades wait for a later volume." };
  const price = upgradeCost(state, id);
  if (!canAfford(state, price)) return { ok: false, reason: shortOf(state, price, `${placeName(id)} upgrade`) };
  state.wallet -= price;
  biz.level = 2;
  pushEvent(state, `${def.name} is now level 2.`);
  pushNote(state, `${def.name} leveled up.`, "progress");
  return { ok: true };
}

export function hireManager(state) {
  if (state.manager) return { ok: false, reason: "A manager is already on payroll." };
  if (!canAfford(state, MANAGER.hireCost)) return { ok: false, reason: shortOf(state, MANAGER.hireCost, "A manager") };
  state.wallet -= MANAGER.hireCost;
  state.manager = { level: 1, assigned: null, days: 0 };
  pushEvent(state, "Hired a manager.");
  pushHistory(state, "Manager hired.");
  awardMilestones(state, true);
  return { ok: true };
}

export function assignManager(state, id) {
  if (!state.manager) return { ok: false, reason: "Hire a manager first." };
  if (id && !state.businesses[id]?.owned) return { ok: false, reason: "Assign them to a business you own." };
  state.manager.assigned = id || null;
  return { ok: true };
}

export function trainManager(state) {
  if (!state.manager) return { ok: false, reason: "Hire a manager first." };
  if (state.manager.level >= 3) return { ok: false, reason: "The manager is fully trained." };
  const cost = MANAGER.trainCost[state.manager.level];
  if (!canAfford(state, cost)) return { ok: false, reason: shortOf(state, cost, "Manager training") };
  state.wallet -= cost;
  state.manager.level += 1;
  pushEvent(state, `Manager reached level ${state.manager.level}.`);
  pushNote(state, "Manager leveled up.", "crew");
  return { ok: true };
}

export function managerBonus(state) {
  if (!state.manager?.assigned) return 0;
  if (!state.businesses[state.manager.assigned]?.owned) return 0;
  return MANAGER.bonusByLevel[state.manager.level] || 0;
}

function shouldOfferTheft(state) {
  return state.businesses.warehouse.owned && !state.theftSeen && !state.pendingEvent;
}

export function theftAmount(state, amount) {
  return state.policy === "security" ? Math.round(amount * 0.5) : amount;
}

export function upgradeCost(state, id) {
  const def = BUSINESSES[id];
  if (!def) return 0;
  return state.policy === "business" ? Math.round(def.upgradeCost * 0.75) : def.upgradeCost;
}

export function setPolicy(state, id) {
  const policy = policyById(id);
  if (!policy) return { ok: false, reason: "Unknown direction." };
  if (state.policy === id) return { ok: false, reason: "That direction is already set." };
  state.policy = id;
  pushDecision(state, `${policy.name} activated.`);
  pushNote(state, `${policy.name} is the Market's direction.`, "progress");
  return { ok: true };
}

function eventLines(choice, state) {
  if (choice === "auto") {
    state.heat += 4;
    return [{ label: "Warehouse theft — auto resolve", amount: theftAmount(state, -400), kind: "expense" }];
  }
  if (choice === "manager") {
    state.heat += 2;
    return [{ label: "Warehouse theft — manager held the dock", amount: theftAmount(state, -100), kind: "expense" }];
  }
  if (choice === "personal") {
    state.heat += 1;
    state.reputation += 1;
    state.influence = Math.min(100, state.influence + 1);
    return [{ label: "Warehouse theft — you handled it (text only)", amount: 0, kind: "note" }];
  }
  return [];
}

export function applyDay(state, eventChoice) {
  const lines = [];
  let revenue = 0;
  let expenses = 0;
  let baseGross = 0;
  for (const id of BUSINESS_ORDER) {
    const biz = state.businesses[id];
    if (!biz.owned) continue;
    const def = BUSINESSES[id];
    const gross = businessRevenue(def, biz.level);
    const tax = cityTax(gross);
    baseGross += gross;
    revenue += gross;
    expenses += def.expenses + tax;
    lines.push({ label: `${def.name} revenue`, amount: gross, kind: "revenue" });
    lines.push({ label: `${def.name} operating expenses`, amount: -def.expenses, kind: "expense" });
    lines.push({ label: `${def.name} city tax`, amount: -tax, kind: "tax" });
  }
  const bonus = managerBonus(state);
  if (bonus > 0) {
    revenue += bonus;
    const name = BUSINESSES[state.manager.assigned].name;
    lines.push({ label: `Manager bonus (${name})`, amount: bonus, kind: "revenue" });
  }
  if (state.manager) {
    expenses += MANAGER.wage;
    lines.push({ label: "Manager wage", amount: -MANAGER.wage, kind: "expense" });
    state.manager.days += 1;
  }
  const tier = influenceTier(state.influence);
  const territory = Math.round(baseGross * tier.revenueRate);
  if (territory > 0) {
    revenue += territory;
    lines.push({ label: `${tier.name} revenue`, amount: territory, kind: "revenue" });
  }
  const operating = lines
    .filter((line) => line.kind === "expense" && line.label.endsWith("operating expenses"))
    .reduce((sum, line) => sum + Math.abs(line.amount), 0);
  const cut = Math.round(operating * tier.expenseCut);
  if (cut > 0) {
    expenses -= cut;
    lines.push({ label: `${tier.name} expense cut`, amount: cut, kind: "revenue" });
  }
  const policy = policyById(state.policy);
  if (policy && baseGross > 0 && policy.revenueRate) {
    const delta = Math.round(baseGross * policy.revenueRate);
    if (delta !== 0) {
      revenue += delta;
      lines.push({ label: policy.name, amount: delta, kind: delta > 0 ? "revenue" : "expense" });
    }
  }
  if (policy && ownedCount(state) > 0 && policy.expense > 0) {
    expenses += policy.expense;
    lines.push({ label: `${policy.name} cost`, amount: -policy.expense, kind: "expense" });
  }
  if (eventChoice) lines.push(...eventLines(eventChoice, state));
  expenses += lines
    .filter((line) => line.amount < 0 && line.label.startsWith("Warehouse theft"))
    .reduce((sum, line) => sum + Math.abs(line.amount), 0);

  const net = lines.reduce((sum, line) => sum + line.amount, 0);
  state.wallet += net;
  state.totals.revenue += revenue;
  state.totals.expenses += expenses;
  state.totals.profit += net;
  const tierBefore = influenceTier(state.influence).name;
  if (ownedCount(state) > 0) {
    let influenceGain = 1;
    let reputationGain = 1;
    if (state.policy === "growth") influenceGain += 1;
    if (state.policy === "community") reputationGain += 1;
    if (state.policy === "security") influenceGain = 0;
    if (state.policy === "business") reputationGain = 0;
    state.influence = Math.min(100, state.influence + influenceGain);
    state.reputation = Math.min(100, state.reputation + reputationGain);
    if (state.policy === "growth" && state.day % 3 === 0) state.heat += 1;
  }
  if (!Array.isArray(state.trend)) state.trend = [];
  state.trend.push({ day: state.day, influence: state.influence });
  state.trend = state.trend.slice(-8);
  const tierAfter = influenceTier(state.influence).name;
  const closed = state.day;
  state.ledger.unshift({ day: closed, lines, net });
  state.ledger = state.ledger.slice(0, 40);
  state.lastDay = { day: closed, revenue, expenses, net };
  state.day += 1;
  if (eventChoice === "auto") {
    pushEvent(state, "Warehouse theft auto-resolved. The dock took a loss.");
    pushHistory(state, "Warehouse theft resolved.");
  }
  if (eventChoice === "manager") {
    pushEvent(state, "The manager handled the warehouse theft.");
    pushHistory(state, "Warehouse theft resolved.");
  }
  if (eventChoice === "personal") {
    pushEvent(state, "You handled the warehouse theft yourself. The desk records it.");
    pushHistory(state, "Warehouse theft resolved.");
  }
  if (tierAfter !== tierBefore) pushHistory(state, `${tierAfter}.`);
  if (!eventChoice && ownedCount(state) > 0) pushEvent(state, `Closed day ${closed}. Net ${net >= 0 ? "+" : ""}${net} GC.`);
  tickOffers(state);
  ensureOffers(state);
  releaseChains(state);
  awardMilestones(state, true);
  tickCity(state);
  return { ok: true, net, day: closed };
}

function tickOffers(state) {
  if (!Array.isArray(state.offers)) state.offers = [];
  const next = [];
  for (const offer of state.offers) {
    if (offer.born === state.day) {
      next.push(offer);
      continue;
    }
    offer.daysLeft -= 1;
    if (offer.daysLeft > 0) next.push(offer);
    else {
      state.reputation = Math.max(0, state.reputation - 1);
      pushHistory(state, `${offer.title} lapsed.`);
      pushNote(state, `${offer.title} closed.`, "alert");
      followStory(state, offer.id, "ignore");
    }
  }
  state.offers = next;
}

export function ensureOffers(state) {
  if (!Array.isArray(state.offers)) state.offers = [];
  if (!state.seenOffers || typeof state.seenOffers !== "object") state.seenOffers = {};
  for (const spec of [...OFFER_SPECS, ...STORY_SPECS]) {
    if (state.seenOffers[spec.id]) continue;
    if (state.offers.some((offer) => offer.id === spec.id)) continue;
    if (!spec.when(state)) continue;
    const offer = { id: spec.id, born: state.day, ...spec.offer };
    if (offer.kind === "threat" && state.policy === "growth") offer.daysLeft = Math.max(2, offer.daysLeft - 2);
    if (offer.kind === "threat" && (state.policy === "security" || state.policy === "community")) offer.daysLeft += 2;
    state.offers.push(offer);
    state.seenOffers[spec.id] = true;
  }
  return state.offers;
}

const OFFER_STANDING = {
  "competitor-watch": { influence: 1, reputation: 3 },
  "business-discount": { influence: 0, reputation: 2 },
  "market-boom": { influence: 0, reputation: 4 },
  "property-auction": { influence: 2, reputation: 3 },
  labor: { influence: 0, reputation: 4 },
  inspection: { influence: 0, reputation: 2 },
  supply: { influence: 0, reputation: 1 },
  "expansion-permit": { influence: 0, reputation: 8 },
  "land-sale": { influence: 3, reputation: 0 },
  "warehouse-expansion": { influence: 2, reputation: 0 },
  trend: { influence: 1, reputation: 3 },
  "merchant-event": { influence: 0, reputation: 2 },
  partnership: { influence: -1, reputation: 5 },
  "competitor-expansion": { influence: 1, reputation: 2 },
  "crew-dispute": { influence: 0, reputation: 2 },
  downturn: { influence: 0, reputation: 0 },
  "merchant-festival": { influence: 0, reputation: 2 },
  "business-fire": { influence: 0, reputation: 1 },
  "dock-strike": { influence: 0, reputation: 1 },
  "crime-wave": { influence: 0, reputation: 1 },
  "neighborhood-improvement": { influence: 1, reputation: 4 },
  "union-activity": { influence: 0, reputation: 2 },
  "competitor-advantage": { influence: -1, reputation: 2 },
};

const OFFER_IGNORE = {
  "competitor-expansion": { influence: -2, reputation: 0 },
  "crew-dispute": { influence: 0, reputation: -2 },
  downturn: { influence: -1, reputation: 0 },
};

export function choiceOutlook(offer) {
  if (!offer) return null;
  const standing = OFFER_STANDING[offer.id] || { influence: 0, reputation: 0 };
  const hit = OFFER_IGNORE[offer.id] || (offer.kind === "threat"
    ? { influence: -1, reputation: 0 }
    : { influence: 0, reputation: -1 });
  const follow = (pair) => {
    if (!pair) return { title: "", inDays: 0 };
    const spec = STORY_SPECS.find((item) => item.id === pair[0]);
    return { title: spec ? spec.offer.title : pair[0], inDays: pair[1] };
  };
  return {
    accept: {
      amount: offer.amount || 0,
      influence: standing.influence,
      reputation: standing.reputation,
      follows: follow(STORY_LINKS[offer.id]?.accept),
    },
    ignore: {
      influence: hit.influence,
      reputation: hit.reputation,
      follows: follow(STORY_LINKS[offer.id]?.ignore),
    },
    delay: offer.delayed ? "Already delayed once." : "Adds 3 days. Once. The next story does not start.",
  };
}

export function resolveOffer(state, id, choice = "accept") {
  const offer = (state.offers || []).find((item) => item.id === id);
  if (!offer) return { ok: false, reason: "That notice has closed." };
  if (choice === "delay") {
    if (offer.delayed) return { ok: false, reason: "This notice was already delayed." };
    offer.daysLeft += 3;
    offer.delayed = true;
    pushDecision(state, `${offer.title} delayed.`);
    pushNote(state, `${offer.title} can wait three more days.`, "progress");
    return { ok: true };
  }
  if (choice === "ignore") {
    const hit = OFFER_IGNORE[id] || (offer.kind === "threat"
      ? { influence: -1, reputation: 0 }
      : { influence: 0, reputation: -1 });
    state.influence = Math.max(0, Math.min(100, state.influence + hit.influence));
    state.reputation = Math.max(0, Math.min(100, state.reputation + hit.reputation));
    state.offers = state.offers.filter((item) => item.id !== id);
    pushDecision(state, `${offer.title} ignored.`);
    pushNote(state, `${offer.title} ignored.`, "alert");
    pushEvent(state, `${offer.title} ignored.`);
    pushFeed(state, `${offer.title} ignored.`);
    followStory(state, id, "ignore");
    if (offer.rival) pushRival(state, offer.rival, `${offer.title} ignored.`);
    awardMilestones(state, true);
    return { ok: true };
  }
  if (choice !== "accept") return { ok: false, reason: "Unknown choice." };
  if (offer.amount < 0 && state.wallet + offer.amount < 0) return { ok: false, reason: shortOf(state, Math.abs(offer.amount), offer.title) };
  state.wallet += offer.amount;
  if (offer.amount !== 0) {
    state.ledger.unshift({
      day: state.day,
      lines: [{ label: offer.title, amount: offer.amount, kind: offer.amount < 0 ? "expense" : "revenue" }],
      net: offer.amount,
    });
    state.ledger = state.ledger.slice(0, 40);
    if (offer.amount > 0) state.totals.revenue += offer.amount;
    else state.totals.expenses += Math.abs(offer.amount);
    state.totals.profit += offer.amount;
  }
  const standing = OFFER_STANDING[id] || { influence: 0, reputation: 0 };
  state.influence = Math.max(0, Math.min(100, state.influence + standing.influence));
  state.reputation = Math.max(0, Math.min(100, state.reputation + standing.reputation));
  state.offers = state.offers.filter((item) => item.id !== id);
  pushDecision(state, `${offer.title} accepted.`);
  pushNote(state, `${offer.title} settled.`, offer.kind === "threat" ? "alert" : "chance");
  pushEvent(state, `${offer.title} settled.`);
  pushFeed(state, `${offer.title} settled.`);
  followStory(state, id, "accept");
  if (offer.rival) pushRival(state, offer.rival, `${offer.title} settled.`);
  awardMilestones(state, true);
  return { ok: true };
}

export function peekDayNet(state) {
  if (!state || state.pendingEvent || shouldOfferTheft(state)) return null;
  try {
    const copy = structuredClone(state);
    const result = applyDay(copy, null);
    return result && Number.isFinite(result.net) ? result.net : null;
  } catch {
    return null;
  }
}

export function advanceDay(state) {
  if (state.pendingEvent) return { ok: false, reason: "Resolve the event first.", pending: true };
  if (shouldOfferTheft(state)) {
    state.pendingEvent = "theft";
    pushNote(state, "Warehouse theft. The dock needs a decision.", "alert");
    return { ok: true, pending: true };
  }
  applyDay(state, null);
  return { ok: true, pending: false };
}

export function chooseEvent(state, choice) {
  if (state.pendingEvent !== "theft") return { ok: false, reason: "Nothing is waiting." };
  if (!["auto", "manager", "personal"].includes(choice)) return { ok: false, reason: "Unknown choice." };
  if (choice === "manager" && !state.manager) return { ok: false, reason: "Hire a manager before you can send one." };
  state.pendingEvent = null;
  state.theftSeen = true;
  applyDay(state, choice);
  return { ok: true };
}

export function snapshot(state) {
  return JSON.parse(JSON.stringify(state));
}
