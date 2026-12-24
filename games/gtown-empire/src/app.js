import {
  BUILD_LABEL, BUSINESS_ORDER, BUSINESSES, DISTRICT_AGENDAS, DISTRICTS, FACTIONS, MANAGER, PERSONALITIES, PINS, PLANS, POLICIES, PRESSURES, RIVAL_AMBITIONS, SAVE_KEY, TITLE,
  businessRevenue, influenceTier, placeName, policyById, reputationRank,
} from "./content.js?v=112";
import { hasSave, inspectSaves, loadGame, resetGame, restoreBackup, saveGame } from "./save.js?v=123";
import {
  MILESTONES, advanceDay, assignManager, buyBusiness, charterStatus, choiceOutlook, chooseEvent, createState, peekDayNet,
  fileCharter, hireManager, managerBonus, ownedCount, pressureTone, resolveOffer, setPolicy, theftAmount, trainManager, upgradeBusiness, upgradeCost,
} from "./sim.js?v=118";
import { THEMES, applyTheme, bootTheme, currentTheme } from "./theme.js?v=1";

bootTheme();

const app = document.querySelector("#app");
let state = createState();
let screen = "menu";
let notice = "";
let selected = "carwash";
let focusDistrict = "market";
let focusOffer = null;
let celebration = null;
let confirmNew = false;
let moreOpen = false;
let settingsFrom = "menu";
const camera = { scale: 1, x: 0, y: 0 };

const money = (n) => `${n < 0 ? "−" : n > 0 ? "+" : ""}${Math.abs(n).toLocaleString("en-US")} GC`;
const plain = (n) => `${n.toLocaleString("en-US")} GC`;
const INFLUENCE_LINE = "Influence is how much of the Market you control.";
const STANDING_LINE = "Standing is how much trust and credibility you have in the district.";

function go(next) {
  screen = next;
  notice = "";
  draw();
}

function openSettings(from) {
  settingsFrom = from;
  if (from === "game") moreOpen = true;
  go("settings");
}

function flash(text) {
  notice = text;
  draw();
}

function act(fn) {
  const before = {
    owned: BUSINESS_ORDER.filter((id) => state.businesses[id].owned),
    influence: state.influence,
    ready: charterStatus(state).ready,
  };
  const dayBefore = state.day;
  const shownRecognition = pendingRecognition();
  const result = fn();
  if (result && result.ok === false) flash(result.reason);
  else {
    if (state.day > dayBefore) consumeCloseScene(shownRecognition, dayBefore);
    notice = "";
    if (!state.pendingEvent && screen === "event") screen = "map";
    if (screen === "offer" && !(state.offers || []).some((offer) => offer.id === focusOffer)) screen = "map";
    const won = screen === "ceremony" ? null : wonJustNow(before);
    const firstLot = before.owned.length === 0 && ownedCount(state) > 0;
    if (firstLot) {
      celebration = null;
      screen = "map";
    } else if (screen !== "ceremony") celebration = won;
    saveGame(state);
    draw();
  }
}

function wonJustNow(before) {
  const owned = BUSINESS_ORDER.filter((id) => state.businesses[id].owned);
  const gained = owned.find((id) => !before.owned.includes(id));
  if (owned.length === 3 && before.owned.length < 3) {
    return { kicker: "Market Owner", title: "The block is yours", line: "Three lots sit under your name. The charter is the mountain that remains." };
  }
  if (gained === "carwash") return { kicker: "First lot", title: "Big Joe's Car Wash", line: "The first page is written. The frame on the desk is still empty." };
  if (gained === "garage") return { kicker: "Market Street", title: "The garage is yours", line: "Market Street Garage is in the book." };
  if (gained === "warehouse") return { kicker: "South Market", title: "The warehouse is yours", line: "South Market Warehouse is on the block." };
  if (before.influence < 67 && state.influence >= 67) {
    return { kicker: "Operator", title: "Operator seal", line: "The Market treats this hold as an operator's. The charter is still the filing." };
  }
  if (!before.ready && charterStatus(state).ready) {
    return { kicker: "Charter candidate", title: "The hall will take the paper", line: "The frame can be filed. Downtown stays locked." };
  }
  return null;
}

function draw() {
  app.innerHTML = "";
  if (screen === "menu") {
    app.append(menuView());
    if (notice) app.append(el("p", "note", notice));
    return;
  }
  if (screen === "settings" && settingsFrom === "menu") {
    app.append(settingsView());
    if (notice) app.append(el("p", "note", notice));
    return;
  }
  app.append(chrome(), notice ? el("p", "note", notice) : document.createTextNode(""));
  const view = {
    map: mapView,
    dashboard: dashboardView,
    offer: offerView,
    ceremony: ceremonyView,
    strategy: strategyView,
    rivals: rivalsView,
    district: districtView,
    business: businessView,
    crew: crewView,
    wallet: walletView,
    save: saveView,
    settings: settingsView,
    event: eventView,
  }[screen] || mapView;
  app.append(view());
  if (celebration && screen !== "menu" && screen !== "ceremony") app.append(celebrationCard());
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function button(label, onClick, opts = {}) {
  const names = [opts.primary ? "primary" : "", opts.danger ? "danger" : "", opts.quiet ? "quiet" : ""].filter(Boolean);
  const node = el("button", names.join(" "), label);
  node.type = "button";
  if (opts.disabled) node.disabled = true;
  if (opts.aria) node.setAttribute("aria-label", opts.aria);
  node.addEventListener("click", onClick);
  return node;
}

const CRITICAL_IDS = new Set([
  "dock-strike", "business-fire", "crime-wave", "shipping-delay", "goods-shortage",
  "business-slowdown", "competitor-advantage",
]);

function noticeLevel(offer) {
  if (!offer) return "informational";
  if (offer.kind === "threat" && (offer.daysLeft <= 2 || CRITICAL_IDS.has(offer.id))) return "critical";
  if (offer.kind === "threat") return "important";
  if (offer.kind === "opportunity" && (offer.daysLeft <= 2 || offer.id === "price-spike" || offer.id === "lot-income")) return "important";
  return "informational";
}

function rankedOffers() {
  return [...(state.offers || [])].sort((a, b) => a.daysLeft - b.daysLeft);
}

function nextAction() {
  if (state.pendingEvent === "theft") {
    return {
      level: "critical",
      kicker: "Critical",
      title: "Warehouse theft",
      detail: "The dock needs a decision before the day can close.",
      label: "Review the theft",
      run: () => go("event"),
    };
  }
  const mountain = charterStatus(state);
  if (mountain.ready) {
    return {
      level: "important",
      kicker: "The mountain",
      title: "File the Market Charter",
      detail: "Filing records the Market under your name and completes the Market. Downtown stays locked.",
      label: "File the Market Charter",
      run: () => act(() => {
        const result = fileCharter(state);
        if (result.ok) screen = "ceremony";
        return result;
      }),
    };
  }
  const critical = rankedOffers().filter((offer) => noticeLevel(offer) === "critical");
  if (critical[0]) return reviewAction(critical[0], "critical", "Critical");
  if (state.manager && !state.manager.assigned) {
    return {
      level: "important",
      kicker: "Important",
      title: "Manager needs assignment",
      detail: "A manager is on the desk and not on a business.",
      label: "Open the crew",
      run: () => go("crew"),
    };
  }
  if (ownedCount(state) === 0 && state.wallet >= BUSINESSES.carwash.cost) {
    return {
      level: "important",
      kicker: "Important",
      title: "Buy Big Joe's Car Wash",
      detail: "Owning it is how the Market starts paying you. Review the lot, then buy it.",
      label: "Review Big Joe's Car Wash",
      run: () => { selected = "carwash"; go("business"); },
    };
  }
  const soon = rankedOffers().filter((offer) => noticeLevel(offer) === "important" && offer.daysLeft <= 3);
  if (soon[0]) return reviewAction(soon[0], "important", "Important");
  const threats = rankedOffers().filter((offer) => offer.kind === "threat");
  const scene = state.lastDay && ownedCount(state) > 0 ? closeScene() : null;
  return {
    level: "info",
    kicker: scene ? "Day closed" : "Next",
    title: scene ? scene.title : "Advance day",
    detail: scene ? "" : advanceDetail(threats),
    scene,
    label: "Advance day",
    run: () => act(() => advanceDay(state)),
  };
}

function advanceDetail(threats) {
  const parts = [];
  const expected = peekDayNet(state);
  if (expected == null) parts.push("Resolve what is waiting, then close the day.");
  else parts.push(`Expected earnings: ${money(expected)}.`);
  if (state.lastDay) parts.push(`Money earned last close: ${money(state.lastDay.net)}.`);
  const lot = nextLotId();
  if (lot) {
    const cost = BUSINESSES[lot].cost;
    const gap = Math.max(0, cost - state.wallet);
    parts.push(`Next property: ${placeName(lot)}. It costs ${plain(cost)}. Current wallet: ${plain(state.wallet)}. Remaining gap: ${plain(gap)}.`);
    parts.push(gap > 0
      ? "Close the day to collect income. Each close shrinks that gap."
      : `You can buy ${placeName(lot)} now. Closing the day still pays the lots you own.`);
  } else if (!ownedCount(state)) {
    parts.push("Buy a property first. A closed day pays the businesses you own.");
  } else {
    parts.push("Close the day to collect income. Influence and standing rise with the days you close, and the charter asks for both.");
  }
  if (threats.length) parts.push("A threat is also waiting on this card.");
  return parts.join(" ");
}

const RECOGNITIONS = [
  { id: "charter-ready", when: (s) => charterStatus(s).ready, title: "The hall will take the paper.", line: "The Charter is ready to file." },
  { id: "warehouse", when: (s) => s.businesses.warehouse.owned, title: "South Market is yours.", line: "South Market Warehouse is on the block." },
  { id: "garage", when: (s) => s.businesses.garage.owned, title: "Market Street is yours.", line: "Market Street Garage is on the block." },
  { id: "influence-67", when: (s) => s.influence >= 67, title: "Operator on the Market.", line: "Influence reached District Operator." },
  { id: "influence-34", when: (s) => s.influence >= 34, title: "The hall has heard the name.", line: "Influence reached Established Presence, and the other blocks have heard the name." },
  { id: "standing-50", when: (s) => s.reputation >= 50, title: "The hall is listening.", line: "Standing reached Influential." },
  { id: "standing-25", when: (s) => s.reputation >= 25, title: "The street lowers its voice.", line: "Standing reached Feared." },
  { id: "standing-8", when: (s) => s.reputation >= 8, title: "The Market's name is rising.", line: "Standing reached Respected, and the Market's reputation is rising." },
  { id: "ten-days", when: (s) => s.day >= 11, title: "Ten days on the block.", line: "Ten days survived. The street knows the name." },
  { id: "first-business", when: (s) => ownedCount(s) >= 1, title: "Big Joe's had a day.", line: "The hall has started a file on the wash." },
];

const RIVAL_TICK_ORDER = ["dock", "union", "heights"];

const DISTRICT_SHORT = {
  market: "The Market",
  oldharbor: "The harbor",
  westheights: "The hill",
  downtown: "The hall",
  southport: "Southport",
  industrial: "The yards",
};

function pendingRecognition() {
  const acked = new Set(state.city?.acked || []);
  return RECOGNITIONS.find((item) => item.when(state) && !acked.has(item.id)) || null;
}

function consumeCloseScene(shown, dayBefore) {
  if (!state.city) state.city = {};
  const acked = new Set(state.city.acked || []);
  if (shown) acked.add(shown.id);
  if (dayBefore === 1) acked.add("first-business");
  state.city.acked = [...acked];
  if (state.city.echo?.armed) state.city.echo = null;
}

function rememberEcho(offer, choice) {
  if (!state.city) state.city = {};
  const where = DISTRICT_SHORT[offer.district] || "The block";
  let street = `${offer.title} is settled. ${where} has the answer.`;
  let subtitle = "Answered. They stayed put.";
  if (choice === "ignore") {
    street = `${offer.title} was left unanswered. ${where} noticed.`;
    subtitle = "No answer. They noticed.";
  } else if (choice === "delay") {
    street = `${offer.title} can wait. ${where} is holding it three more days.`;
    subtitle = "Waiting three more days.";
  }
  state.city.echo = { district: offer.district || "market", street, subtitle, choice };
}

function closeGrants() {
  if (!ownedCount(state)) return { influence: 0, reputation: 0 };
  let influence = 1;
  let reputation = 1;
  if (state.policy === "growth") influence += 1;
  if (state.policy === "community") reputation += 1;
  if (state.policy === "security") influence = 0;
  if (state.policy === "business") reputation = 0;
  return { influence, reputation };
}

function meterLine() {
  const status = charterStatus(state);
  const inf = status.reqs.find((req) => req.id === "influence");
  const rep = status.reqs.find((req) => req.id === "standing");
  const lots = status.reqs.find((req) => req.id === "lots");
  if (lots?.done) return `Influence is ${inf.current} of ${inf.required} and standing is ${rep.current} of ${rep.required}. The frame is the work that is left.`;
  return `Influence is ${inf.current} of ${inf.required} and standing is ${rep.current} of ${rep.required}.`;
}

function streetLine() {
  const recog = pendingRecognition();
  const firstClose = state.lastDay?.day === 1;
  if (recog && !(firstClose && recog.id === "first-business")) return recog.line;
  if (state.city?.echo?.street) return state.city.echo.street;
  if (firstClose && ownedCount(state) > 0) {
    return state.policy === "growth"
      ? "The bay was busy. The curb had more cars than yesterday."
      : "The bay was steady. Regulars. Nobody asked who owns it yet.";
  }
  return meterLine();
}

function dayTitle() {
  const owned = BUSINESS_ORDER.filter((id) => state.businesses[id].owned);
  if (owned.length > 1) return "The Market had a day.";
  if (owned[0] === "carwash") return "Big Joe's had a day.";
  if (owned[0]) return `${placeName(owned[0])} had a day.`;
  return "The day closed.";
}

function rivalTickHeadline() {
  if (state.day % 4 !== 0) return "";
  const id = RIVAL_TICK_ORDER[(Math.floor(state.day / 4) - 1) % RIVAL_TICK_ORDER.length];
  return RIVAL_AMBITIONS[id]?.headline || "";
}

function closeTitle() {
  if (!state.lastDay) return state.city?.paper || "The city is in motion";
  if (charterStatus(state).ready) return "The hall will take the paper.";
  const recog = pendingRecognition();
  const firstClose = state.lastDay.day === 1;
  if (recog && !firstClose && (recog.id === "garage" || recog.id === "warehouse")) return recog.title;
  const born = (state.offers || []).find((offer) => offer.born === state.day);
  if (born) return born.title;
  const rival = rivalTickHeadline();
  if (rival) return rival;
  if (state.day > 1 && (state.day - 1) % 5 === 0) {
    const index = Math.floor((state.day - 1) / 5) % PRESSURES.length;
    if (PRESSURES[index]?.headline) return PRESSURES[index].headline;
  }
  if (recog && !(firstClose && recog.id === "first-business")) return recog.title;
  return dayTitle();
}

function receiptLine() {
  const net = state.lastDay?.net || 0;
  const entry = (state.ledger || []).find((row) => row.day === state.lastDay?.day);
  if (!entry) return `The day netted ${money(net)}.`;
  const parts = [];
  for (const id of BUSINESS_ORDER) {
    if (!state.businesses[id].owned) continue;
    const rev = entry.lines.find((line) => line.label === `${BUSINESSES[id].name} revenue`);
    const exp = entry.lines.find((line) => line.label === `${BUSINESSES[id].name} operating expenses`);
    if (!rev) continue;
    parts.push({ name: placeName(id), rev: rev.amount, exp: exp ? Math.abs(exp.amount) : 0 });
  }
  if (parts.length === 1) {
    return `${parts[0].name} took ${plain(parts[0].rev)}, spent ${plain(parts[0].exp)}, and the day netted ${money(net)}.`;
  }
  if (parts.length > 1) {
    return `${parts.map((part) => `${part.name} took ${plain(part.rev)}`).join(", ")}, and the day netted ${money(net)}.`;
  }
  return `The day netted ${money(net)}.`;
}

function gapLine() {
  const lot = nextLotId();
  if (!lot) return meterLine();
  const cost = BUSINESSES[lot].cost;
  const gap = Math.max(0, cost - state.wallet);
  return `${placeName(lot)} costs ${plain(cost)}. Wallet ${plain(state.wallet)}. Remaining gap ${plain(gap)}.`;
}

function closeScene() {
  if (state.city?.echo) state.city.echo.armed = true;
  return {
    title: closeTitle(),
    receipt: receiptLine(),
    street: streetLine(),
    gap: gapLine(),
  };
}

function marketSubtitle() {
  const echo = state.city?.echo;
  if (echo?.district === "market") return echo.subtitle;
  if (state.charter?.filed) return "The charter is on the desk.";
  if (charterStatus(state).ready) return "The hall will take the paper.";
  const n = ownedCount(state);
  if (n >= 3) return "The block is yours. Frame empty.";
  if (n === 2) return "Two lots open. Frame empty.";
  if (n === 1 && state.businesses.carwash.owned) return "Big Joe's open. Frame empty.";
  if (n === 1) return "One lot open. Frame empty.";
  return "Waiting for a name.";
}

function rivalSubtitle(districtId) {
  const echo = state.city?.echo;
  if (echo?.district === districtId) return echo.subtitle;
  const names = new Set(FACTIONS.filter((faction) => faction.district === districtId).map((faction) => faction.name));
  const latest = (state.rivalLog || []).find((row) => names.has(row.name));
  if (latest) return districtId === "westheights" ? "One step louder. Still on the hill." : "One step louder. Still on the channel.";
  return districtId === "westheights" ? "Watching the hill." : "Watching the channel.";
}

function signatureState() {
  if (state.charter?.filed) return state.charter.holder || "Market Holder";
  if (charterStatus(state).ready) return "The hall will take the paper.";
  if (state.influence >= 34 || state.reputation >= 8) return "The hall has heard the name.";
  const n = ownedCount(state);
  if (n >= 3) return "The block is yours.";
  if (n === 2) return "Known along the street.";
  if (n === 1) return "Known on the block.";
  return "Unsigned";
}

function todayProgressLine() {
  if (!state.lastDay || !ownedCount(state)) return "";
  const grants = closeGrants();
  const status = charterStatus(state);
  const inf = status.reqs.find((req) => req.id === "influence");
  const rep = status.reqs.find((req) => req.id === "standing");
  const lots = status.reqs.find((req) => req.id === "lots");
  return `Today: +${grants.influence} influence, +${grants.reputation} standing. Influence ${inf.current} of ${inf.required}. Standing ${rep.current} of ${rep.required}. Lots ${lots.current} of ${lots.required}.`;
}

function reviewAction(offer, level, kicker) {
  return {
    level,
    kicker,
    title: offer.title,
    detail: `${offer.kind === "threat" ? "Threat" : "Opportunity"} · ${offer.daysLeft} day${offer.daysLeft === 1 ? "" : "s"} left.`,
    label: "Review Details",
    run: () => { focusOffer = offer.id; go("offer"); },
  };
}

function noticeCounts() {
  const offers = state.offers || [];
  return {
    critical: offers.filter((offer) => noticeLevel(offer) === "critical").length + (state.pendingEvent === "theft" ? 1 : 0),
    important: offers.filter((offer) => noticeLevel(offer) === "important").length,
    informational: offers.filter((offer) => noticeLevel(offer) === "informational").length,
  };
}

function nextActionPanel() {
  const action = nextAction();
  const panel = el("section", `next-action ${action.level}`);
  panel.append(el("p", "kicker", action.kicker));
  panel.append(el("h2", "", action.title));
  if (action.scene) {
    panel.append(el("p", "", action.scene.receipt));
    panel.append(el("p", "", action.scene.street));
    panel.append(el("p", "", action.scene.gap));
  } else panel.append(el("p", "", action.detail));
  if (beforeFirstLot() && action.title.startsWith("Buy ")) panel.append(priceLines(BUSINESSES.carwash.cost, "Available cash"));
  panel.append(button(action.label, action.run, { primary: true }));
  const waiting = action.label === "Advance day"
    ? rankedOffers().filter((offer) => offer.kind === "threat")
    : [];
  if (waiting.length) {
    const box = el("div", "desk-alerts");
    box.append(el("p", "kicker", "Also on the desk"));
    for (const offer of waiting) {
      const row = el("div", "desk-alert");
      const days = `${offer.daysLeft} day${offer.daysLeft === 1 ? "" : "s"} left`;
      row.append(el("p", "", `${offer.title}. Threat. ${days}.`));
      row.append(button(`Review ${offer.title}`, () => { focusOffer = offer.id; go("offer"); }, { quiet: true }));
      box.append(row);
    }
    panel.append(box);
  }
  return panel;
}

function grossToday() {
  return BUSINESS_ORDER.reduce((sum, id) => {
    const biz = state.businesses[id];
    if (!biz.owned) return sum;
    return sum + businessRevenue(BUSINESSES[id], biz.level);
  }, 0);
}

function ownership() {
  const row = el("div", "own");
  const cells = [
    ["My businesses", `${ownedCount(state)} of 3`, ""],
    ["Influence", `${state.influence} · ${influenceTier(state.influence).name}`, INFLUENCE_LINE],
    ["Standing", `${reputationRank(state.reputation)} · ${state.reputation}`, STANDING_LINE],
    ["My revenue", state.lastDay ? money(state.lastDay.net) : plain(grossToday()), ""],
  ];
  for (const [label, value, gloss] of cells) {
    const card = el("article");
    card.append(el("span", "", label), el("b", "", value));
    if (gloss) card.append(el("small", "", gloss));
    row.append(card);
  }
  return row;
}

function beginEmpire() {
  confirmNew = false;
  moreOpen = false;
  resetGame();
  state = createState();
  camera.scale = 1;
  camera.x = 0;
  camera.y = 0;
  saveGame(state);
  go("map");
}

function continueEmpire() {
  const loaded = loadGame();
  if (!loaded.ok) return flash(loaded.reason);
  confirmNew = false;
  moreOpen = false;
  state = loaded.state;
  go(state.pendingEvent ? "event" : state.charter?.filed && !state.ceremonySeen ? "ceremony" : "map");
  if (loaded.restoredFromBackup) flash("The current city could not be read. The backup city was restored.");
}

function restoreEmpire() {
  const restored = restoreBackup();
  if (!restored.ok) return flash(restored.reason);
  confirmNew = false;
  moreOpen = false;
  state = restored.state;
  go(state.pendingEvent ? "event" : state.charter?.filed && !state.ceremonySeen ? "ceremony" : "map");
  flash("Backup city restored.");
}

function menuView() {
  const wrap = el("section", "menu card");
  const saved = hasSave();
  const poster = document.createElement("img");
  poster.className = "menu-poster";
  poster.src = new URL("../UI/cabinet.jpg?v=square", import.meta.url).href;
  poster.alt = "GTown Empire cover. Own The City.";
  wrap.append(poster);
  wrap.append(el("p", "badge", BUILD_LABEL));
  wrap.append(el("h1", "", TITLE));
  wrap.append(el("p", "lead", "Buy the Market one lot at a time. Close days to collect income. Own the Market and file the Charter."));
  const books = inspectSaves();
  const primaryReadable = Boolean(books.primary.state);
  const backupReadable = Boolean(books.backup.state);
  if (saved) {
    const preview = savedPreview();
    if (preview) wrap.append(el("p", "", preview));
    if (!primaryReadable && backupReadable) {
      wrap.append(el("p", "warn", "The current city could not be read. A backup city is available."));
    } else if (!primaryReadable && (books.primary.present || books.backup.present)) {
      wrap.append(el("p", "warn", "The city save could not be read, and no readable backup is stored in this browser."));
    }
  }
  if (confirmNew && saved) {
    const ask = el("div", "confirm-card");
    ask.append(el("h2", "", "Start New Empire?"));
    ask.append(el("p", "", "This will replace your current city and its backup."));
    const choices = el("div", "actions");
    choices.append(button("Cancel", () => { confirmNew = false; draw(); }));
    choices.append(button("Start New Empire", beginEmpire, { danger: true }));
    ask.append(choices);
    wrap.append(ask);
    return wrap;
  }
  const row = el("div", "actions");
  if (saved) {
    if (primaryReadable || backupReadable) row.append(button("Continue", continueEmpire, { primary: true }));
    if (!primaryReadable && backupReadable) row.append(button("Restore Backup", restoreEmpire, { primary: true }));
    row.append(button("New Empire", () => { confirmNew = true; draw(); }));
  } else {
    row.append(button("New Empire", beginEmpire, { primary: true }));
  }
  wrap.append(row);
  const prefs = el("div", "actions");
  prefs.append(button("Settings", () => openSettings("menu")));
  wrap.append(prefs);
  return wrap;
}

function savedPreview() {
  try {
    const books = inspectSaves();
    const raw = books.primary.state || books.backup.state;
    if (!raw) return "";
    return `Continue opens day ${raw.day} · ${plain(raw.wallet || 0)}.`;
  } catch {
    return "";
  }
}

function chrome() {
  const bar = el("header", "chrome");
  bar.append(el("strong", "", TITLE));
  bar.append(el("span", "", `Day ${state.day} · ${plain(state.wallet)}`));
  const nav = el("nav");
  const play = [["map", "Map"], ["dashboard", "Empire"]];
  const book = [
    ["strategy", "Strategy"],
    ["district", "District"],
    ["rivals", "Rivals"],
    ["business", "Businesses"],
    ["crew", "Crew"],
    ["wallet", "Wallet"],
    ["save", "Save"],
    ["settings", "Settings"],
    ["menu", "Menu"],
  ];
  if (state.pendingEvent) play.push(["event", "Event"]);
  for (const [id, label] of play) {
    const node = button(label, () => go(id), { quiet: true });
    if (screen === id) node.setAttribute("aria-current", "page");
    nav.append(node);
  }
  const open = moreOpen;
  const moreLabel = open ? "Close" : "More";
  const more = button(moreLabel, () => {
    moreOpen = !moreOpen;
    draw();
  }, { quiet: true, aria: moreLabel === "Close" ? "Close extra destinations" : "More destinations" });
  more.setAttribute("aria-expanded", open ? "true" : "false");
  nav.append(more);
  bar.append(nav);
  if (open) {
    const extra = el("nav", "nav-more");
    for (const [id, label] of book) {
      const node = button(label, () => {
        moreOpen = true;
        if (id === "settings") settingsFrom = "game";
        go(id);
      }, { quiet: true });
      if (screen === id) node.setAttribute("aria-current", "page");
      extra.append(node);
    }
    bar.append(extra);
  }
  return bar;
}

const MAP_NAME = {
  market: "Market",
  downtown: "Downtown",
  oldharbor: "Old Harbor",
  industrial: "Industrial",
  southport: "Southport",
  westheights: "West Heights",
};

function mapView() {
  const wrap = el("section");
  wrap.append(desk());
  const city = el("div");
  city.append(el("h2", "board-title", "The city"));
  const layout = el("div", "map-layout");
  const frame = el("div", "map-frame");
  const view = el("div", "map-view");
  const stage = el("div", "map-stage");
  stage.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`;
  stage.append(el("div", "coast"));
  const tier = influenceTier(state.influence);
  for (const district of DISTRICTS) {
    const node = el("div", `district tone-${district.id} ${district.playable ? `playable inf-${tier.band}` : "locked"}`);
    node.style.left = `${district.x}%`;
    node.style.top = `${district.y}%`;
    node.style.width = `${district.w}%`;
    node.style.height = `${district.h}%`;
    node.setAttribute("role", "button");
    node.tabIndex = 0;
    node.setAttribute("aria-label", district.name);
    const mood = state.city?.districts?.[district.id]?.mood || DISTRICT_AGENDAS[district.id]?.mood || "Stable";
    node.classList.add(`mood-${moodKey(mood)}`);
    node.append(el("b", "", MAP_NAME[district.id] || district.name));
    node.append(el("strong", "memory", district.memory || district.landmark || ""));
    node.append(el("em", "mood", mood));
    if (district.playable) {
      const charter = charterStatus(state);
      node.append(el("span", "", `${ownedCount(state)} of 3 · Charter ${charter.percent}%`));
      if (state.lastDay) node.append(el("em", "motto", `Today ${money(state.lastDay.net)}`));
      node.append(el("em", "motto", marketSubtitle()));
    } else node.append(el("span", "", "Locked"));
    node.append(placePicture(district));
    if (district.id === "oldharbor" || district.id === "westheights") node.append(el("em", "motto", rivalSubtitle(district.id)));
    const marks = (state.offers || []).filter((offer) => offer.district === district.id);
    if (marks.some((offer) => offer.kind === "threat")) node.append(el("i", "mark threat", "!"));
    if (marks.some((offer) => offer.kind === "opportunity")) node.append(el("i", "mark chance", "+"));
    if (district.id === "market") {
      for (const id of BUSINESS_ORDER) {
        const pin = el("button", pinClass(id));
        pin.type = "button";
        pin.style.left = `${PINS[id].x}%`;
        pin.style.top = `${PINS[id].y}%`;
        pin.setAttribute("aria-label", PINS[id].place);
        pin.append(el("span", "", PINS[id].mark));
        pin.append(el("small", "", PINS[id].short));
        pin.addEventListener("click", (event) => {
          event.stopPropagation();
          selected = id;
          if (id === "warehouse" && state.pendingEvent === "theft") go("event");
          else go("business");
        });
        node.append(pin);
      }
    }
    const openDistrict = (event) => {
      if (event.target.closest(".pin")) return;
      focusDistrict = district.id;
      go("district");
    };
    node.addEventListener("click", openDistrict);
    node.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openDistrict(event);
    });
    stage.append(node);
  }
  view.append(stage);
  bindPan(view, stage);
  frame.append(view);
  const side = el("div", "side-stack");
  side.append(cityColumn(), noteColumn());
  layout.append(frame, side);
  city.append(layout);
  const tools = el("div", "actions");
  tools.append(button("Zoom out", () => setZoom(camera.scale - 0.2), { quiet: true, aria: "Zoom out" }));
  tools.append(button("Zoom in", () => setZoom(camera.scale + 0.2), { quiet: true, aria: "Zoom in" }));
  city.append(tools);
  city.append(placeRoll());
  city.append(legend());
  city.append(ownership());
  city.append(el("p", "hint", "Gold pin: yours. Buy the Market one lot at a time. Close days to collect income. Own the Market and file the Charter."));
  if (nextAction().label !== "Advance day" && !state.pendingEvent) {
    city.append(button("Advance day", () => act(() => advanceDay(state)), { quiet: true }));
  }
  if (beforeFirstLot()) wrap.append(folded("City, news, and districts", [city]));
  else wrap.append(city);
  return wrap;
}

function pinClass(id) {
  const biz = state.businesses[id];
  if (id === "warehouse" && state.pendingEvent === "theft") return "pin owned alert";
  if (biz.owned) return "pin owned";
  if (state.wallet >= BUSINESSES[id].cost) return "pin afford";
  return "pin";
}

function setZoom(next) {
  camera.scale = Math.min(2.2, Math.max(0.8, Math.round(next * 10) / 10));
  draw();
}

function bindPan(view, stage) {
  let drag = null;
  view.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".district, .zoom")) return;
    drag = { x: event.clientX, y: event.clientY, ox: camera.x, oy: camera.y };
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener("pointermove", (event) => {
    if (!drag) return;
    camera.x = drag.ox + (event.clientX - drag.x);
    camera.y = drag.oy + (event.clientY - drag.y);
    stage.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.scale})`;
  });
  view.addEventListener("pointerup", () => { drag = null; });
  view.addEventListener("wheel", (event) => {
    event.preventDefault();
    setZoom(camera.scale + (event.deltaY < 0 ? 0.1 : -0.1));
  }, { passive: false });
}

function placeRoll() {
  const names = DISTRICTS.flatMap((district) => district.places || [district.landmark]).filter(Boolean);
  return el("p", "places-line", names.join(" · "));
}

function legend() {
  const row = el("div", "legend");
  for (const district of DISTRICTS) {
    const chip = el("span", `chip tone-${district.id}`, district.name);
    row.append(chip);
  }
  row.append(el("span", "chip", "Gold pin · owned"));
  row.append(el("span", "chip", "! threat"));
  row.append(el("span", "chip", "+ opportunity"));
  return row;
}

function moodKey(mood) {
  if (mood === "Tense") return "tense";
  if (mood === "Struggling") return "struggle";
  if (mood === "Prospering") return "prosper";
  if (mood === "Optimistic") return "optimistic";
  return "stable";
}

function cityColumn() {
  const card = el("aside", "card city-board");
  card.append(el("p", "kicker", "The city"));
  card.append(el("h3", "", state.lastDay ? closeTitle() : (state.city?.paper || "The city is in motion")));
  const tone = pressureTone(state);
  card.append(el("p", "", `${state.city.pressure.name}. ${tone}.`));
  card.append(el("p", "quiet", state.lastDay ? "This is today's street." : "The board holds the places. Open a district to read what it wants."));
  return card;
}

function noteColumn() {
  const card = el("aside", "card notes");
  const counts = noticeCounts();
  card.append(el("h3", "", "Notices"));
  card.append(el("p", "", `${counts.critical} critical`));
  card.append(el("p", "", `${counts.important} important`));
  card.append(el("p", "", `${counts.informational} informational`));
  card.append(el("p", "quiet", "The headline above is the one that matters. The news feed lives on Empire. History stays on the district."));
  const rest = rankedOffers().filter((offer) => offer.title !== nextAction().title);
  for (const offer of rest.slice(0, 3)) {
    card.append(button(`Review Details · ${offer.title}`, () => { focusOffer = offer.id; go("offer"); }, { quiet: true }));
  }
  if (rest.length > 3) card.append(el("p", "quiet", `${rest.length - 3} more. Open a district to review the rest.`));
  const direction = policyById(state.policy);
  card.append(el("h3", "", "Direction"));
  card.append(el("p", "", direction ? direction.name : "None yet."));
  card.append(button("Review Details", () => go("strategy"), { aria: "Review direction" }));
  return card;
}

function noticeRank(offer) {
  const level = noticeLevel(offer);
  if (level === "critical") return 0;
  if (level === "important") return 1;
  return 2;
}

function districtView() {
  const district = DISTRICTS.find((item) => item.id === focusDistrict) || DISTRICTS.find((item) => item.id === "market");
  const wrap = el("section");
  wrap.append(el("h2", "", district.name));
  const card = el("article", `card district-sheet tone-${district.id}`);
  const head = el("div", "district-head");
  head.append(placePicture(district));
  head.append(el("p", `seal district-seal tone-${district.id}`, district.seal || "Seal"));
  const titles = el("div", "");
  titles.append(el("p", "kicker", `Remembered for ${district.memory || district.landmark}`));
  titles.append(el("p", "motto", district.motto || ""));
  titles.append(el("p", "", district.character || PERSONALITIES[district.id] || district.identity));
  head.append(titles);
  card.append(head);
  card.append(el("p", "kicker", "Places"));
  for (const place of district.places || []) card.append(el("p", "place", place));
  card.append(el("p", "", PERSONALITIES[district.id] || district.identity));
  const agenda = DISTRICT_AGENDAS[district.id];
  const board = state.city?.districts?.[district.id];
  card.append(el("p", "kicker", "District ambition"));
  card.append(line("Current goal", agenda.goal));
  card.append(line("Current mood", board?.mood || agenda.mood));
  card.append(line("Current activity", board?.activity || agenda.activity));
  if (state.city?.echo?.district === district.id) card.append(line("Since the choice", state.city.echo.street));
  card.append(line("Current pressure", districtPressure(district.id)));
  const local = (state.offers || []).filter((offer) => offer.district === district.id);
  const lead = [...local].sort((a, b) => noticeRank(a) - noticeRank(b) || a.daysLeft - b.daysLeft)[0];
  card.append(line("Active story", lead ? `${lead.title} · ${lead.daysLeft} day${lead.daysLeft === 1 ? "" : "s"}` : "None on this block today."));
  if (lead) card.append(button("Review Details", () => { focusOffer = lead.id; go("offer"); }, { aria: `Review ${lead.title}` }));
  for (const offer of local.filter((item) => item !== lead)) {
    card.append(button(`Review Details · ${offer.title}`, () => { focusOffer = offer.id; go("offer"); }, { quiet: true }));
  }
  if (district.playable) {
    const tier = influenceTier(state.influence);
    const owned = BUSINESS_ORDER.filter((id) => state.businesses[id].owned).map((id) => placeName(id));
    card.append(line("Yours", owned.length ? owned.join(", ") : "Nothing yet."));
    card.append(line("Influence", `${state.influence} of 100 · ${tier.name}. ${INFLUENCE_LINE}`));
  } else {
    const locked = el("div", "locked-note");
    locked.append(el("p", "kicker", "Current objective"));
    locked.append(el("p", "", "Earn the Market Charter."));
    locked.append(el("p", "", district.id === "downtown" ? "Downtown remains unavailable." : `${district.name} remains unavailable. Downtown remains unavailable.`));
    locked.append(el("p", "", "The open work is the Market District. A locked door stays closed."));
    card.append(locked);
    card.append(button("Not for sale", () => {}, { disabled: true }));
  }
  const dossier = document.createElement("details");
  dossier.append(el("summary", "", "District record"));
  dossier.append(el("p", "", district.description));
  dossier.append(line("Theme", district.theme));
  dossier.append(line("Identity", district.identity));
  dossier.append(line("Businesses", district.businesses));
  dossier.append(line("Economic role", district.role));
  dossier.append(line("Risk", district.risk));
  dossier.append(line("Growth", district.growth));
  dossier.append(line("Story ahead", district.story));
  const rivals = FACTIONS.filter((faction) => faction.district === district.id);
  for (const faction of rivals) {
    const live = state.city?.rivals?.[faction.id];
    dossier.append(line(faction.name, `${live?.progress ?? faction.influence}% influence · threat ${faction.threat}. ${live?.activity || faction.activity}`));
  }
  if (!district.playable && PLANS[district.id]) {
    const plan = PLANS[district.id];
    dossier.append(line("Entry", "Not for sale."));
    dossier.append(line("Potential revenue", plan.revenue));
    dossier.append(line("Risks", plan.risks));
    dossier.append(line("Progress needed", plan.need));
  }
  card.append(dossier);
  wrap.append(card);
  if (district.playable) wrap.append(historyBlock());
  wrap.append(button("Back to the map", () => go("map"), { quiet: true }));
  return wrap;
}

function line(label, text) {
  const node = el("p", "");
  node.append(el("strong", "", `${label}. `), document.createTextNode(text));
  return node;
}

function historyBlock() {
  const card = el("article", "card");
  card.append(el("h3", "", "District history"));
  card.append(el("p", "quiet", "Permanent record. A faded line is a clock that ran out."));
  const rows = state.history || [];
  if (!rows.length) card.append(el("p", "", "The block has no marks yet."));
  for (const row of rows) {
    const tone = row.kind === "charter" ? "charter-line" : row.kind === "city" ? "city-line" : /lapsed/i.test(row.text) ? "quiet" : "";
    card.append(el("p", tone, `Day ${row.day} — ${row.text}`));
  }
  return card;
}

function beforeFirstLot() {
  return ownedCount(state) === 0;
}

function beforeFirstClose() {
  return ownedCount(state) > 0 && !state.lastDay;
}

function folded(title, nodes) {
  const box = document.createElement("details");
  box.className = "folded";
  const summary = document.createElement("summary");
  summary.textContent = title;
  box.append(summary);
  for (const node of nodes) box.append(node);
  return box;
}

function ownedLesson() {
  const owned = BUSINESS_ORDER.find((id) => state.businesses[id].owned);
  const card = el("section", "next-action important");
  card.append(el("p", "kicker", "You own it"));
  card.append(el("h2", "", `You own ${placeName(owned)}.`));
  card.append(el("p", "", "Businesses earn money when days pass."));
  card.append(el("p", "", "Close the day to collect income."));
  const lot = nextLotId();
  if (lot) {
    const cost = BUSINESSES[lot].cost;
    const gap = Math.max(0, cost - state.wallet);
    card.append(el("p", "", `${placeName(lot)} costs ${plain(cost)}.`));
    card.append(el("p", "", `Current wallet: ${plain(state.wallet)}.`));
    card.append(el("p", "", `Remaining gap: ${plain(gap)}.`));
  }
  return card;
}

function desk() {
  const row = el("section", "desk");
  row.append(el("p", "kicker", "The desk"));
  const body = el("div", "desk-body");
  const papers = el("div", "papers");
  const documents = [deedPaper(), charterFrame()];
  if (state.permit?.issued) documents.push(permitPaper());
  if (beforeFirstLot()) papers.append(folded("Charter and deed", documents));
  else for (const node of documents) papers.append(node);
  body.append(papers);
  const side = el("div", "desk-side");
  if (beforeFirstClose()) side.append(ownedLesson());
  side.append(goalsCard());
  side.append(nextActionPanel());
  const later = [nextTargetPanel(), progressMarks(), pinnedClip(), el("p", "recognition", recognitionLine())];
  if (beforeFirstLot()) {
    const more = folded("More on the desk", later);
    const goal = el("p", "");
    goal.append(el("strong", "", "Long-term goal. "), document.createTextNode(longTermGoal()));
    more.append(goal);
    side.append(more);
  } else {
    for (const node of later) side.append(node);
  }
  if (screen !== "map") side.append(button("Open the map", () => go("map"), { quiet: true }));
  body.append(side);
  row.append(body);
  return row;
}

function priceLines(cost, walletLabel = "Current wallet") {
  const gap = Math.max(0, cost - state.wallet);
  const block = el("div", "price-block");
  block.append(el("p", "", `Property price: ${plain(cost)}`));
  block.append(el("p", "", `${walletLabel}: ${plain(state.wallet)}`));
  block.append(el("p", gap ? "warn" : "", `Remaining gap: ${plain(gap)}`));
  return block;
}

function nextLotId() {
  return BUSINESS_ORDER.find((id) => !state.businesses[id].owned) || null;
}

function goalsCard() {
  const card = el("section", "goals");
  const today = el("div", "goal");
  today.append(el("p", "kicker", "Today's goal"));
  today.append(el("p", "", todayGoal()));
  card.append(today);
  card.append(charterProgressBlock());
  if (!beforeFirstLot()) {
    const later = el("div", "goal");
    later.append(el("p", "kicker", "Long-term goal"));
    later.append(el("p", "", longTermGoal()));
    card.append(later);
  }
  return card;
}

function charterProgressBlock() {
  const status = charterStatus(state);
  const owned = ownedCount(state);
  const block = el("div", "goal charter-progress");
  block.append(el("p", "kicker", "Charter progress"));
  block.append(el("p", "", `Charter Progress: ${owned} of 3 Market lots — ${status.percent}%`));
  if (status.filed) {
    block.append(el("p", "", "The Market District Charter is filed. Downtown stays closed."));
    return block;
  }
  const lot = nextLotId();
  if (status.ready) block.append(el("p", "", "Next: File the Market District Charter."));
  else if (lot) block.append(el("p", "", `Next: ${placeName(lot)}.`));
  else block.append(el("p", "", "Next: Raise influence and standing."));
  const remaining = status.reqs.filter((req) => !req.done).map((req) => `${req.label} (${req.current} / ${req.required})`);
  if (remaining.length) block.append(el("p", "quiet", `Still needed: ${remaining.join("; ")}.`));
  if (status.paceText) block.append(el("p", "quiet", status.paceText));
  return block;
}

function todayGoal() {
  const status = charterStatus(state);
  if (status.filed) return "The Market District Charter is filed.";
  if (status.ready) return "File the Market District Charter.";
  const lot = nextLotId();
  if (!lot) return "Build influence and standing until the charter can be filed.";
  if (ownedCount(state) === 0) return "Buy your first Market property. Owning it is how the Market starts paying you.";
  const gap = Math.max(0, BUSINESSES[lot].cost - state.wallet);
  const name = placeName(lot);
  if (gap === 0) return `Buy ${name}. You can afford it.`;
  return `Earn ${plain(gap)} and buy ${name}. Closing days is how you earn it.`;
}

function longTermGoal() {
  if (state.charter?.filed) return "The Market District Charter is filed. That completed the Market. Downtown stays closed.";
  return "Buy businesses. Businesses earn income. Income buys more businesses. Influence and standing help you earn the Market Charter. The Charter completes the Market.";
}

function nextTargetPanel() {
  const card = el("article", "next-target");
  const lot = nextLotId();
  if (!lot) {
    const status = charterStatus(state);
    const short = status.reqs.find((req) => !req.done);
    card.append(el("p", "kicker", "This week"));
    card.append(el("h3", "", status.filed ? "Charter filed" : "Market Charter"));
    card.append(el("p", "", status.filed ? "The paper is on the desk." : short ? short.label : "Ready to file."));
    return card;
  }
  const cost = BUSINESSES[lot].cost;
  card.append(el("p", "kicker", "Next property"));
  card.append(el("h3", "", placeName(lot)));
  card.append(priceLines(cost));
  return card;
}

function progressMarks() {
  const row = el("div", "mark-row");
  const owned = BUSINESS_ORDER.filter((id) => state.businesses[id].owned);
  if (owned.includes("carwash")) row.append(markChip("First lot", "Big Joe's"));
  if (owned.includes("garage")) row.append(markChip("Garage", "Market Street"));
  if (owned.includes("warehouse")) row.append(markChip("Warehouse", "South Market"));
  if (owned.length === 3) row.append(markChip("Market Owner", "The block"));
  if (state.influence >= 67) row.append(markChip("Operator", influenceTier(state.influence).name));
  const status = charterStatus(state);
  if (status.ready) row.append(markChip("Candidate", "Charter"));
  if (status.filed) row.append(markChip("Filed", "Charter"));
  if (state.permit?.issued) row.append(markChip("Proof", "Permit"));
  if (!row.childElementCount) {
    row.append(el("p", "quiet", "The desk is bare. The first lot leaves the first stamp."));
  }
  return row;
}

function markChip(kicker, name) {
  const node = el("span", "mark-chip");
  node.append(el("small", "", kicker), el("b", "", name));
  return node;
}

function celebrationCard() {
  const veil = el("div", "celebrate");
  const card = el("article", "stamp-card");
  card.append(el("p", "seal gold", "Won"));
  card.append(el("p", "kicker", celebration.kicker));
  card.append(el("h2", "", celebration.title));
  card.append(el("p", "", celebration.line));
  card.append(button("Keep it on the desk", () => { celebration = null; draw(); }, { primary: true }));
  veil.append(card);
  return veil;
}

function placePicture(district) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 120 46");
  svg.setAttribute("class", "place-art");
  svg.setAttribute("aria-hidden", "true");
  const ns = "http://www.w3.org/2000/svg";
  const add = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    svg.append(node);
    return node;
  };
  const ink = "currentColor";
  const kind = district.silhouette;
  if (kind === "awnings") {
    add("path", { d: "M8 30 h28 l-6 -12 h-16 z", fill: "var(--sill-awning)" });
    add("path", { d: "M44 30 h28 l-6 -12 h-16 z", fill: "var(--gold)" });
    add("path", { d: "M80 30 h28 l-6 -12 h-16 z", fill: "var(--sill-awning)" });
    add("rect", { x: "18", y: "30", width: "84", height: "4", fill: ink });
  } else if (kind === "hall") {
    add("polygon", { points: "60,6 78,18 42,18", fill: ink });
    add("rect", { x: "46", y: "18", width: "28", height: "20", fill: "var(--sill-hall)", stroke: ink });
    add("rect", { x: "56", y: "26", width: "8", height: "12", fill: ink });
  } else if (kind === "shore") {
    add("rect", { x: "18", y: "8", width: "4", height: "30", fill: ink });
    add("circle", { cx: "20", cy: "8", r: "6", fill: "var(--sill-shore)", stroke: ink });
    add("path", { d: "M40 34 h40 l-6 -10 h-28 z", fill: "var(--sill-shore)" });
    add("path", { d: "M8 38 h104", stroke: "var(--sill-shore-2)", "stroke-width": "3" });
  } else if (kind === "piers") {
    add("path", { d: "M4 36 h112", stroke: "var(--sill-pier)", "stroke-width": "4" });
    add("rect", { x: "22", y: "16", width: "6", height: "20", fill: ink });
    add("rect", { x: "48", y: "12", width: "6", height: "24", fill: ink });
    add("rect", { x: "74", y: "18", width: "28", height: "8", fill: "var(--sill-pier)", stroke: ink });
  } else if (kind === "sheds") {
    add("rect", { x: "8", y: "18", width: "40", height: "18", fill: "var(--sill-shed)", stroke: ink });
    add("rect", { x: "54", y: "12", width: "28", height: "24", fill: "var(--sill-shed)", stroke: ink });
    add("rect", { x: "88", y: "8", width: "8", height: "16", fill: ink });
  } else {
    add("polygon", { points: "18,28 34,14 50,28", fill: "var(--sill-roof)" });
    add("polygon", { points: "48,28 66,16 84,28", fill: "var(--sill-roof)" });
    add("polygon", { points: "78,28 96,18 112,28", fill: "var(--sill-roof)" });
    add("path", { d: "M6 34 h108", stroke: ink, "stroke-width": "2" });
  }
  return svg;
}

function pinnedClip() {
  const pinned = state.city?.pinned;
  const clip = el("article", pinned ? "pinned" : "pinned empty");
  clip.append(el("p", "kicker", "Pinned clipping"));
  if (!pinned) {
    clip.append(el("p", "", "Empty. The first lot writes a line the daily paper cannot replace."));
    return clip;
  }
  clip.append(el("h3", "", pinned.title));
  clip.append(el("p", "", pinned.text));
  clip.append(el("p", "quiet", `Kept from day ${pinned.day}.`));
  return clip;
}

function recognitionLine() {
  if (state.charter?.filed) return "The hall has the name. The permit is the proof. Downtown stays locked.";
  if (state.city?.pinned) return "The Market has a name. The frame is still empty.";
  return "The city has not written the name yet.";
}

function districtPressure(id) {
  const pressure = state.city?.pressure;
  const spec = PRESSURES.find((item) => item.id === pressure?.id);
  const tone = pressureTone(state);
  if (spec?.focus === id) return `${pressure.name}. ${tone}. This block feels it.`;
  if (id === "southport") return `Shipping stays the shore's want. City pressure is ${pressure.name}, ${tone.toLowerCase()}.`;
  if (id === "market") return `The charter stays the mountain. City pressure is ${pressure.name}, ${tone.toLowerCase()}.`;
  return `${pressure.name} is on another block. ${tone}. This block keeps its own goal.`;
}

function deedPaper() {
  const paper = el("article", state.deed ? "paper deed" : "paper deed empty");
  paper.append(el("p", "seal", "Lot"));
  paper.append(el("h3", "", "Lot deed"));
  if (!state.deed) {
    paper.append(el("p", "status", "NOT WRITTEN"));
    paper.append(el("p", "", "The first page of the book. It appears when you buy a Market lot."));
    return paper;
  }
  paper.append(el("p", "status", "FILED"));
  paper.append(el("p", "holder", deedPlace(state.deed.business)));
  paper.append(el("p", "quiet", `On the books: ${state.deed.business}. Written day ${state.deed.day}.`));
  return paper;
}

function deedPlace(bookName) {
  const id = BUSINESS_ORDER.find((key) => BUSINESSES[key].name === bookName);
  return id ? placeName(id) : bookName;
}

function charterFrame() {
  const filed = Boolean(state.charter?.filed);
  const status = charterStatus(state);
  const frame = el("article", filed ? "paper charter filed" : "paper charter empty");
  const seals = el("div", "seal-row");
  seals.append(el("p", "seal gold", "GTown"));
  seals.append(el("p", "seal", "Market"));
  frame.append(seals);
  frame.append(el("p", "kicker", "City of GTown"));
  frame.append(el("h3", "", "Market District Charter"));
  if (!filed) {
    frame.append(el("p", "status", status.ready ? "STATUS: CANDIDATE" : "STATUS: UNFILED"));
    frame.append(el("p", "", `Charter Progress: ${ownedCount(state)} of 3 Market lots — ${status.percent}%`));
    frame.append(el("p", "", `${status.percent}% across lots, influence, and standing. ${status.paceText}`));
    const today = todayProgressLine();
    if (today) frame.append(el("p", "", today));
    frame.append(el("p", "quiet", "Filing this completes the Market."));
    frame.append(el("p", "quiet", INFLUENCE_LINE));
    frame.append(el("p", "quiet", STANDING_LINE));
    const signText = signatureState();
    frame.append(el("p", signText === "Unsigned" ? "signature muted" : "signature", signText));
    const names = BUSINESS_ORDER.filter((id) => state.businesses[id].owned).map((id) => placeName(id));
    if (names.length) frame.append(el("p", "quiet", `${names.join(", ")} ${names.length === 1 ? "is" : "are"} on the block.`));
    if (screen !== "dashboard") frame.append(button("Open the charter", () => go("dashboard"), { quiet: true }));
    return frame;
  }
  frame.append(el("p", "status", "STATUS: FILED"));
  frame.append(el("p", "", "Officially recognized holder of the Market District."));
  frame.append(el("p", "signature", state.charter.holder || "Market Holder"));
  frame.append(el("p", "quiet", `Entered day ${state.charter.day}.`));
  return frame;
}

function permitPaper() {
  const paper = el("article", "paper permit");
  paper.append(el("p", "seal ink", "Proof"));
  paper.append(el("p", "kicker", "Downtown Qualification Permit"));
  paper.append(el("h3", "", "Proof of filing"));
  paper.append(el("p", "status", "ISSUED · OPENS NOTHING"));
  paper.append(el("p", "holder", state.charter?.holder || "Market Holder"));
  paper.append(el("p", "lock-line", "Downtown is not for sale."));
  paper.append(el("p", "", "The city saw the Market filing. This paper is the proof. It unlocks no district."));
  paper.append(el("p", "quiet", `Issued day ${state.permit.day}.`));
  return paper;
}

function charterPanel() {
  const status = charterStatus(state);
  const panel = el("section", "charter-panel");
  panel.append(el("p", "kicker", "Primary goal"));
  panel.append(el("h2", "", status.filed ? "Market Charter filed" : "Earn the Market Charter"));
  panel.append(el("p", "", status.filed
    ? "The Charter is filed. The Market is complete. Downtown stays closed."
    : "Filing means the city records the Market under your name. That completes the Market."));
  panel.append(el("p", "", `Charter Progress: ${ownedCount(state)} of 3 Market lots — ${status.percent}%`));
  panel.append(el("p", "pace", status.paceText));
  const list = el("ul", "reqs");
  for (const req of status.reqs) {
    const item = el("li", req.done ? "done" : "");
    item.textContent = `${req.done ? "Earned" : "Remaining"} · ${req.label} · ${req.current} / ${req.required}`;
    list.append(item);
  }
  panel.append(list);
  panel.append(el("h3", "", "Why it matters"));
  panel.append(el("p", "", INFLUENCE_LINE));
  panel.append(el("p", "", STANDING_LINE));
  panel.append(el("p", "", "Money buys the lots. Influence and standing are what the filing still asks for. The Charter is why those numbers matter."));
  panel.append(el("h3", "", "When it is filed"));
  panel.append(el("p", "", "The frame on the desk becomes the Charter. The city also writes the Downtown Qualification Permit. That permit is the record of the filing. It opens no district and spends nothing. Downtown stays closed."));
  return panel;
}

function mountainRange() {
  const card = el("article", "card range");
  card.append(el("h3", "", "The range"));
  const rungs = [
    ["Market Charter", state.charter?.filed ? "Filed. This volume." : "This volume. The frame on the desk."],
    ["Downtown Candidate", state.permit?.issued ? "Recognized. Downtown is not for sale." : "Locked. The permit is the proof, not the key."],
    ["Harbor Candidate", "Locked."],
    ["Regional Operator", "Locked."],
    ["Kingmaker", "Locked. A later name, not this filing."],
  ];
  for (const [name, note] of rungs) {
    const row = el("p", name === "Market Charter" ? "rung current" : "rung");
    row.append(el("strong", "", name));
    row.append(document.createTextNode(` — ${note}`));
    card.append(row);
  }
  return card;
}

function ceremonyView() {
  const wrap = el("section", "ceremony");
  wrap.append(el("p", "kicker", "Charter filing ceremony"));
  wrap.append(el("h2", "", "The hall files the Market"));
  wrap.append(charterFrame());
  wrap.append(permitPaper());
  wrap.append(el("p", "", "The Downtown Qualification Permit is written beside it. It is recognition. Downtown remains closed."));
  wrap.append(button("Place both on the desk", () => {
    state.ceremonySeen = true;
    saveGame(state);
    go("dashboard");
  }, { primary: true }));
  return wrap;
}

function dashboardView() {
  const wrap = el("section");
  wrap.append(el("h2", "", "Empire"));
  wrap.append(charterPanel());
  wrap.append(desk());
  wrap.append(mountainRange());
  wrap.append(newspaper());
  wrap.append(ownership());
  const grid = el("div", "grid");
  const last = state.lastDay;
  grid.append(infoCard("Last day", last ? `${money(last.net)} on day ${last.day}.` : ownedCount(state) ? "No day has closed yet. Close the day to collect income." : "No day has closed. Buy a Market lot, then close the day."));
  grid.append(infoCard("How money works", "Own a Market business. Each closed day pays its revenue, then tax and expenses. The wallet screen keeps the lines."));
  grid.append(infoCard("Where you expand", expansionLine()));
  const next = MILESTONES.find((item) => !(state.milestones || []).includes(item.id));
  grid.append(infoCard("Next milestone", next ? next.name : "The listed milestones are on the book."));
  wrap.append(grid);
  wrap.append(listCard("Empire news", (state.feed || []).slice(0, 5).map((item) => `Day ${item.day} — ${item.text}`), "The book is still blank."));
  const counts = noticeCounts();
  wrap.append(el("p", "quiet", `${counts.critical} critical · ${counts.important} important · ${counts.informational} informational. History stays on the Market page.`));
  return wrap;
}

function infoCard(title, text) {
  const card = el("article", "card");
  card.append(el("h3", "", title), el("p", "", text));
  return card;
}

function listCard(title, rows, empty = "None yet.") {
  const card = el("article", "card");
  card.append(el("h3", "", title));
  if (!rows.length) card.append(el("p", "", empty));
  for (const row of rows) card.append(el("p", "", row));
  return card;
}

function expansionLine() {
  const unowned = BUSINESS_ORDER.filter((id) => !state.businesses[id].owned);
  const lot = unowned.length ? `Next Market lot: ${placeName(unowned[0])}. ` : "";
  if (state.influence < 34) return `${lot}Read Downtown when the hold is established. Nothing outside the Market is for sale.`;
  if (state.policy === "community" || state.policy === "security") return `${lot}West Heights is the quiet plan. Entry ${PLANS.westheights.entry.toLocaleString("en-US")} GC later. Not for sale now.`;
  if (state.policy === "business") return `${lot}Industrial Zone feeds the lots. Entry ${PLANS.industrial.entry.toLocaleString("en-US")} GC later. Not for sale now.`;
  return `${lot}Downtown is the permit. Entry ${PLANS.downtown.entry.toLocaleString("en-US")} GC later. Not for sale now.`;
}

function outlookBits(part) {
  const bits = [];
  if (part.amount) bits.push(money(part.amount));
  if (part.influence) bits.push(`${part.influence > 0 ? "+" : "−"}${Math.abs(part.influence)} influence`);
  if (part.reputation) bits.push(`${part.reputation > 0 ? "+" : "−"}${Math.abs(part.reputation)} standing`);
  if (!bits.length) bits.push("No immediate cash or standing change");
  if (part.follows?.title) bits.push(`${part.follows.title} in ${part.follows.inDays} day${part.follows.inDays === 1 ? "" : "s"}`);
  return bits.join(". ") + ".";
}

function offerView() {
  const offer = (state.offers || []).find((item) => item.id === focusOffer);
  const wrap = el("section");
  if (!offer) {
    wrap.append(el("h2", "", "Notice"));
    wrap.append(el("p", "", "That notice has closed."));
    wrap.append(button("Back to the map", () => go("map"), { quiet: true }));
    return wrap;
  }
  const outlook = choiceOutlook(offer);
  wrap.append(el("h2", "", offer.title));
  const card = el("article", offer.kind === "threat" ? "card urgent" : "card chance");
  card.append(el("p", "kicker", `${offer.kind === "threat" ? "Threat" : "Opportunity"} · ${noticeLevel(offer)}`));
  card.append(el("p", "", offer.description));
  card.append(el("p", "", `Time remaining: ${offer.daysLeft} day${offer.daysLeft === 1 ? "" : "s"}.`));
  const choices = el("div", "choices");
  choices.append(choiceBlock("Accept", outlookBits(outlook.accept), true));
  choices.append(choiceBlock("Ignore", `Cost and risk: ${outlookBits(outlook.ignore)}`, false));
  choices.append(choiceBlock("Delay", outlook.delay, false));
  card.append(choices);
  card.append(el("p", "quiet", `${INFLUENCE_LINE} ${STANDING_LINE}`));
  const row = el("div", "actions");
  row.append(button("Accept", () => act(() => {
    const result = resolveOffer(state, offer.id, "accept");
    if (!result || result.ok !== false) rememberEcho(offer, "accept");
    return result;
  }), { primary: true }));
  row.append(button("Ignore", () => act(() => {
    const result = resolveOffer(state, offer.id, "ignore");
    if (!result || result.ok !== false) rememberEcho(offer, "ignore");
    return result;
  })));
  row.append(button("Delay", () => act(() => {
    const result = resolveOffer(state, offer.id, "delay");
    if (!result || result.ok !== false) rememberEcho(offer, "delay");
    return result;
  }), { disabled: Boolean(offer.delayed) }));
  card.append(row);
  wrap.append(card);
  wrap.append(button("Back to the map", () => go("map"), { quiet: true }));
  return wrap;
}

function choiceBlock(title, text) {
  const node = el("article", "");
  node.append(el("strong", "", title), el("p", "", text));
  return node;
}

function strategyView() {
  const wrap = el("section");
  wrap.append(el("h2", "", "Market direction"));
  const current = policyById(state.policy);
  wrap.append(el("p", "", current ? `Active: ${current.name}. ${current.pros} ${current.cons}` : "No direction. Pick one. The Market changes when you do."));
  const grid = el("div", "policies");
  for (const policy of POLICIES) {
    const card = el("article", policy.id === state.policy ? "card here" : "card");
    card.append(el("h3", "", policy.name));
    card.append(el("p", "plus", policy.pros));
    card.append(el("p", "minus", policy.cons));
    card.append(button(policy.id === state.policy ? "Active" : "Set this direction", () => act(() => setPolicy(state, policy.id)), {
      disabled: policy.id === state.policy,
    }));
    grid.append(card);
  }
  wrap.append(grid);
  wrap.append(decisionBlock());
  wrap.append(button("Back to the map", () => go("map"), { quiet: true }));
  return wrap;
}

function decisionBlock() {
  const card = el("article", "card");
  card.append(el("h3", "", "Decision history"));
  const rows = state.decisions || [];
  if (!rows.length) card.append(el("p", "", "No direction or notice has been chosen yet."));
  for (const row of rows) card.append(el("p", "", `Day ${row.day} — ${row.text}`));
  return card;
}

function newspaper() {
  const card = el("article", "card paper-news");
  card.append(el("p", "kicker", "City paper"));
  card.append(el("h3", "", state.lastDay ? closeTitle() : (state.city?.paper || "The city is in motion")));
  const spec = PRESSURES.find((item) => item.id === state.city?.pressure?.id);
  card.append(el("p", "", spec ? spec.line : "The city is already asking for something."));
  card.append(el("p", "quiet", `${state.city.pressure.name} · ${pressureTone(state)}.`));
  return card;
}

function rivalsView() {
  const wrap = el("section");
  wrap.append(el("h2", "", "Rivals"));
  wrap.append(el("p", "", "They want things. They move slowly. The pressure stays on the board."));
  if (state.policy === "growth") wrap.append(el("p", "minus", "Growth Focus: the harbor has marked the push."));
  for (const faction of FACTIONS) {
    const card = el("article", `card dossier threat-${(faction.threat || "low").toLowerCase()} crest-${faction.crest || "anchor"}`);
    const home = DISTRICTS.find((district) => district.id === faction.district);
    const live = state.city?.rivals?.[faction.id];
    const ambition = RIVAL_AMBITIONS[faction.id];
    const progress = live?.progress ?? faction.influence;
    const base = live?.base ?? faction.influence;
    const lead = el("div", "dossier-lead");
    lead.append(crestMark(faction));
    const identity = el("div", "");
    identity.append(el("h3", "", faction.name));
    identity.append(el("p", "motto", faction.motto || faction.presence));
    identity.append(el("p", "tagline", faction.tagline || faction.presence));
    identity.append(el("p", "quiet", faction.colors || ""));
    identity.append(el("p", "", faction.summary || faction.activity));
    const presence = el("div", "presence");
    const fill = el("span");
    fill.style.width = `${Math.max(8, Math.min(100, progress))}%`;
    presence.append(fill);
    identity.append(presence);
    lead.append(identity);
    card.append(lead);
    card.append(line("Goal", ambition?.goal || faction.presence));
    card.append(line("Recent progress", progress > base ? `Was ${base}%. Now ${progress}%.` : `Holding at ${progress}%.`));
    card.append(line("Current activity", live?.activity || faction.activity));
    card.append(line("Future direction", ambition?.direction || faction.presence));
    card.append(line("District presence", `${home ? home.name : faction.district}. ${faction.presence}.`));
    card.append(line("Threat rating", `${faction.threat}.`));
    card.append(el("p", "", "Recent actions"));
    for (const action of faction.actions) card.append(el("p", "", action));
    const log = (state.rivalLog || []).filter((row) => row.name === faction.name || (faction.id === "dock" && row.name === "Dock Syndicate"));
    if (log.length) {
      card.append(el("p", "", "From the city's stories"));
      for (const row of log.slice(0, 4)) card.append(el("p", "", `Day ${row.day} — ${row.text}`));
    }
    wrap.append(card);
  }
  wrap.append(button("Back to the map", () => go("map"), { quiet: true }));
  return wrap;
}

function crestMark(faction) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 72 72");
  svg.setAttribute("class", "crest");
  svg.setAttribute("aria-hidden", "true");
  const ink = faction.crest === "house" ? "var(--crest-house)" : faction.crest === "bars" ? "var(--crest-bars)" : "var(--crest-anchor)";
  const ns = "http://www.w3.org/2000/svg";
  const add = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    svg.append(node);
  };
  add("circle", { cx: "36", cy: "36", r: "30", fill: "var(--crest-fill)", stroke: ink, "stroke-width": "3" });
  if (faction.crest === "house") {
    add("polygon", { points: "36,16 16,36 56,36", fill: ink });
    add("rect", { x: "26", y: "36", width: "20", height: "16", fill: ink });
  } else if (faction.crest === "bars") {
    add("rect", { x: "18", y: "22", width: "8", height: "28", fill: ink });
    add("rect", { x: "32", y: "22", width: "8", height: "28", fill: ink });
    add("rect", { x: "46", y: "22", width: "8", height: "28", fill: ink });
  } else {
    add("circle", { cx: "36", cy: "24", r: "6", fill: "none", stroke: ink, "stroke-width": "3" });
    add("line", { x1: "36", y1: "30", x2: "36", y2: "52", stroke: ink, "stroke-width": "3" });
    add("path", { d: "M24 44c4 8 8 8 12 8s8 0 12-8", fill: "none", stroke: ink, "stroke-width": "3" });
  }
  return svg;
}

function businessView() {
  const wrap = el("section");
  wrap.append(el("h2", "", "Businesses"));
  const def = BUSINESSES[selected];
  const biz = state.businesses[selected];
  const focus = el("article", "card");
  focus.append(el("h3", "", placeName(selected)));
  focus.append(el("p", "quiet", `On the books: ${def.name}. Market District.`));
  focus.append(el("p", "", biz.owned ? `Owned · level ${biz.level}` : "For sale"));
  const take = businessRevenue(def, Math.max(biz.level, 1));
  focus.append(el("p", "", `Revenue: ${plain(take)} a day before expenses of ${plain(def.expenses)}.`));
  if (state.city?.echo?.district === "market") focus.append(el("p", "", state.city.echo.street));
  focus.append(el("p", "", `${INFLUENCE_LINE} While you own a lot, closing the day adds 1 influence. The charter asks for 90.`));
  focus.append(el("p", "", `${STANDING_LINE} That same day adds 1 standing. The charter asks for 50.`));
  focus.append(el("p", "", `Growth: ${biz.owned ? `level ${biz.level}.` : "Buy it to start the block."} Further city lots wait on District Control.`));
  if (!biz.owned) focus.append(priceLines(def.cost));
  const row = el("div", "actions");
  if (!biz.owned) row.append(button(`Buy ${placeName(selected)} · ${plain(def.cost)}`, () => act(() => buyBusiness(state, selected)), { primary: true }));
  else if (biz.level < 2 && !state.lastDay) {
    focus.append(el("p", "", "Close the day before you upgrade. Closing the day is how this lot pays you."));
    row.append(button("Back to the desk", () => go("map"), { primary: true }));
    row.append(button(`Upgrade ${placeName(selected)} · ${plain(upgradeCost(state, selected))}`, () => act(() => upgradeBusiness(state, selected)), { quiet: true }));
  } else if (biz.level < 2) row.append(button(`Upgrade ${placeName(selected)} · ${plain(upgradeCost(state, selected))}`, () => act(() => upgradeBusiness(state, selected))));
  focus.append(row);
  wrap.append(focus);
  const list = el("div", "grid");
  for (const id of BUSINESS_ORDER) {
    const card = el("article", "card");
    card.append(el("h3", "", placeName(id)));
    card.append(el("p", "", state.businesses[id].owned ? "On your map" : "For sale"));
    if (!state.businesses[id].owned) card.append(priceLines(BUSINESSES[id].cost));
    card.append(button("Review Details", () => { selected = id; draw(); }, { aria: `Review ${placeName(id)}` }));
    list.append(card);
  }
  wrap.append(list);
  return wrap;
}

function crewView() {
  const wrap = el("section");
  wrap.append(el("h2", "", "Crew"));
  const card = el("article", "card");
  if (!state.manager) {
    card.append(el("p", "", "The desk is empty."));
    card.append(button(`Hire a manager · ${plain(MANAGER.hireCost)}`, () => act(() => hireManager(state)), { primary: true }));
  } else {
    card.append(el("p", "", `Manager level ${state.manager.level}. Wage ${plain(MANAGER.wage)} a day.`));
    card.append(el("p", "", `Today's bonus if assigned: ${money(managerBonus(state) || MANAGER.bonusByLevel[state.manager.level])}.`));
    const pick = document.createElement("select");
    pick.append(new Option("Unassigned", ""));
    for (const id of BUSINESS_ORDER) {
      if (state.businesses[id].owned) pick.append(new Option(placeName(id), id));
    }
    pick.value = state.manager.assigned || "";
    pick.addEventListener("change", () => act(() => assignManager(state, pick.value)));
    card.append(pick);
    if (state.manager.level < 3) {
      card.append(button(`Level up · ${plain(MANAGER.trainCost[state.manager.level])}`, () => act(() => trainManager(state))));
    }
  }
  wrap.append(card);
  return wrap;
}

function walletView() {
  const wrap = el("section");
  wrap.append(el("h2", "", "Wallet"));
  wrap.append(el("p", "lead", plain(state.wallet)));
  const stats = el("div", "stats");
  stats.append(stat("Lifetime in", plain(state.totals.revenue)));
  stats.append(stat("Lifetime out", plain(state.totals.expenses)));
  stats.append(stat("Lifetime net", money(state.totals.profit)));
  wrap.append(stats);
  for (const day of state.ledger.slice(0, 7)) {
    const card = el("article", "card");
    card.append(el("h3", "", `Day ${day.day} · ${money(day.net)}`));
    for (const line of day.lines) card.append(el("p", line.amount < 0 ? "minus" : "plus", `${line.label} ${money(line.amount)}`));
    wrap.append(card);
  }
  if (!state.ledger.length) wrap.append(el("p", "", "No day has closed."));
  return wrap;
}

function stat(label, value) {
  const node = el("article", "card");
  node.append(el("span", "", label), el("strong", "", value));
  return node;
}

function settingsView() {
  const wrap = el("section", "settings");
  wrap.append(el("h2", "", "Settings"));
  const appearance = el("section", "card");
  appearance.append(el("h3", "", "Appearance"));
  appearance.append(el("p", "kicker", "Theme"));
  appearance.append(el("p", "", "This choice stays in the browser. Save, load, and a new empire leave it in place. It changes immediately."));
  const list = el("div", "theme-list");
  const active = currentTheme();
  for (const theme of THEMES) {
    const card = el("article", "theme-card");
    const node = button(theme.name, () => {
      applyTheme(theme.id);
      draw();
    });
    node.classList.add("theme-option");
    node.setAttribute("aria-pressed", theme.id === active ? "true" : "false");
    card.append(node);
    card.append(el("p", "quiet", theme.id === active ? `${theme.line} In use.` : theme.line));
    list.append(card);
  }
  appearance.append(list);
  wrap.append(appearance);
  wrap.append(button(settingsFrom === "menu" ? "Back" : "Back to the map", () => go(settingsFrom === "menu" ? "menu" : "map")));
  return wrap;
}

function saveView() {
  const wrap = el("section");
  wrap.append(el("h2", "", "Save"));
  wrap.append(el("p", "", "One city stays in this browser. Save writes it and keeps the previous readable book as a backup. Load reads the current book, or the backup if the current book cannot be read. Reset clears both."));
  const row = el("div", "actions");
  row.append(button("Save", () => {
    const result = saveGame(state);
    flash(result.ok ? "Book saved." : result.reason);
  }, { primary: true }));
  row.append(button("Load", () => {
    const loaded = loadGame();
    if (!loaded.ok) return flash(loaded.reason);
    state = loaded.state;
    flash(loaded.restoredFromBackup ? "The current book could not be read. The backup book was restored." : "Book loaded.");
  }));
  const books = inspectSaves();
  if (!books.primary.state && books.backup.state) {
    row.append(button("Restore Backup", () => {
      const restored = restoreBackup();
      if (!restored.ok) return flash(restored.reason);
      state = restored.state;
      flash("Backup book restored.");
    }));
  }
  row.append(button("Reset", () => {
    if (!window.confirm("Clear the city and its backup? This cannot be undone.")) return;
    state = resetGame();
    go("menu");
    flash("The book is clear. Continue is off until you start again.");
  }, { danger: true }));
  wrap.append(row);
  return wrap;
}

function eventView() {
  const wrap = el("section");
  wrap.append(el("h2", "", "Warehouse theft"));
  const card = el("article", "card urgent");
  const autoCost = theftAmount(state, 400);
  const managerCost = theftAmount(state, 100);
  card.append(el("p", "kicker", "Critical"));
  card.append(el("p", "", "Someone is in the dock. This is a desk choice. There is no scene."));
  const choices = el("div", "choices");
  choices.append(choiceBlock("Auto resolve", `${money(-autoCost)}. Heat +4.`));
  choices.append(choiceBlock("Send manager", `${money(-managerCost)}. Heat +2. Needs a manager.`));
  choices.append(choiceBlock("Handle personally", "No cash. Heat +1. A little standing and influence. Text only."));
  card.append(choices);
  const row = el("div", "actions");
  row.append(button("Auto resolve", () => act(() => chooseEvent(state, "auto"))));
  row.append(button("Send manager", () => act(() => chooseEvent(state, "manager")), { disabled: !state.manager }));
  row.append(button("Handle personally", () => act(() => chooseEvent(state, "personal")), { primary: true }));
  card.append(row);
  wrap.append(card);
  wrap.append(button("See it on the map", () => go("map")));
  return wrap;
}

draw();
