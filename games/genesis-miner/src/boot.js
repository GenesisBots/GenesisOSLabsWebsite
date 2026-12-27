import { loadSprites } from "./assets.js";
import { ANCIENT_PACK, MILESTONES, findsText, oreDiscoveryNotice } from "./discoveries.js";
import { draw, MINE_ROWS, SURFACE_ROWS, VIEW_COLS } from "./render.js?v=landscape-fit-20261226";
import { inspectClaim, restoreBackup, writeSave } from "./save.js";
import {
  BAR_ORE, BENCH_SILVER, BOUND_BARS, BOUND_CAP, COPPER_PICK_COPPER, GOLD_PICK_GOLD, LAMP_COPPER, PICKS, PLATE_BARS, SIGNAL_GOLD, SMELT_QUEUE, SMELTER_COPPER, SMELTER_SILVER, STOREHOUSE_COPPER, WORKS_BARS, activeCamp, advanceSeal, advanceWorks, archiveEntries, bankOre, buildArchive, buildCopperLantern, buildPickaxeBench, buildSignalPost, buildSmelter, buildStorehouse, archiveGoal, campStatus, collectFirstGcoin, connectionStrip, copperGoal, craftCards, craftCopperPick, cutMapFocus, silverPickGoal, storehouseGoal, craftGoldPick, createGame, currentLamp, currentObjective, currentPick, dig, fastTravel, firstGcoinHeld, firstGcoinStatus, fitBoundSack, hasUnknownMaterial, lanternStep, mapMarkers, missionAct, missionBoard, move, openMysteries, openShaft, ownedMaps, packView, pullSmelter, signalStep, queueSmelt, regionState, restoreGame, returnToCamp, returnToPlace, sackCap, sackCount, setDeepCamp, setPlate, shaftFloor, shownDepth, smeltView, snapshot,
} from "./sim.js?v=gcoin-option2-20261223";
import { generateMine, generateRegion, generateUnder, generateWorks, MINE_COLS, MINE_ROWS as CHAMBER_MINE_ROWS, REGION_COLS, REGION_ROWS, UNDER_COLS, UNDER_ROWS, WORKS_COLS, WORKS_ROWS } from "./region.js";
import { COLS, DEEP_CAMP_DEPTH, DOOR_COL, DOOR_ROW, MAX_DEPTH, START_COL } from "./world.js";

const root = document.querySelector("#miner");
const canvas = document.querySelector("#shaft");
const ctx = canvas.getContext("2d");
const sprites = loadSprites(new URL("../Art/Sprites/", import.meta.url).href);
let game = createGame("gm-001");
let playing = false;
let saveLine = "";
let saveOk = true;
let confirming = false;
const feed = [];
let feedPrimed = false;

const actions = {
  left: () => move(game, "left"),
  right: () => move(game, "right"),
  climb: () => move(game, "up"),
  down: () => move(game, "down"),
  dig: () => dig(game),
  travel: () => fastTravel(game),
  bank: () => bankOre(game),
  storehouse: () => buildStorehouse(game),
  bench: () => buildPickaxeBench(game),
  "copper-pick": () => craftCopperPick(game),
  lantern: () => buildCopperLantern(game),
  "gold-pick": () => craftGoldPick(game),
  signal: () => buildSignalPost(game),
  archive: () => buildArchive(game),
  gcoin: () => collectFirstGcoin(game),
  smelter: () => buildSmelter(game),
  "smelt-copper": () => queueSmelt(game, "copper"),
  "smelt-silver": () => queueSmelt(game, "silver"),
  "smelt-gold": () => queueSmelt(game, "gold"),
  bound: () => fitBoundSack(game),
  plate: () => setPlate(game),
  camp: () => setDeepCamp(game),
  return: () => returnToCamp(game),
  shaft: () => openShaft(game),
};

function feedHistory(state) {
  const items = [];
  for (const ore of ["copper", "silver", "gold"]) {
    if (state.discoveries.ores[ore]) items.push({ kind: `ore-${ore}`, text: oreDiscoveryNotice(ore) });
  }
  for (const item of MILESTONES) {
    if (item.notice && state.discoveries.milestones.includes(item.id)) items.push({ kind: "depth", text: item.notice });
  }
  if (state.camp || state.deepCamp) items.push({ kind: "camp", text: campStatus(state) });
  if (state.discoveries.found.includes(ANCIENT_PACK)) {
    items.push({ kind: "shaft", text: "Ancient Mining Pack Discovered. Capacity Increased +10%." });
  }
  if (state.storehouse) items.push({ kind: "camp", text: "Storehouse built. The Claim Deep Camp desk and your active camp can take the sack." });
  const pick = currentPick(state);
  if (pick === "copper") items.push({ kind: "camp", text: "Copper pick forged. Copper breaks in one hit." });
  if (pick === "silver") items.push({ kind: "camp", text: "Silver pick forged. Stone takes one hit." });
  if (pick === "gold") items.push({ kind: "camp", text: "Gold pick forged. Gold takes two hits." });
  if (state.smelter) items.push({ kind: "camp", text: "Smelter built. Three ore becomes one bar." });
  else if (state.blueprint) items.push({ kind: "camp", text: "Ancient Smelter Blueprint. Ore becomes bars at camp. The smelter is not standing yet." });
  if (state.boundSack) items.push({ kind: "camp", text: "Bound sack fitted. The sack holds 12." });
  if (state.readWorked && state.readWorks && state.readNotch) items.push({ kind: "depth", text: "BETA EXPLORATION COMPLETE. The three ancient cuts have been read. The Deep Cut remains sealed." });
  else if (state.lamp === "founder" && state.cutSeen) items.push({ kind: "depth", text: "Read the old cuts with the lantern. The Deep Cut stays shut." });
  if (state.cutSeen) items.push({ kind: "depth", text: "The Deep Cut is shut. The mountain goes on." });
  else if (state.lightSeen) items.push({ kind: "depth", text: "A light under the lid. Nothing tends it." });
  else if (state.lidCut) items.push({ kind: "depth", text: "The lid gave. Depth 144 was a cover." });
  else if (state.sealOpen) items.push({ kind: "depth", text: "The seal gave. Something below is still lit. The way down stays shut." });
  if (state.lamp === "founder") items.push({ kind: "camp", text: "Founder's Lantern. The old cuts will read." });
  else if (state.founderPick) items.push({ kind: "camp", text: "The Founder's Pick. It was left in the cradle." });
  if (state.worksPhase === "open") items.push({ kind: "depth", text: "The Works open. The threshold is crossed." });
  else if (state.plate) items.push({ kind: "camp", text: "Smelted plate set into the camp log. The Works stay shut." });
  if (state.signalPost) items.push({ kind: "camp", text: "Signal Post built. The Ancient Signal has a station." });
  if (state.archive) {
    items.push({
      kind: "camp",
      text: state.doorPhase === "open"
        ? "First GCoin used. The door took the coin."
        : !firstGcoinHeld(state)
          ? "First GCoin discovered. Take it at the Archive."
          : state.signalPost
            ? "First GCoin collected. The station is lit."
            : "First GCoin collected. The station is dark. The door stays shut.",
    });
  }
  if (state.goldPocket && !state.signalPost) items.push({ kind: "camp", text: "A gold pocket answers in the west wall, around depth 128." });
  if (state.doorPhase === "open") items.push({ kind: "depth", text: "The Crystal Chamber lies beyond the mine." });
  else if (state.signalPost && state.doorSeen && firstGcoinHeld(state)) items.push({ kind: "depth", text: "The station is lit. The door can take the first GCoin." });
  else if (state.archive && state.doorSeen && !firstGcoinHeld(state)) items.push({ kind: "depth", text: "The first GCoin is named. Take it at the Archive." });
  else if (state.archive && state.doorSeen) items.push({ kind: "depth", text: "The first GCoin is held. The Signal Post is dark." });
  else if (state.doorSeen) items.push({ kind: "depth", text: "A sealed door. The recess is empty." });
  return items;
}

function syncFeed() {
  const next = feedHistory(game);
  if (!feedPrimed) {
    feed.push(...[...next].reverse().map((item) => ({ ...item, fresh: false })));
    feedPrimed = true;
    return;
  }
  const known = new Set(feed.map((item) => item.text));
  const added = next.filter((item) => !known.has(item.text));
  if (!added.length) return;
  for (const item of feed) item.fresh = false;
  for (const item of added.reverse()) feed.unshift({ ...item, fresh: true });
  if (feed.length > 16) feed.length = 16;
}

function renderFeed() {
  const list = document.querySelector("#feed");
  if (!list) return;
  list.replaceChildren();
  if (!feed.length) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "The log is quiet.";
    list.append(empty);
    return;
  }
  for (const item of feed) {
    const row = document.createElement("li");
    row.className = item.fresh ? `${item.kind} fresh` : item.kind;
    row.textContent = item.text;
    list.append(row);
  }
}

function depthStamp(state) {
  const depth = shownDepth(state);
  return depth > 0 ? `Depth ${depth}` : "Surface";
}

function persist() {
  if (!playing) return;
  const result = writeSave(localStorage, snapshot(game));
  saveOk = result.ok;
  saveLine = result.ok
    ? `Saved. ${depthStamp(game)}. Last saved ${formatWhen(result.savedAt)}.`
    : (result.reason || "The claim was not stored. The last good claim is still in this browser.");
  paint();
}

function isShortLandscape() {
  return window.matchMedia("(orientation: landscape) and (max-height: 520px)").matches;
}

function bezelContentBox(bezel) {
  if (!bezel) {
    return { width: canvas.width, height: canvas.height, top: 0, left: 0 };
  }
  const style = getComputedStyle(bezel);
  const padLeft = parseFloat(style.paddingLeft) || 0;
  const padRight = parseFloat(style.paddingRight) || 0;
  const padTop = parseFloat(style.paddingTop) || 0;
  const padBottom = parseFloat(style.paddingBottom) || 0;
  const borderLeft = parseFloat(style.borderLeftWidth) || 0;
  const borderTop = parseFloat(style.borderTopWidth) || 0;
  const rect = bezel.getBoundingClientRect();
  return {
    width: Math.max(0, bezel.clientWidth - padLeft - padRight),
    height: Math.max(0, bezel.clientHeight - padTop - padBottom),
    top: rect.top + borderTop + padTop,
    left: rect.left + borderLeft + padLeft,
  };
}

function landscapeShaftLimit() {
  if (!isShortLandscape()) return parseFloat(getComputedStyle(canvas).maxHeight);
  const box = bezelContentBox(canvas.parentElement);
  const viewport = window.visualViewport;
  const viewBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
  const visible = Math.max(0, viewBottom - box.top);
  const innerHeight = box.height > 0 ? box.height : visible;
  return Math.max(32, Math.min(innerHeight, visible));
}

function fitShaft() {
  const atSurface = game.player.row === 0;
  const rows = atSurface ? SURFACE_ROWS : MINE_ROWS;
  const width = VIEW_COLS * 32;
  const height = rows * 32;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const bezel = canvas.parentElement;
  const shortLandscape = isShortLandscape();
  const box = bezelContentBox(bezel);
  const padStyle = bezel ? getComputedStyle(bezel) : null;
  const pad = padStyle ? (parseFloat(padStyle.paddingLeft) || 0) + (parseFloat(padStyle.paddingRight) || 0) : 0;
  const maxWidth = shortLandscape
    ? Math.max(32, box.width)
    : Math.max(160, (bezel?.clientWidth || canvas.width) - pad);
  const limit = landscapeShaftLimit();
  let scale = maxWidth / canvas.width;
  if (Number.isFinite(limit) && limit > 0) scale = Math.min(scale, limit / canvas.height);
  if (scale >= 1) scale = Math.floor(scale);
  let cssWidth = Math.max(32, Math.round(canvas.width * scale));
  let cssHeight = Math.max(32, Math.round(canvas.height * (cssWidth / canvas.width)));
  if (shortLandscape) {
    if (cssWidth > maxWidth) {
      cssWidth = Math.max(32, Math.floor(maxWidth));
      cssHeight = Math.max(32, Math.round(canvas.height * (cssWidth / canvas.width)));
    }
    if (Number.isFinite(limit) && cssHeight > limit) {
      cssHeight = Math.max(32, Math.floor(limit));
      cssWidth = Math.max(32, Math.round(canvas.width * (cssHeight / canvas.height)));
    }
  }
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  canvas.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
}

function paint() {
  if (!playing) return;
  pullSmelter(game);
  fitShaft();
  draw(ctx, game, sprites);
  syncFeed();
  renderFeed();
  const text = (id, value) => {
    const node = document.querySelector(id);
    if (node) node.textContent = value;
  };
  text("#notice", game.notice);
  paintDiscoveryNote();
  paintNow();
  const region = regionState(game);
  text("#region-name", region.name);
  text("#region-exit", `${region.description} ${region.exit}`);
  const depthLabel = game.inUnder ? `${shownDepth(game)}` : game.inWorks || game.inRoom ? region.name : `${shownDepth(game)}`;
  text("#depth", depthLabel);
  text("#carry-depth", depthLabel);
  text("#carry-sack", `${sackCount(game.sack)}/${sackCap(game)}`);
  const bankedHere = [];
  bankedHere.push(`${game.bank.copper || 0} copper`);
  if (game.discoveries?.ores?.silver) bankedHere.push(`${game.bank.silver || 0} silver`);
  if (game.discoveries?.ores?.gold) bankedHere.push(`${game.bank.gold || 0} gold`);
  if (game.smelter) {
    const bars = (n, name) => `${n} ${name} ${n === 1 ? "bar" : "bars"}`;
    bankedHere.push(bars(game.bank.copperBar || 0, "copper"));
    bankedHere.push(bars(game.bank.silverBar || 0, "silver"));
    bankedHere.push(bars(game.bank.goldBar || 0, "gold"));
  }
  text("#carry-bank", bankedHere.join(" · "));
  const lampHud = currentLamp(game) === "founder" ? "Founder's Lantern" : currentLamp(game) === "copper" ? "Copper lantern" : "Starter lamp";
  text("#hud-pick", PICKS[currentPick(game)]?.name || "Starter pick");
  text("#hud-lamp", lampHud);
  text("#ground", region.name);
  text("#best", `${Math.max(game.bestDepth, game.underBest || 0)}`);
  text("#runs", `${game.runs}`);
  text("#sack", `${sackCount(game.sack)}/${sackCap(game)}`);
  text("#copper", `${game.sack.copper} in sack · ${game.bank.copper} banked`);
  text("#silver", `${game.sack.silver} in sack · ${game.bank.silver} banked`);
  text("#gold", `${game.sack.gold} in sack · ${game.bank.gold} banked`);
  text("#camp-at", campStatus(game));
  text("#hud-camp", campStatus(game));
  text("#floor", `${shaftFloor(game)}`);
  const pack = game.discoveries.found.includes(ANCIENT_PACK);
  text("#backpack", pack ? `${sackCap(game)} · +10%` : `${sackCap(game)}`);
  text("#pack", pack ? "Found · Capacity +10%" : "Deep below");
  text("#finds", findsText(game));
  const bankedCopper = game.bank.copper || 0;
  const shownCopper = game.storehouse ? STOREHOUSE_COPPER : Math.min(bankedCopper, STOREHOUSE_COPPER);
  text("#storehouse-cost", game.storehouse
    ? "Deposited ore stays in the bank until you spend it. Press B at Surface Camp. After the Storehouse, B also deposits on the Claim Deep Camp desk and on your active camp."
    : `${STOREHOUSE_COPPER} copper. More than one full sack. Discover silver, then build it at Surface Camp.`);
  text("#storehouse-progress", game.storehouse
    ? `Standing. ${STOREHOUSE_COPPER} copper spent.`
    : `${shownCopper} / ${STOREHOUSE_COPPER} copper banked`);
  const meter = document.querySelector("#storehouse-meter");
  if (meter) meter.style.width = `${Math.round((shownCopper / STOREHOUSE_COPPER) * 100)}%`;
  const build = document.querySelector("#storehouse-build");
  if (build) {
    const step = storehouseAction();
    build.textContent = game.storehouse ? "Storehouse standing" : step.label;
    build.disabled = game.storehouse === true || step.disabled === true;
    build.dataset.act = game.storehouse ? "storehouse" : (step.act || "");
  }
  document.querySelector("#storehouse")?.classList.toggle("built", game.storehouse === true);
  const bankedSilver = game.bank.silver || 0;
  const pick = currentPick(game);
  const silverOwned = pick === "silver" || pick === "gold";
  const shownSilver = silverOwned ? BENCH_SILVER : Math.min(bankedSilver, BENCH_SILVER);
  text("#bench-cost", silverOwned
    ? "Stone takes one hit."
    : `${BENCH_SILVER} silver. Stone takes one hit. Reach depth 96.`);
  text("#bench-progress", silverOwned
    ? `Standing. ${BENCH_SILVER} silver spent.`
    : `${shownSilver} / ${BENCH_SILVER} silver banked`);
  const benchMeter = document.querySelector("#bench-meter");
  if (benchMeter) benchMeter.style.width = `${Math.round((shownSilver / BENCH_SILVER) * 100)}%`;
  const benchButton = document.querySelector("#bench-build");
  if (benchButton) {
    const step = silverAction();
    benchButton.textContent = silverOwned ? "Silver pick in hand" : step.label;
    benchButton.disabled = silverOwned || step.disabled === true;
    benchButton.dataset.act = silverOwned ? "bench" : (step.act || "");
  }
  document.querySelector("#bench")?.classList.toggle("built", silverOwned);
  text("#pick-name", PICKS[pick].name);
  text("#pick-cost", pick === "starter"
    ? `${COPPER_PICK_COPPER} copper. Reach depth 32. Copper breaks in one hit.`
    : pick === "copper"
      ? "Copper breaks in one hit. Silver is next."
      : pick === "silver"
        ? "Stone takes one hit. Gold takes four hits."
        : "Gold takes two hits.");
  const copperButton = document.querySelector("#copper-pick");
  if (copperButton) {
    const step = copperAction();
    copperButton.textContent = pick === "starter" ? step.label : "Copper pick forged";
    copperButton.disabled = pick !== "starter" || step.disabled === true;
    copperButton.dataset.act = pick === "starter" ? (step.act || "") : "copper-pick";
  }
  const goldButton = document.querySelector("#gold-pick");
  if (goldButton) {
    goldButton.textContent = pick === "gold" ? "Gold pick in hand" : "Forge gold pick";
    goldButton.disabled = pick === "gold";
  }
  const blueprintNote = document.querySelector("#blueprint-note");
  if (blueprintNote) {
    blueprintNote.textContent = game.smelter
      ? "The smelter is standing. Three ore becomes one bar."
      : game.blueprint
        ? "Build the smelter at camp. 8 copper and 4 silver. Three ore becomes one bar."
        : "Still in the forge. Ore becomes bars. The smelter is not built yet.";
  }
  const blueprintCard = document.querySelector("#blueprint");
  blueprintCard?.classList.toggle("built", game.blueprint === true);
  blueprintCard?.classList.toggle("locked", game.blueprint !== true);
  const bankedGold = game.bank.gold || 0;
  const shownGold = game.signalPost ? SIGNAL_GOLD : Math.min(bankedGold, SIGNAL_GOLD);
  text("#signal-cost", game.signalPost
    ? "The Ancient Signal has a station."
    : game.archive
      ? `${SIGNAL_GOLD} gold. A gold pocket answers in the west wall, depths 122–131. The pocket holds eight gold.`
      : `${SIGNAL_GOLD} gold. A station for the Ancient Signal.`);
  text("#signal-progress", game.signalPost
    ? `Standing. ${SIGNAL_GOLD} gold spent.`
    : `${shownGold} / ${SIGNAL_GOLD} gold banked`);
  const signalMeter = document.querySelector("#signal-meter");
  if (signalMeter) signalMeter.style.width = `${Math.round((shownGold / SIGNAL_GOLD) * 100)}%`;
  const signalButton = document.querySelector("#signal-build");
  if (signalButton) {
    const step = signalStep(game);
    signalButton.textContent = step.label;
    signalButton.disabled = step.disabled === true;
    signalButton.dataset.act = step.act || "";
  }
  const signalCard = document.querySelector("#signal");
  signalCard?.classList.toggle("built", game.signalPost === true);
  signalCard?.classList.toggle("locked", game.signalPost !== true && !silverOwned);
  const material = hasUnknownMaterial(game);
  const archiveShown = game.archive || material ? 1 : 0;
  const clueCount = ["worked-mark", "signal-mark"].filter((id) => game.discoveries.milestones.includes(id)).length;
  text("#archive-cost", game.doorPhase === "open"
    ? "The first GCoin opened the Ancient Door."
    : game.doorPhase === "fit" || game.doorPhase === "opening"
      ? "The first GCoin is in the door."
      : game.archive && !firstGcoinHeld(game)
        ? "First GCoin discovered. Take it at the Archive."
        : game.archive && game.signalPost
          ? "First GCoin collected. The station is lit. The door can take the coin."
          : game.archive
            ? "First GCoin collected. A gold pocket answers in the west wall, around depth 128."
        : material
          ? "Unknown Material at depth 144. The archive can name it."
          : clueCount >= 2
            ? "Two marks. They point toward a signal. The station is not built."
            : clueCount === 1
              ? "A worked mark. Someone cut this stone before you."
              : "Unknown Material at depth 144. Raise the Archive at Surface Camp. The door stays shut.");
  text("#archive-progress", game.doorPhase === "open"
    ? "A region lies beyond the mine."
    : game.archive
      ? `First GCoin: ${firstGcoinStatus(game)}. ${game.signalPost ? "The station is lit." : "The station is still dark."}`
      : material
        ? `${archiveShown} / 1 Unknown Material`
        : `${clueCount} / 2 marks`);
  const archiveMeter = document.querySelector("#archive-meter");
  if (archiveMeter) archiveMeter.style.width = `${material || game.archive ? archiveShown * 100 : clueCount * 50}%`;
  const archiveButton = document.querySelector("#archive-build");
  if (archiveButton) {
    const step = archiveAction();
    archiveButton.textContent = step.label;
    archiveButton.disabled = step.disabled === true;
    archiveButton.dataset.act = step.act || "";
  }
  const archiveCard = document.querySelector("#archive");
  archiveCard?.classList.toggle("built", game.archive === true);
  archiveCard?.classList.toggle("locked", game.archive !== true && !material && clueCount === 0);
  const queued = game.smelterQueue?.length || 0;
  const copperBars = game.bank.copperBar || 0;
  const silverBars = game.bank.silverBar || 0;
  const goldBars = game.bank.goldBar || 0;
  const job = game.smelterQueue?.[0];
  text("#smelter-cost", game.smelter
    ? "Three banked ore become one bar. Press Smelt. The bar lands in the bank after two seconds."
    : game.blueprint
      ? `${SMELTER_COPPER} copper and ${SMELTER_SILVER} silver. Three ore becomes one bar. Build it here.`
      : "Still in the forge. Three ore becomes one bar, once the blueprint is home.");
  text("#smelter-progress", game.smelter
    ? (job ? `Smelting ${job.ore}. Queue ${queued} of ${SMELT_QUEUE}.` : `Idle. Bank 3 ore, then press Smelt. Queue 0 of ${SMELT_QUEUE}.`)
    : game.blueprint
      ? `${Math.min(game.bank.copper || 0, SMELTER_COPPER)} / ${SMELTER_COPPER} copper, ${Math.min(game.bank.silver || 0, SMELTER_SILVER)} / ${SMELTER_SILVER} silver`
      : "Waiting on the blueprint.");
  const smelterMeter = document.querySelector("#smelter-meter");
  if (smelterMeter) smelterMeter.style.width = `${game.smelter ? Math.round((queued / SMELT_QUEUE) * 100) : 0}%`;
  const smelterButton = document.querySelector("#smelter-build");
  if (smelterButton) {
    smelterButton.textContent = game.smelter ? "Smelter standing" : game.blueprint ? "Build Smelter" : "Locked";
    smelterButton.disabled = game.smelter === true || game.blueprint !== true;
  }
  const laterSmelt = smeltView(game);
  for (const ore of ["copper", "silver", "gold"]) {
    const button = document.querySelector(`#smelt-${ore}`);
    if (!button) continue;
    if (ore === "gold") {
      const card = laterSmelt.cards?.find((item) => item.ore === "gold");
      button.disabled = laterSmelt.locked === true || card?.button?.disabled !== false;
    } else {
      button.disabled = game.smelter !== true || (game.bank[ore] || 0) < BAR_ORE || queued >= SMELT_QUEUE || !atCamp();
    }
  }
  text("#bar-stock", `${copperBars} copper bars, ${silverBars} silver bars, ${goldBars} gold bars. Bars stay in the bank.`);
  const standing = [];
  if (game.storehouse) standing.push("Storehouse");
  if (game.smelter) standing.push("Smelter");
  if (game.signalPost) standing.push("Signal post");
  if (game.archive) standing.push("Archive");
  if (game.worksPhase === "open") standing.push("Works");
  const lampName = currentLamp(game) === "founder" ? "Founder's Lantern" : currentLamp(game) === "copper" ? "Copper lantern" : "Starter lamp";
  text("#operation-note", `${standing.length ? `${standing.join(", ")} standing.` : "Nothing is built yet."} In hand: ${PICKS[currentPick(game)]?.name || "Starter pick"}, ${lampName}, sack ${sackCap(game)}.`);
  const carrying = sackCount(game.sack) > 0;
  const readingsDue = currentLamp(game) === "founder" && game.cutSeen && !(game.readWorked && game.readWorks && game.readNotch);
  const saveNode = document.querySelector("#save-status");
  if (saveNode) saveNode.classList.toggle("failed", saveLine.length > 0 && !saveOk);
  text("#save-status", saveLine);
  text("#operation-next", readingsDue
    ? missionBoard(game).current.nextAction
    : !game.storehouse
      ? "The storehouse keeps deposited ore. Until it stands, press B at camp."
      : game.smelter
        ? (carrying
          ? "Press B. The sack empties into the bank. Then press Smelt. Three ore become one bar."
          : "Press B when the sack is full. Press Smelt when the bank holds three of one ore. Press M for the survey.")
        : "The storehouse holds ore. The smelter turns three banked ore into one bar, once it is built.");
  text("#survey-note", "Press M. The board on the camp holds the maps you own and the way back.");
  const readLine = [
    game.readWorked ? "Worked mark read." : "Worked mark unread.",
    game.readWorks ? "Works mark read." : "Works mark unread.",
    game.readNotch ? "Notch read." : "Notch unread.",
  ].join(" ");
  text("#survey-readings", currentLamp(game) === "founder"
    ? `${readLine}${game.readWorked && game.readWorks && game.readNotch ? " BETA EXPLORATION COMPLETE. The Deep Cut remains sealed." : game.cutSeen ? " The Deep Cut stays shut." : ""}`
    : "The board is on the camp. It tracks what you have found.");
  text("#bound-cost", game.boundSack
    ? `The sack holds ${sackCap(game)}.`
    : `${BOUND_BARS} copper bars. The sack holds ${BOUND_CAP}.`);
  const boundButton = document.querySelector("#bound-build");
  if (boundButton) {
    boundButton.textContent = game.boundSack ? "Sack fitted" : game.smelter ? "Fit bound sack" : "Locked";
    boundButton.disabled = game.boundSack === true || game.smelter !== true;
  }
  text("#plate-cost", game.worksPhase === "open"
    ? "The plate seated in the Works gate."
    : game.plate
      ? `The plate is in the log. The gate wants it, and ${WORKS_BARS} gold bars. The Works stay shut.`
      : `${PLATE_BARS} silver bars. A plate for the camp log. The Works stay shut.`);
  const plateButton = document.querySelector("#plate-build");
  if (plateButton) {
    plateButton.textContent = game.worksPhase === "open" ? "Plate seated" : game.plate ? "Plate set" : game.smelter ? "Set plate" : "Locked";
    plateButton.disabled = game.plate === true || game.smelter !== true;
  }
  text("#founder-note", game.cutSeen
    ? "In hand. The Deep Cut is shut. The mountain goes on."
    : game.lidCut
      ? "In hand. The lid is open."
      : game.sealOpen
        ? "In hand. The seal answered. Swing the lid."
        : game.founderPick
      ? "In hand. The head matches the marks in the mine."
      : game.worksPhase === "open"
        ? "Left in the first hall."
        : "Still in the Works.");
  const lampNow = currentLamp(game);
  const lampLit = lampNow === "copper" || lampNow === "founder";
  text("#lantern-cost", lampNow === "founder"
    ? "In hand. The old cuts read."
    : lampNow === "copper"
      ? "Lit. Ore shows through one layer of stone."
      : `${LAMP_COPPER} copper. Ore shows through one layer of stone.`);
  const lampButton = document.querySelector("#lantern-build");
  if (lampButton) {
    const step = lanternStep(game);
    lampButton.textContent = step.label;
    lampButton.disabled = step.disabled === true;
    lampButton.dataset.act = step.act || "";
  }
  document.querySelector("#lantern")?.classList.toggle("built", lampLit);
  document.querySelector("#lantern")?.classList.toggle("locked", !lampLit && currentPick(game) === "starter");
  document.querySelector("#founder")?.classList.toggle("built", game.founderPick === true);
  document.querySelector("#founder")?.classList.toggle("locked", game.founderPick !== true);
  document.querySelector("#smelter")?.classList.toggle("built", game.smelter === true);
  document.querySelector("#smelter")?.classList.toggle("locked", game.blueprint !== true && game.smelter !== true);
  document.querySelector("#bound")?.classList.toggle("built", game.boundSack === true);
  document.querySelector("#bound")?.classList.toggle("locked", game.smelter !== true && game.boundSack !== true);
  document.querySelector("#plate")?.classList.toggle("built", game.plate === true);
  document.querySelector("#plate")?.classList.toggle("locked", game.smelter !== true && game.plate !== true);
  armSpeech();
  armDoor();
  armWorks();
  armUnder();
  armSmelter();
  document.querySelectorAll("#milestones li").forEach((item) => {
    if (item.dataset.session) return;
    item.classList.toggle("reached", game.discoveries.milestones.includes(item.dataset.id));
  });
  syncSessionLog();
  paintCraftGuides();
  paintSheet();
}

function paintCraftGuides() {
  const cards = craftCards(game);
  const buttons = {
    copper: "#copper-pick",
    lantern: "#lantern-build",
    storehouse: "#storehouse-build",
    silver: "#bench-build",
    archive: "#archive-build",
    signal: "#signal-build",
    smelter: "#smelter-build",
    sack: "#bound-build",
    plate: "#plate-build",
    gold: "#gold-pick",
  };
  for (const card of cards) {
    const node = document.querySelector(`#${card.id}-guide`);
    const button = document.querySelector(buttons[card.id] || "");
    if (!node) continue;
    const buttonLine = button ? `Button: ${button.textContent.trim()}` : "";
    node.textContent = [card.purpose, card.cost, card.banked, card.missing, card.unlock, card.where, card.status, card.result, buttonLine].filter(Boolean).join("\n");
  }
}

let sheetOpen = false;
let sheetTab = "map";
let sheetMap = "claim";
let pickedMarker = "";
let rewardOpen = false;
let rewardReturnFocus = null;

const REWARD_EMAIL_TEMPLATE = [
  "To: support@genesisoslabs.com",
  "Subject: Genesis Miners Beta GCoin Reward Request",
  "",
  "Hello GenesisOS Labs,",
  "",
  "I collected the first Ancient GCoin in Genesis Miners: The Forgotten Path Beta.",
  "",
  "I would like to request my 0.01 GCoin beta tester reward.",
  "",
  "My public Algorand wallet address is:",
  "",
  "[Player enters wallet address]",
  "",
  "Please review my claim and send me the official GCoin ASA ID and wallet opt-in instructions if I qualify.",
  "",
  "I understand that I must confirm my wallet opt-in by email before the reward can be sent.",
  "",
  "Thank you.",
].join("\n");

function syncSessionLog() {
  const list = document.querySelector("#milestones");
  if (!list) return;
  list.querySelectorAll("[data-session]").forEach((item) => item.remove());
  const add = (id, text, reached) => {
    const item = document.createElement("li");
    item.dataset.session = id;
    item.textContent = text;
    if (reached) item.classList.add("reached");
    list.append(item);
  };
  if (game.sealOpen || game.lidCut) add("lid", "The Lid", game.lidCut === true);
  if (game.lidCut || currentLamp(game) === "founder") add("founder-lantern", "Founder's Lantern", currentLamp(game) === "founder");
  if (game.cutSeen) add("deep-cut", "160 · Deep Cut, shut", true);
  if (game.readWorked && game.readWorks && game.readNotch) add("readings", "Three cuts read", true);
  else if (game.cutSeen) add("readings-progress", `Old Cuts: ${[game.readWorked, game.readWorks, game.readNotch].filter(Boolean).length} / 3 read`, true);
}

function fillList(id, lines, empty) {
  const list = document.querySelector(id);
  if (!list) return;
  list.replaceChildren();
  const rows = lines.length ? lines : [empty];
  for (const line of rows) {
    const item = document.createElement("li");
    item.textContent = line;
    list.append(item);
  }
}

function paintCell(pen, x, y, size, color) {
  pen.fillStyle = color;
  pen.fillRect(x, y, size, size);
}

function drawClaimSheet(pen, survey) {
  const cell = 3;
  const knownRows = 145;
  const skirt = game.sealOpen ? 24 : 0;
  survey.width = COLS * cell;
  survey.height = (knownRows + skirt) * cell;
  const band = (row) => {
    if (row <= 0) return "#243028";
    if (row <= 32) return "#3a2a1c";
    if (row <= 64) return "#1a100c";
    if (row <= 88) return "#1c2830";
    if (row <= 120) return "#2a2618";
    if (row < 144) return "#2a2014";
    return "#1c2228";
  };
  for (let row = 0; row < knownRows; row += 1) {
    pen.fillStyle = band(row);
    pen.fillRect(0, row * cell, survey.width, cell);
  }
  pen.fillStyle = "#c4a574";
  for (const key of game.visited) {
    const [col, row] = key.split(",").map(Number);
    if (col < 0 || col >= COLS || row < 0 || row >= knownRows) continue;
    pen.fillRect(col * cell, row * cell, cell, cell);
  }
  const pin = (col, row, color, size) => {
    pen.fillStyle = color;
    pen.fillRect(col * cell - (size - cell) / 2, row * cell - (size - cell) / 2, size, size);
  };
  pin(START_COL, 0, "#3ddc97", cell * 2);
  if (game.deepCamp) pin(game.deepCamp.col, game.deepCamp.row, "#e8c36a", cell * 2);
  const claimCamp = activeCamp(game);
  if (claimCamp?.region === "claim" && (!game.deepCamp || claimCamp.col !== game.deepCamp.col || claimCamp.row !== game.deepCamp.row)) {
    pin(claimCamp.col, claimCamp.row, "#f4ead4", cell * 2);
  }
  if (game.doorSeen) pin(DOOR_COL, DOOR_ROW, game.doorPhase === "open" ? "#7ee0ff" : "#8a6840", cell * 2);
  for (const item of mapMarkers(game)) {
    if (item.map !== "claim" || item.id === "camp" || item.id === "deep-camp" || item.id === "active-camp" || item.id === "door") continue;
    pin(item.col, item.row, item.color, cell * 2);
  }
  if (!game.inWorks && !game.inRoom && !game.inUnder) pin(game.player.col, game.player.row, "#f4ead4", cell * 3);
  if (!game.sealOpen) return;
  const top = knownRows * cell;
  pen.fillStyle = "#14110e";
  pen.fillRect(0, top, survey.width, skirt * cell);
  if (game.lidCut) {
    const reached = Math.max(0, Math.min(15, (game.underBest || 145) - 145));
    pen.fillStyle = "#8a9bb0";
    pen.fillRect(DOOR_COL * cell, top, cell, Math.max(cell, reached * cell));
  }
  if (game.cutSeen) {
    pen.fillStyle = "#d7ecff";
    pen.fillRect(DOOR_COL * cell - cell, top + 15 * cell, cell * 3, cell);
    pen.fillStyle = "#07080c";
    pen.fillRect(0, top + 16 * cell, survey.width, 8 * cell);
  }
}

function drawChamberSheet(pen, survey) {
  const cell = 3;
  const region = game.region || generateRegion();
  const showMine = game.doorPhase === "open";
  const shift = showMine ? MINE_COLS : 0;
  survey.width = (REGION_COLS + shift) * cell;
  survey.height = Math.max(REGION_ROWS, showMine ? CHAMBER_MINE_ROWS : REGION_ROWS) * cell;
  pen.fillStyle = "#120e0c";
  pen.fillRect(0, 0, survey.width, survey.height);
  if (showMine) {
    const mine = game.mine || generateMine(game.seed);
    const found = new Map((game.mineFound || []).map((spot) => [`${spot[0]},${spot[1]}`, spot[2]]));
    const cleared = new Set((game.mineCleared || []).map((spot) => `${spot[0]},${spot[1]}`));
    for (let row = 0; row < CHAMBER_MINE_ROWS; row += 1) {
      for (let col = 0; col < MINE_COLS; col += 1) {
        const key = `${col},${row}`;
        const known = game.mineVisited?.has(key) || cleared.has(key);
        if (!known) {
          paintCell(pen, col * cell, row * cell, cell, "#16120e");
          continue;
        }
        if (cleared.has(key) || !mine[row][col] || mine[row][col].kind === "floor") {
          paintCell(pen, col * cell, row * cell, cell, "#3a342c");
          continue;
        }
        const ore = found.get(key);
        if (ore === "gold") paintCell(pen, col * cell, row * cell, cell, "#e8c36a");
        else if (ore === "silver") paintCell(pen, col * cell, row * cell, cell, "#d7d2c8");
        else if (ore === "copper") paintCell(pen, col * cell, row * cell, cell, "#d4844a");
        else paintCell(pen, col * cell, row * cell, cell, "#2a241c");
      }
    }
    pen.fillStyle = "#c4a574";
    pen.fillRect(54 * cell - cell, 36 * cell - cell, cell * 3, cell * 3);
  }
  const tone = {
    arrival: "#4a4034",
    cavern: "#3a342c",
    street: "#5a4c38",
    symbol: "#6a5a40",
    signal: "#6a5a40",
    rubble: "#6a5034",
    exit: "#3ddc97",
    gate: game.worksPhase === "open" ? "#7ee0ff" : "#8a6840",
    forge: "#a86840",
    store: "#5a4634",
    hall: "#5a4634",
    structure: "#5a4634",
    ruin: "#4a4034",
    crystal: "#7ee0ff",
  };
  for (let row = 0; row < REGION_ROWS; row += 1) {
    for (let col = 0; col < REGION_COLS; col += 1) {
      const color = tone[region[row][col].kind];
      if (color) paintCell(pen, (col + shift) * cell, row * cell, cell, color);
    }
  }
  pen.fillStyle = "#3ddc97";
  pen.fillRect((27 + shift) * cell - cell, 47 * cell - cell, cell * 3, cell * 3);
  if (game.worksPhase === "open") {
    pen.fillStyle = "#7ee0ff";
    pen.fillRect((24 + shift) * cell, 2 * cell, 7 * cell, cell * 2);
  }
  if (game.inMine && game.mineSpot) {
    pen.fillStyle = "#f4ead4";
    pen.fillRect(game.mineSpot.col * cell - cell, game.mineSpot.row * cell - cell, cell * 3, cell * 3);
  } else if (game.inRoom && game.chamber) {
    pen.fillStyle = "#f4ead4";
    pen.fillRect((game.chamber.col + shift) * cell - cell, game.chamber.row * cell - cell, cell * 3, cell * 3);
  }
  for (const item of mapMarkers(game)) {
    if (item.map !== "chamber") continue;
    pen.fillStyle = item.color;
    pen.fillRect(item.col * cell - cell, item.row * cell - cell, cell * 3, cell * 3);
  }
}

function drawWorksSheet(pen, survey) {
  const cell = 8;
  const works = game.works || generateWorks();
  survey.width = WORKS_COLS * cell;
  survey.height = WORKS_ROWS * cell;
  pen.fillStyle = "#120e0c";
  pen.fillRect(0, 0, survey.width, survey.height);
  for (let row = 0; row < WORKS_ROWS; row += 1) {
    for (let col = 0; col < WORKS_COLS; col += 1) {
      let kind = works[row][col].kind;
      if (game.sealOpen && row === 1 && col >= 5 && col <= 7) kind = "breach";
      const color = kind === "exit" ? "#3ddc97"
        : kind === "breach" || kind === "seal" ? "#7ee0ff"
          : kind === "floor" || kind === "scorch" ? "#4a4034"
            : kind === "collapse" ? "#2a2218"
              : kind === "dark" ? "#07080c"
                : "";
      if (color) paintCell(pen, col * cell, row * cell, cell, color);
    }
  }
  if (game.inWorks && game.worksSpot) paintCell(pen, game.worksSpot.col * cell, game.worksSpot.row * cell, cell, "#f4ead4");
  for (const item of mapMarkers(game)) {
    if (item.map !== "works") continue;
    paintCell(pen, item.col * cell, item.row * cell, cell, item.color);
  }
}

function drawUnderSheet(pen, survey) {
  const cell = 12;
  const under = game.under || generateUnder();
  survey.width = UNDER_COLS * cell;
  survey.height = UNDER_ROWS * cell;
  pen.fillStyle = "#10141a";
  pen.fillRect(0, 0, survey.width, survey.height);
  const tone = {
    ashfloor: "#2a3140",
    ash: "#3a342c",
    stair: "#3ddc97",
    light: "#d7ecff",
    rest: "#c4a574",
    notch: "#8a9bb0",
    cut: "#d7ecff",
  };
  for (let row = 0; row < UNDER_ROWS; row += 1) {
    for (let col = 0; col < UNDER_COLS; col += 1) {
      const color = tone[under[row][col].kind];
      if (color) paintCell(pen, col * cell, row * cell, cell, color);
    }
  }
  if (game.inUnder && game.underSpot) paintCell(pen, game.underSpot.col * cell, game.underSpot.row * cell, cell, "#f4ead4");
  for (const item of mapMarkers(game)) {
    if (item.map !== "under") continue;
    paintCell(pen, item.col * cell, item.row * cell, cell, item.color);
  }
}

function drawSurvey() {
  const survey = document.querySelector("#survey");
  if (!survey) return;
  const pen = survey.getContext("2d");
  const owned = ownedMaps(game);
  if (!owned.some((item) => item.id === sheetMap)) sheetMap = "claim";
  if (sheetMap === "chamber") drawChamberSheet(pen, survey);
  else if (sheetMap === "works") drawWorksSheet(pen, survey);
  else if (sheetMap === "under") drawUnderSheet(pen, survey);
  else drawClaimSheet(pen, survey);
}

function mapLegend(id) {
  if (id === "chamber") {
    const rows = [["#f4ead4", "You"], ["#3ddc97", "South exit, back to the shaft"], ["#7ee0ff", "Gate"], ["#a86840", "Forge"]];
    if (game.doorPhase === "open") rows.push(["#c4a574", "Western mine"], ["#d4844a", "Discovered ore"]);
    if (activeCamp(game)?.region === "chamber" || activeCamp(game)?.region === "mine") rows.push(["#f4ead4", "Active Camp"]);
    return rows;
  }
  if (id === "works") return [["#f4ead4", "You"], ["#3ddc97", "South exit, back to the gate"], ["#7ee0ff", "Seal"], ["#4a4034", "Hall floor"]];
  if (id === "under") {
    const rows = [["#f4ead4", "You"], ["#3ddc97", "Stair, back to the seal"], ["#c4a574", "Lantern rest"]];
    if (currentLamp(game) === "founder" || game.lightSeen) rows.push(["#d7ecff", "Light"]);
    if (game.cutSeen) rows.push(["#07080c", "The shut face"]);
    return rows;
  }
  const rows = [["#f4ead4", "You"], ["#3ddc97", "Camp"], ["#e8c36a", "Deep camp"], ["#c4a574", "Dug ground"]];
  const claimCamp = activeCamp(game);
  if (claimCamp?.region === "claim" && (!game.deepCamp || claimCamp.col !== game.deepCamp.col || claimCamp.row !== game.deepCamp.row)) {
    rows.push(["#f4ead4", "Active Camp"]);
  }
  if (game.doorSeen) rows.push([game.doorPhase === "open" ? "#7ee0ff" : "#8a6840", game.doorPhase === "open" ? "Open door" : "Ancient Door"]);
  if (game.cutSeen) rows.push(["#07080c", "Unread ground under the cut"]);
  return rows;
}

function mapLabels(id) {
  if (id === "chamber") {
    const rows = ["South exit returns to the shaft. The door stays open.", "The forge and the gate are north."];
    if (game.doorPhase === "open") rows.push("The western seam tunnel leads to the Chamber mine. Ore stays hidden until you find it.");
    return rows;
  }
  if (id === "works") return ["South exit returns to the gate. The gate stays open.", "The seal is north."];
  if (id === "under") {
    const rows = ["The stair at the south returns to the seal. The lid stays open."];
    if (game.cutSeen) rows.push("The face at the north is shut.");
    return rows;
  }
  const rows = ["0 Camp", "1–32 Copper country", "33–64 Packed ground", "65–88 Silver country", "89–120 Worked ground", "121–143 Gold band", game.doorSeen ? "144 Door" : "144 Floor"];
  if (game.cutSeen) rows.push("160 Deep Cut, shut");
  else if (game.sealOpen) rows.push("Below 144 is unread");
  return rows;
}

function paintMission(board) {
  const card = document.querySelector("#mission-card");
  if (card) {
    card.replaceChildren();
    const add = (text, className) => {
      const node = document.createElement("p");
      if (className) node.className = className;
      node.textContent = text;
      card.append(node);
    };
    add(board.current.title, "mission-title");
    add(board.current.text);
    add(`Location: ${board.current.where}`);
    const list = document.createElement("ul");
    list.id = "mission-checks";
    for (const check of board.current.checks) {
      const item = document.createElement("li");
      item.className = check.done ? "done" : "";
      item.textContent = `${check.done ? "Done" : "Need"} · ${check.label}: ${check.detail}`;
      list.append(item);
    }
    card.append(list);
    add(`Next action: ${board.current.nextAction}`);
    if (board.current.how) add(`How: ${board.current.how}`);
    add(`Unlock: ${board.current.unlock}`);
    if (board.nextTitle) add(`Next mission: ${board.nextTitle}`);
  }
  const done = document.querySelector("#mission-done");
  if (!done) return;
  done.replaceChildren();
  const rows = board.done.length ? board.done : ["None yet."];
  for (const line of rows) {
    const item = document.createElement("li");
    if (board.done.length) item.className = "done";
    item.textContent = line;
    done.append(item);
  }
}

function paintSheet() {
  const sheet = document.querySelector("#sheet");
  if (sheet) sheet.hidden = !sheetOpen;
  const board = missionBoard(game);
  const aimNode = document.querySelector("#sheet-aim");
  if (aimNode) aimNode.textContent = `Mission: ${board.current.title}. Next: ${board.current.nextAction}`;
  const region = regionState(game);
  paintMission(board);
  document.querySelectorAll("[data-pane]").forEach((pane) => {
    pane.hidden = pane.dataset.pane !== sheetTab;
  });
  document.querySelectorAll("[data-sheet]").forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.sheet === sheetTab ? "true" : "false");
  });
  if (!sheetOpen) return;
  const owned = ownedMaps(game);
  if (!owned.some((item) => item.id === sheetMap)) sheetMap = owned[0].id;
  const viewing = owned.find((item) => item.id === sheetMap) || owned[0];
  const title = document.querySelector("#map-title");
  if (title) title.textContent = viewing.name;
  const here = document.querySelector("#map-here");
  if (here) here.textContent = `Viewing ${viewing.name}. You are in ${region.name}.`;
  const switcher = document.querySelector("#map-switch");
  if (switcher) {
    switcher.replaceChildren();
    for (const item of owned) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.map = item.id;
      button.textContent = item.name;
      button.setAttribute("aria-pressed", item.id === sheetMap ? "true" : "false");
      switcher.append(button);
    }
  }
  const strip = document.querySelector("#map-strip");
  if (strip) {
    strip.replaceChildren();
    for (const node of connectionStrip(game)) {
      const item = document.createElement("li");
      item.textContent = node.label;
      item.className = node.here ? "here" : node.state;
      strip.append(item);
    }
  }
  const legend = document.querySelector("#map-legend");
  if (legend) {
    legend.replaceChildren();
    for (const [color, label] of mapLegend(sheetMap)) {
      const item = document.createElement("li");
      const swatch = document.createElement("i");
      swatch.style.background = color;
      item.append(swatch, document.createTextNode(label));
      legend.append(item);
    }
  }
  fillList("#map-labels", mapLabels(sheetMap), "");
  const markerList = document.querySelector("#map-markers");
  const detail = document.querySelector("#map-detail");
  const visible = mapMarkers(game).filter((item) => item.map === sheetMap);
  if (!visible.some((item) => item.id === pickedMarker)) pickedMarker = "";
  if (markerList) {
    markerList.replaceChildren();
    for (const item of visible) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.name;
      button.setAttribute("aria-pressed", item.id === pickedMarker ? "true" : "false");
      button.addEventListener("click", () => {
        pickedMarker = item.id;
        if (detail) detail.textContent = `${item.name}. ${item.detail}${item.action ? ` Next: ${item.action}` : ""}`;
        paintSheet();
      });
      markerList.append(button);
    }
  }
  const chosen = visible.find((item) => item.id === pickedMarker);
  if (detail && !chosen) detail.textContent = visible.length ? "Select a place." : "";
  if (sheetTab === "map") drawSurvey();
  const places = [`Here: ${region.name}. ${region.description}`, `Exit: ${region.exit}`];
  if (game.doorPhase === "open") places.push("Open: the door stays open.");
  if (game.worksPhase === "open") places.push("Open: the Works gate stays open.");
  if (game.lidCut) places.push("Open: the lid stays open.");
  if (game.sealOpen && !game.lidCut) places.push("Shut: the way under the seal waits for a swing.");
  if (game.cutSeen) places.push("Shut: the Deep Cut stays shut.");
  const returns = document.querySelector("#map-returns");
  if (returns) {
    returns.replaceChildren();
    const ways = [];
    if (game.doorPhase === "open") ways.push(["door", "Return to door"]);
    if (game.worksPhase === "open") ways.push(["gate", "Return to gate"]);
    if (game.sealOpen) ways.push(["seal", "Return to seal"]);
    for (const [id, label] of ways) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.return = id;
      button.textContent = label;
      returns.append(button);
    }
  }
  fillList("#sheet-places", places, "Camp");
  fillList("#sheet-mysteries", openMysteries(game).map((item) => item.text), "No open questions.");
  fillList("#sheet-archive", archiveEntries(game).map((item) => item.text), "Nothing is written yet.");
  const bank = game.bank || {};
  const res = (id, value) => {
    const node = document.querySelector(id);
    if (node) node.textContent = `${value}`;
  };
  res("#res-copper", bank.copper || 0);
  res("#res-silver", bank.silver || 0);
  res("#res-gold", bank.gold || 0);
  res("#res-copper-bars", bank.copperBar || 0);
  res("#res-silver-bars", bank.silverBar || 0);
  res("#res-gold-bars", bank.goldBar || 0);
  const built = [];
  if (game.storehouse) built.push("Storehouse");
  if (game.signalPost) built.push("Signal post");
  if (game.archive) built.push("Archive");
  if (game.smelter) built.push("Smelter");
  if (game.boundSack) built.push("Bound sack");
  if (game.plate) built.push("Plate");
  if (game.worksPhase === "open") built.push("Works");
  if (game.lidCut) built.push("Lid");
  const pickNode = document.querySelector("#prog-pick");
  if (pickNode) pickNode.textContent = PICKS[currentPick(game)]?.name || "Starter pick";
  const lampNode = document.querySelector("#prog-lamp");
  if (lampNode) lampNode.textContent = currentLamp(game) === "founder" ? "Founder's Lantern" : currentLamp(game) === "copper" ? "Copper lantern" : "Starter lamp";
  const sackNode = document.querySelector("#prog-sack");
  if (sackNode) sackNode.textContent = `Sack ${sackCap(game)}`;
  const builtNode = document.querySelector("#prog-built");
  if (builtNode) builtNode.textContent = built.length ? built.join(", ") : "No structures yet";
  const bestNode = document.querySelector("#prog-best");
  if (bestNode) bestNode.textContent = `Best depth ${Math.max(game.bestDepth || 0, game.underBest || 0)}`;
  const markNode = document.querySelector("#prog-marks");
  if (markNode) {
    const reached = MILESTONES.filter((item) => game.discoveries.milestones.includes(item.id) && item.notice);
    const cutsRead = [game.readWorked, game.readWorks, game.readNotch].filter(Boolean).length;
    markNode.replaceChildren();
    if (game.cutSeen || cutsRead > 0) {
      const cuts = document.createElement("li");
      cuts.textContent = cutsRead === 3 ? "Three cuts read" : `Old Cuts: ${cutsRead} / 3 read`;
      markNode.append(cuts);
    }
    if (!reached.length && !markNode.children.length) {
      const empty = document.createElement("li");
      empty.textContent = "No marks yet.";
      markNode.append(empty);
    } else {
      for (const item of reached) {
        const row = document.createElement("li");
        row.textContent = item.notice;
        markNode.append(row);
      }
    }
  }
  paintPack();
  paintSmelting();
}

function paintSmelting() {
  const view = smeltView(game);
  const lock = document.querySelector("#smelt-lock");
  const open = document.querySelector("#smelt-open");
  if (lock) lock.hidden = view.locked !== true;
  if (open) open.hidden = view.locked === true;
  const set = (id, value) => {
    const node = document.querySelector(id);
    if (node) node.textContent = value;
  };
  if (view.locked) {
    set("#smelt-lock-title", view.title);
    set("#smelt-lock-lead", view.lead);
    set("#smelt-lock-blueprint", `Blueprint: ${view.blueprint}`);
    set("#smelt-lock-copper", `Copper banked: ${view.copper}`);
    set("#smelt-lock-silver", `Silver banked: ${view.silver}`);
    set("#smelt-lock-location", `Location: ${view.location}`);
    set("#smelt-lock-missing", `Missing: ${view.missing}`);
    const build = document.querySelector("#smelt-lock-build");
    if (build) {
      build.textContent = view.build.label;
      build.disabled = view.build.disabled === true;
      build.dataset.act = view.build.act || "";
    }
    return;
  }
  set("#smelt-open-title", view.title);
  set("#smelt-open-lead", view.lead);
  set("#smelt-open-time", view.time);
  set("#smelt-open-capacity", view.capacity);
  set("#smelt-open-queue", `Queue: ${view.queue} of ${SMELT_QUEUE}. Processing: ${view.processing || "none"}. Waiting: ${view.waiting}.`);
  set("#smelt-open-location", view.away || `Location: ${view.location}`);
  set("#smelt-open-gold", view.goldNote);
  for (const card of view.cards) {
    set(`#smelt-${card.ore}-purpose`, card.purpose);
    set(`#smelt-${card.ore}-ore`, `${card.ore} ore banked: ${card.bankedOre}`);
    set(`#smelt-${card.ore}-carried`, `${card.ore} ore carried: ${card.carriedOre}`);
    set(`#smelt-${card.ore}-bars`, card.progress);
    set(`#smelt-${card.ore}-cost`, `Cost: ${card.cost}`);
    set(`#smelt-${card.ore}-need`, `Remaining bars needed: ${card.remaining}`);
    set(`#smelt-${card.ore}-reason`, card.button.reason);
    const button = document.querySelector(`#smelt-tab-${card.ore}`);
    if (!button) continue;
    button.textContent = card.button.label;
    button.disabled = card.button.disabled === true;
    button.dataset.act = card.button.act || "";
  }
}

function paintPack() {
  const view = packView(game);
  const fill = (id, rows) => {
    const node = document.querySelector(id);
    if (!node) return;
    node.replaceChildren();
    for (const line of rows) {
      const item = document.createElement("li");
      item.textContent = line;
      node.append(item);
    }
  };
  fill("#pack-sack", view.sack);
  fill("#pack-bank", view.bank);
  fill("#pack-gear", view.gear);
  fill("#pack-found", view.found);
}

let speechTimer = 0;
let doorTimer = 0;
let worksTimer = 0;
let smeltTimer = 0;
let heardDoor = game.doorPhase;
let heardWorks = game.worksPhase;
let heardLid = game.lidCut === true;
let heardLight = game.lightSeen === true;
let heardCut = game.cutSeen === true;
function underTone(freq) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!chime.ctx) chime.ctx = new AudioContext();
    const toneCtx = chime.ctx;
    if (toneCtx.state === "suspended") toneCtx.resume();
    const tone = toneCtx.createOscillator();
    const gain = toneCtx.createGain();
    tone.frequency.value = freq;
    gain.gain.value = 0.04;
    tone.connect(gain);
    gain.connect(toneCtx.destination);
    tone.start();
    tone.stop(toneCtx.currentTime + 0.34);
  } catch {
    return;
  }
}
function armUnder() {
  if (game.lidCut && !heardLid) underTone(98);
  if (game.lightSeen && !heardLight) underTone(146);
  if (game.cutSeen && !heardCut) underTone(82);
  heardLid = game.lidCut === true;
  heardLight = game.lightSeen === true;
  heardCut = game.cutSeen === true;
}
function chime(step) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!chime.ctx) chime.ctx = new AudioContext();
    const toneCtx = chime.ctx;
    if (toneCtx.state === "suspended") toneCtx.resume();
    const tone = toneCtx.createOscillator();
    const gain = toneCtx.createGain();
    tone.frequency.value = step === "fit" ? 392 : step === "opening" ? 523 : 784;
    gain.gain.value = 0.045;
    tone.connect(gain);
    gain.connect(toneCtx.destination);
    tone.start();
    tone.stop(toneCtx.currentTime + 0.16);
  } catch {
    return;
  }
}
function armDoor() {
  if (game.doorPhase !== heardDoor) {
    if (game.doorPhase === "fit" || game.doorPhase === "opening" || game.doorPhase === "open") chime(game.doorPhase);
    heardDoor = game.doorPhase;
  }
  clearTimeout(doorTimer);
  if (game.doorPhase !== "fit" && game.doorPhase !== "opening") return;
  doorTimer = setTimeout(() => {
    advanceSeal(game);
    persist();
  }, 1400);
}
function worksTone(step) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!chime.ctx) chime.ctx = new AudioContext();
    const toneCtx = chime.ctx;
    if (toneCtx.state === "suspended") toneCtx.resume();
    const tone = toneCtx.createOscillator();
    const gain = toneCtx.createGain();
    tone.frequency.value = step === "seating" ? 196 : step === "answering" ? 247 : 330;
    gain.gain.value = 0.05;
    tone.connect(gain);
    gain.connect(toneCtx.destination);
    tone.start();
    tone.stop(toneCtx.currentTime + 0.28);
  } catch {
    return;
  }
}
function armWorks() {
  if (game.worksPhase !== heardWorks) {
    if (game.worksPhase === "seating" || game.worksPhase === "answering" || game.worksPhase === "open") worksTone(game.worksPhase);
    heardWorks = game.worksPhase;
  }
  clearTimeout(worksTimer);
  if (game.worksPhase !== "seating" && game.worksPhase !== "answering") return;
  worksTimer = setTimeout(() => {
    advanceWorks(game);
    persist();
  }, 1800);
}
function armSmelter() {
  clearTimeout(smeltTimer);
  const next = game.smelterQueue?.[0];
  if (!next) return;
  smeltTimer = setTimeout(() => {
    pullSmelter(game);
    persist();
  }, Math.max(40, next.ready - Date.now()));
}
function armSpeech() {
  clearTimeout(speechTimer);
  const speech = game.speech;
  if (!speech?.text) return;
  const left = (speech.ms || 4500) - (Date.now() - speech.at);
  speechTimer = setTimeout(() => {
    game.speech = null;
    paint();
  }, Math.max(40, left));
}

function atCamp() {
  return game.player.row === 0 && !game.inRoom && !game.inMine && !game.inWorks && !game.inUnder;
}

function setNowButton(button, step) {
  if (!button) return;
  button.hidden = false;
  button.disabled = step.disabled === true;
  button.dataset.act = step.act || "";
  button.textContent = step.label;
}

function paintNow() {
  const button = document.querySelector("#now-act");
  const meters = document.querySelector("#pick-meters");
  const set = (id, value) => {
    const node = document.querySelector(id);
    if (node) node.textContent = value;
  };
  const pick = currentPick(game);
  set("#camp-hint", activeCamp(game) ? `${campStatus(game)}. Press T, then R to return.` : "No camp set. Press C underground to set camp.");
  const board = missionBoard(game);
  set("#aim", `Mission: ${board.current.title}`);
  set("#mission-next", `Next: ${board.current.nextAction}`);
  if (pick !== "starter") {
    const mission = missionMeters();
    if (meters) meters.hidden = !mission;
    if (mission) {
      set("#core-progress", mission.a);
      set("#bank-progress", mission.b);
      set("#remain-progress", mission.c);
      const coreMeter = document.querySelector("#core-meter");
      if (coreMeter) coreMeter.style.width = mission.aWidth;
      const bankMeter = document.querySelector("#bank-meter");
      if (bankMeter) bankMeter.style.width = mission.bWidth;
    }
    setNowButton(button, missionAct(game));
    return;
  }
  const goal = copperGoal(game);
  const shownDepth = Math.min(goal.depth, 32);
  if (meters) meters.hidden = false;
  set("#core-progress", `Depth ${shownDepth} / 32`);
  const coreMeter = document.querySelector("#core-meter");
  if (coreMeter) coreMeter.style.width = `${Math.min(100, Math.round((shownDepth / 32) * 100))}%`;
  set("#bank-progress", `${goal.banked} / ${COPPER_PICK_COPPER} copper banked`);
  const bankMeter = document.querySelector("#bank-meter");
  if (bankMeter) bankMeter.style.width = `${Math.min(100, Math.round((goal.banked / COPPER_PICK_COPPER) * 100))}%`;
  set("#remain-progress", goal.remain > 0 ? `${goal.remain} copper still to bank` : "The bank holds enough to forge.");
  setNowButton(button, missionAct(game));
}

function copperAction() {
  const goal = copperGoal(game);
  const sack = game.sack.copper || 0;
  if (goal.phase === "depth") return { act: "", label: "Reach depth 32.", disabled: true };
  if (goal.phase === "camp") return { act: "travel", label: "Return to Surface Camp.", disabled: false };
  if (goal.phase === "bank" && atCamp() && sack > 0) return { act: "bank", label: "Bank more copper.", disabled: false };
  if (goal.phase === "bank") return { act: "", label: "Bank more copper.", disabled: true };
  return { act: "copper-pick", label: "Forge copper pick", disabled: false };
}

function missionMeters() {
  const pick = currentPick(game);
  if (pick !== "starter" && currentLamp(game) !== "starter" && !game.storehouse) {
    const goal = storehouseGoal(game);
    return {
      a: `Silver discovered: ${goal.silver ? "Yes" : "No"}`,
      b: `Copper banked: ${goal.banked} / ${STOREHOUSE_COPPER}`,
      c: `Copper remaining: ${goal.remain} · Location: Surface Camp`,
      aWidth: goal.silver ? "100%" : "0%",
      bWidth: `${Math.min(100, Math.round((goal.banked / STOREHOUSE_COPPER) * 100))}%`,
    };
  }
  if (pick === "copper" && game.storehouse) {
    const goal = silverPickGoal(game);
    const shown = Math.min(goal.depth, 96);
    return {
      a: `Best depth: ${shown} / 96`,
      b: `Silver banked: ${goal.banked} / ${BENCH_SILVER}`,
      c: `Silver remaining: ${goal.remain} · Location: Surface Camp`,
      aWidth: `${Math.min(100, Math.round((shown / 96) * 100))}%`,
      bWidth: `${Math.min(100, Math.round((goal.banked / BENCH_SILVER) * 100))}%`,
    };
  }
  if (pick !== "starter" && pick !== "copper" && !game.archive) {
    const goal = archiveGoal(game);
    const shown = Math.min(goal.depth, 144);
    const reached = goal.depth >= 144 || hasUnknownMaterial(game);
    return {
      a: `Best depth: ${shown} / 144`,
      b: `Archive status: ${goal.built ? "Built" : "Not built"}`,
      c: "Location: Surface Camp",
      aWidth: `${Math.min(100, Math.round((shown / 144) * 100))}%`,
      bWidth: reached ? "100%" : "0%",
    };
  }
  if (game.archive && !game.signalPost) {
    const gold = game.bank?.gold || 0;
    const shown = Math.min(gold, SIGNAL_GOLD);
    return {
      a: `Gold banked: ${gold} / ${SIGNAL_GOLD}`,
      b: game.goldPocket ? "West pocket: depths 122–131" : "Gold: deep claim",
      c: gold >= SIGNAL_GOLD ? "Build the Signal Post at Surface Camp." : "Deposit gold with B.",
      aWidth: `${Math.min(100, Math.round((shown / SIGNAL_GOLD) * 100))}%`,
      bWidth: game.goldPocket ? "100%" : "0%",
    };
  }
  if (game.smelter && !game.boundSack) {
    const bars = game.bank?.copperBar || 0;
    const queued = (game.smelterQueue || []).filter((job) => job.ore === "copper").length;
    return {
      a: `Copper bars: ${bars} owned + ${queued} queued / ${BOUND_BARS}`,
      b: `Copper banked: ${game.bank?.copper || 0}`,
      c: "Press F at Surface Camp.",
      aWidth: `${Math.min(100, Math.round((bars / BOUND_BARS) * 100))}%`,
      bWidth: `${Math.min(100, Math.round(((game.bank?.copper || 0) / (BOUND_BARS * BAR_ORE)) * 100))}%`,
    };
  }
  if (game.boundSack && !game.plate) {
    const bars = game.bank?.silverBar || 0;
    const queued = (game.smelterQueue || []).filter((job) => job.ore === "silver").length;
    return {
      a: `Silver bars: ${bars} owned + ${queued} queued / ${PLATE_BARS}`,
      b: `Silver banked: ${game.bank?.silver || 0}`,
      c: "Press F at Surface Camp.",
      aWidth: `${Math.min(100, Math.round((bars / PLATE_BARS) * 100))}%`,
      bWidth: `${Math.min(100, Math.round(((game.bank?.silver || 0) / (PLATE_BARS * BAR_ORE)) * 100))}%`,
    };
  }
  if (game.plate && game.worksPhase !== "open") {
    const bars = game.bank?.goldBar || 0;
    const queued = (game.smelterQueue || []).filter((job) => job.ore === "gold").length;
    return {
      a: `Gold bars: ${bars} owned + ${queued} queued / ${WORKS_BARS}`,
      b: `Gold banked: ${game.bank?.gold || 0}`,
      c: "Press F at Surface Camp.",
      aWidth: `${Math.min(100, Math.round((bars / WORKS_BARS) * 100))}%`,
      bWidth: `${Math.min(100, Math.round(((game.bank?.gold || 0) / (WORKS_BARS * BAR_ORE)) * 100))}%`,
    };
  }
  return null;
}

function storehouseAction() {
  if (game.storehouse) return { act: "", label: "Storehouse standing", disabled: true };
  const goal = storehouseGoal(game);
  if (!goal.silver) return { act: "", label: "Discover silver.", disabled: true };
  if (goal.remain > 0 && atCamp() && (game.sack.copper || 0) > 0) return { act: "bank", label: "Bank more copper.", disabled: false };
  if (goal.remain > 0) return { act: "", label: "Bank more copper.", disabled: true };
  if (!atCamp()) return { act: "travel", label: "Return to Surface Camp.", disabled: false };
  return { act: "storehouse", label: "Build Storehouse", disabled: false };
}

function silverAction() {
  if (currentPick(game) === "silver" || currentPick(game) === "gold") return { act: "", label: "Silver pick in hand", disabled: true };
  if (currentPick(game) === "starter") return { act: "", label: "Needs the Copper Pick.", disabled: true };
  const goal = silverPickGoal(game);
  if (goal.depth < 96) return { act: "", label: "Reach depth 96.", disabled: true };
  if (goal.remain > 0 && atCamp() && (game.sack.silver || 0) > 0) return { act: "bank", label: "Bank more silver.", disabled: false };
  if (goal.remain > 0) return { act: "", label: "Bank more silver.", disabled: true };
  if (!atCamp()) return { act: "travel", label: "Return to Surface Camp.", disabled: false };
  return { act: "bench", label: "Forge silver pick", disabled: false };
}

function archiveAction() {
  if (game.archive && firstGcoinStatus(game) === "Discovered") {
    if (!atCamp()) return { act: "travel", label: "Return to Surface Camp.", disabled: false };
    return { act: "gcoin", label: "Take the first GCoin", disabled: false };
  }
  if (game.archive) return { act: "", label: "Archive standing", disabled: true };
  const reached = (archiveGoal(game).depth >= 144) || hasUnknownMaterial(game);
  if (!reached) return { act: "", label: "Reach depth 144.", disabled: true };
  if (!atCamp()) return { act: "travel", label: "Return to Surface Camp.", disabled: false };
  return { act: "archive", label: "Raise Archive", disabled: false };
}

function campStep() {
  return missionAct(game);
}

let discoveryDismissed = "";

function discoveryKind(notice) {
  const text = String(notice || "");
  if (/FIRST GCOIN DISCOVERED/.test(text)) return "gcoin";
  if (/Ancient Mining Pack Discovered/.test(text)) return "pack";
  return "";
}

function ensureDiscoveryNote() {
  const existing = document.querySelector("#discovery-note");
  if (existing) return existing;
  const notice = document.querySelector("#notice");
  if (!notice) return null;
  const card = document.createElement("div");
  card.id = "discovery-note";
  card.hidden = true;
  card.innerHTML = `
    <img id="discovery-art" alt="" width="32" height="32">
    <div class="discovery-copy">
      <p id="discovery-title"></p>
      <p id="discovery-body"></p>
    </div>
    <button type="button" id="discovery-dismiss">Dismiss</button>
  `;
  notice.after(card);
  card.querySelector("#discovery-dismiss")?.addEventListener("click", () => {
    discoveryDismissed = game.notice;
    card.hidden = true;
    document.querySelector("#now")?.classList.remove("discovery-open");
  });
  return card;
}

function paintDiscoveryNote() {
  const card = ensureDiscoveryNote();
  if (!card) return;
  const kind = discoveryKind(game.notice);
  const show = Boolean(kind) && discoveryDismissed !== game.notice;
  card.hidden = !show;
  document.querySelector("#now")?.classList.toggle("discovery-open", show);
  if (!show) return;
  const art = card.querySelector("#discovery-art");
  const title = card.querySelector("#discovery-title");
  const body = card.querySelector("#discovery-body");
  if (kind === "gcoin") {
    if (art) {
      art.src = new URL("../Art/Sprites/gcoin_branded.png", import.meta.url).href;
      art.alt = "Official Genesis coin";
    }
    if (title) title.textContent = "FIRST GCOIN DISCOVERED";
    if (body) body.textContent = String(game.notice || "").replace(/^FIRST GCOIN DISCOVERED\n?/, "");
    return;
  }
  if (art) {
    art.src = new URL("../Art/Sprites/mining_pack.png", import.meta.url).href;
    art.alt = "Ancient Mining Pack";
  }
  if (title) title.textContent = "Ancient Mining Pack Discovered";
  if (body) body.textContent = "Capacity Increased +10%";
}

function rewardRoot() {
  return document.querySelector("#reward-offer");
}

function ensureRewardDialog() {
  const existing = rewardRoot();
  if (existing) return existing;
  const wrap = document.createElement("div");
  wrap.id = "reward-offer";
  wrap.hidden = true;
  wrap.innerHTML = `
    <div id="reward-collected" class="reward-panel" role="dialog" aria-modal="true" aria-labelledby="reward-offer-title" aria-describedby="reward-offer-copy">
      <h2 id="reward-offer-title" tabindex="-1">Ancient GCoin Collected!</h2>
      <div id="reward-offer-copy">
        <p>You may qualify for a 0.01 GCoin beta tester reward.</p>
        <p>The in-game coin is not a cryptocurrency wallet balance.</p>
      </div>
      <div class="reward-actions">
        <button type="button" id="reward-learn">Learn How to Request a Reward</button>
        <button type="button" id="reward-continue" class="primary">Continue Playing</button>
      </div>
    </div>
    <div id="reward-info" class="reward-panel" role="dialog" aria-modal="true" aria-labelledby="reward-info-title" hidden>
      <h2 id="reward-info-title" tabindex="-1">Ancient GCoin Collected!</h2>
      <p>You may qualify for a 0.01 GCoin beta tester reward.</p>
      <p>To request your reward:</p>
      <ol>
        <li>Email support@genesisoslabs.com.</li>
        <li>Include your public Algorand wallet address.</li>
        <li>GenesisOS Labs will review your claim.</li>
        <li>If approved, we'll email you the official GCoin ASA ID and instructions for enabling the asset in your wallet.</li>
        <li>Reply once you've completed the opt-in.</li>
        <li>After verification, we'll manually send your reward.</li>
      </ol>
      <p>Need help setting up Pera or Defly? We can help by email.</p>
      <p>Do not use an exchange deposit address unless the exchange explicitly supports the GCoin ASA.</p>
      <p>Never share your wallet recovery phrase or private key.</p>
      <p>Copy the email template below and send it yourself. The game does not send email. A submitted request is not an approved or completed payout.</p>
      <p><a href="../../rewards/">Read the GCoin Reward Rules</a></p>
      <p class="reward-status">Manual review</p>
      <pre id="reward-template" class="reward-template"></pre>
      <p id="reward-copy-status" class="hint" role="status"></p>
      <div class="reward-actions">
        <button type="button" id="reward-copy">Copy Email Template</button>
        <button type="button" id="reward-return" class="primary">Return to Game</button>
      </div>
    </div>
  `;
  document.body.appendChild(wrap);
  const template = wrap.querySelector("#reward-template");
  if (template) template.textContent = REWARD_EMAIL_TEMPLATE;
  wrap.querySelector("#reward-learn")?.addEventListener("click", showRewardInfo);
  wrap.querySelector("#reward-continue")?.addEventListener("click", () => closeRewardOffer());
  wrap.querySelector("#reward-return")?.addEventListener("click", () => closeRewardOffer());
  wrap.querySelector("#reward-copy")?.addEventListener("click", copyRewardTemplate);
  wrap.addEventListener("keydown", onRewardKey);
  return wrap;
}

async function copyRewardTemplate() {
  const status = document.querySelector("#reward-copy-status");
  const template = document.querySelector("#reward-template");
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(REWARD_EMAIL_TEMPLATE);
      copied = true;
    }
  } catch {
    copied = false;
  }
  if (!copied && template && window.getSelection && document.createRange) {
    const range = document.createRange();
    range.selectNodeContents(template);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
  if (status) {
    status.textContent = copied
      ? "Template copied. This does not start a claim, and a request is not a completed payout."
      : "Select the template text to copy it. This does not start a claim, and a request is not a completed payout.";
  }
}

function visibleRewardPanel() {
  const info = document.querySelector("#reward-info");
  if (info && !info.hidden) return info;
  return document.querySelector("#reward-collected");
}

function rewardButtons(panel) {
  return [...(panel?.querySelectorAll("button") || [])];
}

function showRewardInfo() {
  const collected = document.querySelector("#reward-collected");
  const info = document.querySelector("#reward-info");
  if (!collected || !info) return;
  collected.hidden = true;
  info.hidden = false;
  document.querySelector("#reward-info-title")?.focus();
}

function openRewardOffer() {
  if (rewardOpen) return;
  const wrap = ensureRewardDialog();
  const collected = wrap.querySelector("#reward-collected");
  const info = wrap.querySelector("#reward-info");
  if (collected) collected.hidden = false;
  if (info) info.hidden = true;
  rewardReturnFocus = document.activeElement;
  wrap.hidden = false;
  rewardOpen = true;
  wrap.querySelector("#reward-offer-title")?.focus();
}

function closeRewardOffer() {
  const wrap = rewardRoot();
  if (wrap) wrap.hidden = true;
  const wasOpen = rewardOpen;
  rewardOpen = false;
  const back = rewardReturnFocus;
  rewardReturnFocus = null;
  if (wasOpen && back && typeof back.focus === "function") back.focus();
}

function onRewardKey(event) {
  if (!rewardOpen) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeRewardOffer();
    return;
  }
  if (event.key !== "Tab") return;
  const items = rewardButtons(visibleRewardPanel());
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function act(name) {
  if (!playing || rewardOpen) return;
  if (name === "later") {
    const later = document.querySelector("#later");
    if (later) later.open = true;
    return;
  }
  if (!name || !actions[name]) return;
  if (name === "dig" && Date.now() < (game.swingUntil || 0)) return;
  const collectedNow = name === "gcoin" && !firstGcoinHeld(game);
  actions[name]();
  persist();
  if (collectedNow && firstGcoinStatus(game) === "Collected") openRewardOffer();
}

const keys = {
  arrowleft: "left",
  a: "left",
  arrowright: "right",
  d: "right",
  arrowup: "climb",
  w: "climb",
  arrowdown: "down",
  s: "down",
  " ": "dig",
  t: "travel",
  b: "bank",
  c: "camp",
  r: "return",
};

function openSurvey(tab) {
  if (rewardOpen) return;
  if (sheetOpen && sheetTab === tab) sheetOpen = false;
  else {
    if (tab === "map") showCurrentMap();
    sheetTab = tab;
    sheetOpen = true;
  }
  paint();
}

function showCurrentMap() {
  const owned = ownedMaps(game);
  const here = regionState(game).map;
  const focus = cutMapFocus(game);
  if (focus && focus !== here && owned.some((item) => item.id === focus)) {
    sheetMap = focus;
    return;
  }
  if (owned.some((item) => item.id === here)) sheetMap = here;
}

function formatWhen(at) {
  const date = new Date(at);
  if (!Number.isFinite(at) || Number.isNaN(date.getTime())) return "";
  return date.toLocaleString();
}

function countOf(bag, key) {
  const value = bag?.[key];
  return Number.isFinite(value) ? value : 0;
}

function claimLines(data) {
  const depth = Number.isFinite(data?.player?.row) ? data.player.row : 0;
  const best = Number.isFinite(data?.bestDepth) ? data.bestDepth : depth;
  const bank = data?.bank || {};
  const standing = data?.inUnder
    ? "Under the lid."
    : data?.inWorks
      ? "In the Works."
      : data?.inRoom
        ? "Beyond the door."
        : depth > 0
          ? `Standing at depth ${depth}.`
          : "Standing at the surface camp.";
  const bankLine = `Bank holds ${countOf(bank, "copper")} copper, ${countOf(bank, "silver")} silver, and ${countOf(bank, "gold")} gold.`;
  const parts = [];
  if (data?.storehouse) parts.push("Storehouse");
  if (data?.pickaxeBench) parts.push("Pickaxe bench");
  if (data?.smelter) parts.push("Smelter");
  if (data?.signalPost) parts.push("Signal post");
  if (data?.archive) parts.push("Archive");
  const built = parts.length ? `Built: ${parts.join(", ")}.` : "Nothing is built at camp yet.";
  const when = Number.isFinite(data?.savedAt) && formatWhen(data.savedAt)
    ? `Last saved ${formatWhen(data.savedAt)}.`
    : "Saved in this browser. The last time was not recorded.";
  return { standing, best: `Best depth ${best}.`, bankLine, built, when };
}

function adopt(next) {
  game = next;
  heardDoor = game.doorPhase;
  heardWorks = game.worksPhase;
  heardLid = game.lidCut === true;
  heardLight = game.lightSeen === true;
  heardCut = game.cutSeen === true;
  feed.length = 0;
  feedPrimed = false;
  sheetOpen = false;
  closeRewardOffer();
}

function showPlay() {
  document.querySelector("#door").hidden = true;
  document.querySelector(".bezel").hidden = false;
  document.querySelector("#camp").hidden = false;
}

function enter(next) {
  adopt(next);
  playing = true;
  showPlay();
  paint();
}

function renderDoor() {
  const report = inspectClaim(localStorage);
  const main = report.main;
  const backup = report.backup;
  const mainOk = main.status === "ok";
  const backupOk = backup.status === "ok";
  const held = main.status === "held";
  const status = document.querySelector("#door-status");
  const detail = document.querySelector("#door-detail");
  const built = document.querySelector("#door-built");
  const time = document.querySelector("#door-time");
  const warn = document.querySelector("#door-warn");
  const ask = document.querySelector("#door-ask");
  const confirm = document.querySelector("#door-confirm");
  const actions = document.querySelector("#door-actions");
  const cont = document.querySelector("#door-continue");
  const back = document.querySelector("#door-backup");
  const yes = document.querySelector("#door-yes");
  const fresh = document.querySelector("#door-new");
  if (!status || !cont || !back || !fresh) return;

  if (main.status === "unavailable") {
    status.textContent = "This browser cannot store a claim.";
    detail.textContent = "";
    built.textContent = "";
    time.textContent = "";
  } else if (mainOk) {
    const lines = claimLines(main.data);
    status.textContent = "A claim is stored in this browser.";
    detail.textContent = `${lines.standing} ${lines.best} ${lines.bankLine}`;
    built.textContent = lines.built;
    time.textContent = lines.when;
  } else if (held) {
    status.textContent = "This claim could not be read. It is still stored in this browser.";
    if (backupOk) {
      const lines = claimLines(backup.data);
      detail.textContent = `A stored copy can still be read. ${lines.standing} ${lines.best} ${lines.bankLine}`;
      built.textContent = lines.built;
      time.textContent = lines.when;
    } else {
      detail.textContent = "The unreadable claim is the only file stored here.";
      built.textContent = "";
      time.textContent = "";
    }
  } else {
    status.textContent = "No claim is stored in this browser.";
    detail.textContent = "A new claim starts at the surface camp.";
    built.textContent = "";
    time.textContent = "";
  }

  if (warn) warn.textContent = saveLine;
  cont.hidden = !mainOk;
  back.hidden = !(backupOk && !mainOk);
  if (confirm) confirm.hidden = !confirming;
  if (actions) actions.hidden = confirming;
  fresh.classList.toggle("primary", !mainOk && !backupOk);
  cont.classList.toggle("primary", mainOk);
  back.classList.toggle("primary", backupOk && !mainOk);

  if (!ask || !yes) return;
  if (held) {
    yes.textContent = "Start a new claim";
    ask.textContent = backupOk
      ? "Start a new claim in place of the unreadable file? The unreadable file stays in this browser. The stored copy stays until the save after this one."
      : "Start a new claim in place of the unreadable file? The unreadable file stays in this browser.";
  } else if (mainOk) {
    const lines = claimLines(main.data);
    yes.textContent = "Replace the claim";
    ask.textContent = `Replace this claim? ${lines.standing} ${lines.best} ${lines.bankLine} ${lines.built} This claim stays as the stored copy until the save after this one.`;
  }
}

function rememberedLine(data) {
  const when = data?.savedAt;
  const depth = Number.isFinite(data?.player?.row) ? data.player.row : 0;
  const where = data?.inUnder
    ? "Under the lid"
    : data?.inWorks
      ? "In the Works"
      : data?.inRoom
        ? "Beyond the door"
        : depth > 0
          ? `Depth ${depth}`
          : "Surface";
  if (Number.isFinite(when) && formatWhen(when)) return `${where}. Last saved ${formatWhen(when)}.`;
  return "Saved in this browser. The last time was not recorded.";
}

function continueMain() {
  const report = inspectClaim(localStorage);
  if (report.main.status !== "ok") {
    saveOk = false;
    saveLine = "This claim could not be read. It is still stored in this browser.";
    renderDoor();
    return;
  }
  const next = restoreGame(localStorage);
  if (inspectClaim(localStorage).main.status !== "ok") {
    saveOk = false;
    saveLine = "This claim could not be read. It is still stored in this browser.";
    renderDoor();
    return;
  }
  saveOk = true;
  saveLine = rememberedLine(report.main.data);
  confirming = false;
  enter(next);
}

function continueCopy() {
  const result = restoreBackup(localStorage);
  if (!result.ok) {
    saveOk = false;
    saveLine = result.reason || "The stored copy was not restored.";
    renderDoor();
    return;
  }
  if (inspectClaim(localStorage).main.status !== "ok") {
    saveOk = false;
    saveLine = "The stored copy was not restored.";
    renderDoor();
    return;
  }
  const next = restoreGame(localStorage);
  saveOk = true;
  saveLine = rememberedLine(inspectClaim(localStorage).main.data);
  confirming = false;
  enter(next);
}

function startClaim(confirmed) {
  const report = inspectClaim(localStorage);
  const occupied = report.main.status === "ok" || report.main.status === "held";
  if (occupied && !confirmed) {
    confirming = true;
    renderDoor();
    return;
  }
  const next = createGame(`${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  const result = writeSave(localStorage, snapshot(next), { replaceHeld: true });
  if (!result.ok) {
    saveOk = false;
    saveLine = result.reason || "The claim was not stored. The last good claim is still in this browser.";
    renderDoor();
    return;
  }
  saveOk = true;
  saveLine = `Saved. ${depthStamp(next)}. Last saved ${formatWhen(result.savedAt)}.`;
  confirming = false;
  enter(next);
}

window.addEventListener("keydown", (event) => {
  if (!playing) return;
  if (rewardOpen) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeRewardOffer();
    }
    return;
  }
  const key = event.key.toLowerCase();
  if (key === "m") {
    event.preventDefault();
    openSurvey("map");
    return;
  }
  if (key === "i") {
    event.preventDefault();
    openSurvey("pack");
    return;
  }
  if (key === "f") {
    event.preventDefault();
    openSurvey("smelting");
    return;
  }
  if (sheetOpen && key === "escape") {
    event.preventDefault();
    sheetOpen = false;
    paint();
    return;
  }
  if (sheetOpen) return;
  const action = keys[key];
  if (!action) return;
  if (action === "dig" && event.repeat && Date.now() < (game.swingUntil || 0)) return;
  event.preventDefault();
  act(action);
});

root.querySelectorAll("[data-act]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!playing || sheetOpen || rewardOpen) return;
    act(button.dataset.act);
  });
});
document.querySelector("#door-continue")?.addEventListener("click", continueMain);
document.querySelector("#door-backup")?.addEventListener("click", continueCopy);
document.querySelector("#door-new")?.addEventListener("click", () => startClaim(false));
document.querySelector("#door-yes")?.addEventListener("click", () => startClaim(true));
document.querySelector("#door-no")?.addEventListener("click", () => {
  confirming = false;
  renderDoor();
});
document.querySelector("#survey-open")?.addEventListener("click", () => {
  if (!playing || rewardOpen) return;
  openSurvey("map");
});
document.querySelector("#pack-open")?.addEventListener("click", () => {
  if (!playing || rewardOpen) return;
  openSurvey("pack");
});
document.querySelector("#smelt-open-btn")?.addEventListener("click", () => {
  if (!playing || rewardOpen) return;
  openSurvey("smelting");
});
document.querySelector("#sheet")?.addEventListener("click", (event) => {
  const button = event.target?.closest?.("[data-act]");
  if (!button || !playing || !sheetOpen) return;
  const name = button.dataset.act;
  if (!["smelter", "smelt-copper", "smelt-silver", "smelt-gold"].includes(name)) return;
  act(name);
});
document.querySelector("#map-switch")?.addEventListener("click", (event) => {
  const id = event.target?.dataset?.map;
  if (!id) return;
  sheetMap = id;
  sheetTab = "map";
  paint();
});
document.querySelector("#map-returns")?.addEventListener("click", (event) => {
  if (!playing) return;
  const place = event.target?.dataset?.return;
  if (!place) return;
  returnToPlace(game, place);
  sheetOpen = false;
  persist();
});
document.querySelector("#sheet-close")?.addEventListener("click", () => {
  sheetOpen = false;
  paint();
});
document.querySelectorAll("[data-sheet]").forEach((button) => {
  button.addEventListener("click", () => {
    sheetTab = button.dataset.sheet || "map";
    paint();
  });
});

window.addEventListener("resize", paint);
window.addEventListener("orientationchange", paint);
window.visualViewport?.addEventListener("resize", paint);
window.visualViewport?.addEventListener("scroll", paint);

for (const image of Object.values(sprites)) image.addEventListener("load", paint);
renderDoor();
