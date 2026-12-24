/**
 * Dig, sack, bank, and instant travel.
 * Descent into a cleared block is part of the dig. The walk back to camp is T.
 */

import {
  ANCIENT_PACK, FIRST_GCOIN, MILESTONES, catalogEntry, oreDiscoveryNotice,
} from "./discoveries.js";
import { emit, EVENTS } from "./events.js";
import { readSave } from "./save.js";
import { generateMine, generateRegion, generateUnder, generateWorks, MINE_COLS, MINE_EXIT_COL, MINE_EXIT_ROW, MINE_GATE_COL, MINE_GATE_ROW, MINE_ROWS, MINE_SPAWN, REGION_COLS, REGION_ROWS, REGION_SPAWN, UNDER_SPAWN, WORKS_COLS, WORKS_ROWS, WORKS_SPAWN, mineLandmarks, underDepth } from "./region.js";
import {
  BAND, BLOCK_HP, COLS, CORE_COLS, DEEP_CAMP_DEPTH, DOOR_COL, DOOR_ROW, MAX_DEPTH, OUTER_WING, PREVIOUS_COLS, SACK_CAP, START_COL, WING, appendBand, ensureDiscoveries, generateShaft, inBounds, makeCell,
} from "./world.js";

const STEP = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const ORES = ["copper", "silver", "gold"];
export const STOREHOUSE_COPPER = 24;
export const BENCH_SILVER = 24;
export const SIGNAL_GOLD = SACK_CAP + 4;
export const COPPER_PICK_COPPER = 24;
export const GOLD_PICK_GOLD = SACK_CAP + 4;
export const SMELTER_COPPER = 8;
export const SMELTER_SILVER = 4;
export const BAR_ORE = 3;
export const SMELT_MS = 2000;
export const SMELT_QUEUE = 8;
export const BOUND_BARS = 4;
export const PLATE_BARS = 3;
export const BOUND_CAP = 12;
export const POCKET_COL = 12;
export const POCKET_ROW = 122;
export const POCKET_W = 8;
export const POCKET_H = 10;
export const GOLD_SEAM_COL = 46;
export const GOLD_SEAM_ROW = 108;
export const GOLD_SEAM_W = 8;
export const GOLD_SEAM_H = 6;
export const GOLD_SEAM_COUNT = 10;
export const GOLD_SEAM_DEPTH = 108;
export const WORKS_BARS = 2;
export const LAMP_COPPER = 8;
export const LAMP_RADIUS = { starter: 2, copper: 4, founder: 8 };
export const VEIN_COL = 36;
export const VEIN_ROW = 96;
export const VEIN_W = 2;
export const VEIN_H = 48;

export const PICKS = {
  starter: {
    name: "Starter pick",
    tier: 0,
    recovery: 250,
    hits: { dirt: 1, stone: 3, copper: 2, silver: 3, gold: 6, seam: 6, ancient: 12 },
  },
  copper: {
    name: "Copper pick",
    tier: 1,
    recovery: 220,
    hits: { dirt: 1, stone: 2, copper: 1, silver: 2, gold: 6, seam: 6, ancient: 12 },
  },
  silver: {
    name: "Silver pick",
    tier: 2,
    recovery: 190,
    hits: { dirt: 1, stone: 1, copper: 1, silver: 2, gold: 4, seam: 4, ancient: 6 },
  },
  gold: {
    name: "Gold pick",
    tier: 3,
    recovery: 160,
    hits: { dirt: 1, stone: 1, copper: 1, silver: 1, gold: 2, seam: 3, ancient: 4 },
  },
};

export function currentPick(game) {
  const named = game?.pick;
  if (named === "copper" || named === "silver" || named === "gold") return named;
  if (game?.pickaxeBench) return "silver";
  return "starter";
}

export function strikeDamage(game, kind) {
  const hits = PICKS[currentPick(game)].hits[kind] || 1;
  const full = BLOCK_HP[kind] || 1;
  return Math.max(1, Math.round(full / hits));
}

function armSwing(game) {
  game.swingUntil = Date.now() + PICKS[currentPick(game)].recovery;
}
const SPEECH_MS = 4500;
const SPEECH = {
  copper: "Copper!",
  silver: "Rare Find!",
  gold: "Jackpot!",
  relic: "Interesting...",
  "ancient-signal": "A signal...",
  "unknown-material": "Interesting...",
  "worked-mark": "A mark...",
  "signal-mark": "It repeats...",
  door: "A door...",
};

export function emptySack() {
  return { copper: 0, silver: 0, gold: 0 };
}

export function emptyBank() {
  return { copper: 0, silver: 0, gold: 0, copperBar: 0, silverBar: 0, goldBar: 0 };
}

export function sackCount(sack) {
  return ORES.reduce((sum, ore) => sum + (sack[ore] || 0), 0);
}

export function sackCap(game) {
  const base = game?.boundSack ? BOUND_CAP : SACK_CAP;
  return game?.discoveries?.found?.includes(ANCIENT_PACK) ? Math.ceil(base * 1.1) : base;
}

function blankDiscoveries() {
  return {
    ores: { copper: false, silver: false, gold: false },
    found: [],
    milestones: [],
  };
}

function describeOre(bag) {
  const parts = [];
  if (bag.gold) parts.push(`${bag.gold} gold`);
  if (bag.silver) parts.push(`${bag.silver} silver`);
  if (bag.copper) parts.push(`${bag.copper} copper`);
  return parts.join(", ");
}

export function createGame(seed = "gm-001") {
  return {
    seed: String(seed),
    world: generateShaft(seed, BAND),
    player: { col: START_COL, row: 0, facing: "down" },
    sack: emptySack(),
    bank: emptyBank(),
    storehouse: false,
    smelter: false,
    smelterQueue: [],
    boundSack: false,
    plate: false,
    worksPhase: "shut",
    inWorks: false,
    works: null,
    worksSpot: null,
    worksCleared: [],
    worksDamaged: [],
    founderPick: false,
    sealOpen: false,
    lidCut: false,
    inUnder: false,
    under: null,
    underSpot: null,
    underCleared: [],
    underDamaged: [],
    lightSeen: false,
    cutSeen: false,
    underBest: 0,
    readWorked: false,
    readWorks: false,
    readNotch: false,
    lastRegion: "",
    veinSeen: false,
    goldPocket: false,
    pocketSeen: false,
    goldSeam: false,
    seamSeen: false,
    pick: "starter",
    lamp: "starter",
    pickaxeBench: false,
    blueprint: false,
    signalPost: false,
    archive: false,
    doorSeen: false,
    doorPhase: "closed",
    inRoom: false,
    chamber: null,
    region: null,
    regionCleared: [],
    inMine: false,
    mine: null,
    mineSpot: null,
    mineCleared: [],
    mineDamaged: [],
    mineVisited: new Set(),
    mineFound: [],
    mineSeen: false,
    cavernSeen: false,
    settlementSeen: false,
    gateSeen: false,
    speech: null,
    bestDepth: 0,
    runs: 0,
    deepCamp: null,
    camp: null,
    visited: new Set([`${START_COL},0`]),
    discoveries: blankDiscoveries(),
    freshMilestone: null,
    notice: "Dig down with Space.",
    stats: { digs: 0, walkBackSteps: 0, travels: 0, moves: 0 },
  };
}

export function currentLamp(game) {
  if (game?.lamp === "founder") return "founder";
  return game?.lamp === "copper" ? "copper" : "starter";
}

export function shownDepth(game) {
  if (game?.inUnder && game.underSpot) return underDepth(game.underSpot.row);
  return game?.player?.row || 0;
}

export function lampRadius(game) {
  return LAMP_RADIUS[currentLamp(game)] || LAMP_RADIUS.starter;
}

export function isVisible(game, col, row) {
  if (!inBounds(col, row) || row >= game.world.length) return false;
  if (game.visited.has(`${col},${row}`)) return true;
  const radius = lampRadius(game);
  const dc = col - game.player.col;
  const dr = row - game.player.row;
  if (Math.abs(dc) <= radius && Math.abs(dr) <= radius) return true;
  if (currentLamp(game) !== "copper" || Math.max(Math.abs(dc), Math.abs(dr)) !== radius + 1) return false;
  const cell = game.world[row]?.[col];
  if (!cell || !ORES.includes(cell.kind)) return false;
  const between = game.world[row - Math.sign(dr)]?.[col - Math.sign(dc)];
  return between?.kind === "stone";
}

export function groundName(row) {
  if (row <= 0) return "Surface";
  if (row <= 32) return "Copper country";
  if (row <= 64) return "Packed ground";
  if (row <= 88) return "Silver country";
  if (row <= 120) return "Worked ground";
  if (row < 144) return "Gold band";
  return "The door";
}

export function shaftFloor(game) {
  return game.world.length - 1;
}

export function claimProgress(game, row0, row1, span = 5) {
  const left = START_COL - span;
  const right = START_COL + span;
  const need = (row1 - row0 + 1) * (right - left + 1);
  let dug = 0;
  const floor = shaftFloor(game);
  for (let row = row0; row <= row1; row += 1) {
    for (let col = left; col <= right; col += 1) {
      if (row <= floor && !game.world[row]?.[col]) dug += 1;
    }
  }
  return { dug, need, ready: dug >= need };
}

export function restoreGame(storage, seed = "gm-001") {
  const game = createGame(seed);
  const saved = readSave(storage);
  if (!saved) return game;
  applySave(game, saved);
  game.notice = game.inUnder
    ? "Under the lid. The claim is above you."
    : game.inWorks
    ? "The Works are open. The threshold is behind you."
    : game.inMine
    ? "Western Chamber Mine. Copper, silver, and gold seams run through the western stone."
    : game.inRoom
    ? "The Crystal Chamber lies beyond the mine."
    : game.player.row === 0
      ? "Surface Camp. The bank and the shaft are where you left them."
      : `Back in the shaft at depth ${game.player.row}. T returns to the surface. B deposits.`;
  return game;
}

export function snapshot(game) {
  const cleared = [];
  const damaged = [];
  const visited = [...game.visited].map((key) => key.split(",").map(Number));
  for (let row = 0; row < game.world.length; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const cell = game.world[row][col];
      if (!cell) cleared.push([col, row]);
      else if (BLOCK_HP[cell.kind] > 1 && cell.hp < BLOCK_HP[cell.kind]) damaged.push([col, row, cell.hp]);
    }
  }
  return {
    v: 1,
    cols: COLS,
    bestDepth: game.bestDepth,
    runs: game.runs,
    bank: { ...game.bank },
    storehouse: game.storehouse === true,
    smelter: game.smelter === true,
    smelterQueue: (game.smelterQueue || []).map((job) => ({ ore: job.ore, ready: job.ready })),
    boundSack: game.boundSack === true,
    plate: game.plate === true,
    worksPhase: game.worksPhase === "seating" || game.worksPhase === "answering" || game.worksPhase === "open" ? game.worksPhase : "shut",
    inWorks: game.inWorks === true && game.worksPhase === "open",
    worksSpot: game.worksSpot ? { col: game.worksSpot.col, row: game.worksSpot.row, facing: game.worksSpot.facing || "up" } : null,
    worksCleared: game.worksCleared.map((spot) => [spot[0], spot[1]]),
    worksDamaged: game.worksDamaged.map((spot) => [spot[0], spot[1], spot[2]]),
    founderPick: game.founderPick === true,
    sealOpen: game.sealOpen === true,
    lidCut: game.lidCut === true,
    inUnder: game.inUnder === true && game.lidCut === true,
    underSpot: game.underSpot ? { col: game.underSpot.col, row: game.underSpot.row, facing: game.underSpot.facing || "up" } : null,
    underCleared: (game.underCleared || []).map((spot) => [spot[0], spot[1]]),
    underDamaged: (game.underDamaged || []).map((spot) => [spot[0], spot[1], spot[2]]),
    lightSeen: game.lightSeen === true,
    cutSeen: game.cutSeen === true,
    underBest: game.underBest || 0,
    readWorked: game.readWorked === true,
    readWorks: game.readWorks === true,
    readNotch: game.readNotch === true,
    lastRegion: game.lastRegion || "",
    veinSeen: game.veinSeen === true,
    goldPocket: game.goldPocket === true,
    pocketSeen: game.pocketSeen === true,
    goldSeam: game.goldSeam === true,
    seamSeen: game.seamSeen === true,
    pick: currentPick(game),
    lamp: currentLamp(game),
    pickaxeBench: currentPick(game) === "silver" || currentPick(game) === "gold",
    blueprint: game.blueprint === true,
    signalPost: game.signalPost === true,
    archive: game.archive === true,
    doorSeen: game.doorSeen === true,
    doorPhase: game.doorPhase === "fit" || game.doorPhase === "opening" || game.doorPhase === "open" ? game.doorPhase : "closed",
    inRoom: game.inRoom === true && game.doorPhase === "open",
    chamber: game.chamber ? { col: game.chamber.col, row: game.chamber.row, facing: game.chamber.facing || "up" } : null,
    regionCleared: game.regionCleared.map((spot) => [spot[0], spot[1]]),
    inMine: game.inMine === true && game.inRoom === true && game.doorPhase === "open",
    mineSpot: game.mineSpot ? { col: game.mineSpot.col, row: game.mineSpot.row, facing: game.mineSpot.facing || "left" } : null,
    mineCleared: snapshotMineCleared(game),
    mineDamaged: snapshotMineDamaged(game),
    mineVisited: [...(game.mineVisited || [])].map((key) => key.split(",").map(Number)),
    mineFound: (game.mineFound || []).map((spot) => [spot[0], spot[1], spot[2]]),
    mineSeen: game.mineSeen === true,
    cavernSeen: game.cavernSeen === true,
    settlementSeen: game.settlementSeen === true,
    gateSeen: game.gateSeen === true,
    deepCamp: game.deepCamp ? { col: game.deepCamp.col, row: game.deepCamp.row } : null,
    camp: snapshotCamp(game),
    seed: game.seed,
    sack: { ...game.sack },
    player: { ...game.player },
    opened: shaftFloor(game),
    visited,
    cleared,
    damaged,
    discoveries: {
      ores: { ...game.discoveries.ores },
      found: [...game.discoveries.found],
      milestones: [...game.discoveries.milestones],
    },
  };
}

function columnShift(saved) {
  const cols = [];
  if (Number.isInteger(saved.player?.col)) cols.push(saved.player.col);
  if (Number.isInteger(saved.deepCamp?.col)) cols.push(saved.deepCamp.col);
  if (saved.camp?.region === "claim" && Number.isInteger(saved.camp?.col)) cols.push(saved.camp.col);
  for (const entry of saved.cleared || []) if (Number.isInteger(entry?.[0])) cols.push(entry[0]);
  for (const entry of saved.damaged || []) if (Number.isInteger(entry?.[0])) cols.push(entry[0]);
  for (const entry of saved.visited || []) if (Number.isInteger(entry?.[0])) cols.push(entry[0]);
  if (saved.cols === COLS || !cols.length || cols.some((col) => col < 0)) return 0;
  const max = Math.max(...cols);
  if ((saved.cols == null || saved.cols === CORE_COLS) && max < CORE_COLS) return WING;
  if ((saved.cols == null || saved.cols === PREVIOUS_COLS) && max < PREVIOUS_COLS) return OUTER_WING;
  return 0;
}

export function applySave(game, saved) {
  if (!saved || saved.v !== 1) return game;
  const slide = columnShift(saved);
  game.seed = saved.seed || game.seed;
  game.world = generateShaft(game.seed, saved.opened || BAND);
  game.bestDepth = saved.bestDepth || 0;
  game.runs = saved.runs || 0;
  game.bank = { ...emptyBank(), ...(saved.bank || {}) };
  game.sack = { ...emptySack(), ...(saved.sack || {}) };
  game.storehouse = saved.storehouse === true;
  game.smelter = saved.smelter === true;
  game.smelterQueue = Array.isArray(saved.smelterQueue)
    ? saved.smelterQueue.filter((job) => ORES.includes(job?.ore) && Number.isFinite(job.ready)).map((job) => ({ ore: job.ore, ready: job.ready }))
    : [];
  game.boundSack = saved.boundSack === true;
  game.plate = saved.plate === true;
  game.worksPhase = saved.worksPhase === "seating" || saved.worksPhase === "answering" || saved.worksPhase === "open" ? saved.worksPhase : "shut";
  game.founderPick = saved.founderPick === true;
  game.sealOpen = saved.sealOpen === true;
  game.lidCut = saved.lidCut === true;
  game.lightSeen = saved.lightSeen === true;
  game.cutSeen = saved.cutSeen === true;
  game.underBest = saved.underBest || 0;
  game.readWorked = saved.readWorked === true;
  game.readWorks = saved.readWorks === true;
  game.readNotch = saved.readNotch === true;
  game.lastRegion = ["claim", "chamber", "works", "seal", "under", "cut"].includes(saved.lastRegion) ? saved.lastRegion : "";
  game.underCleared = Array.isArray(saved.underCleared) ? saved.underCleared.filter((spot) => Number.isInteger(spot?.[0]) && Number.isInteger(spot?.[1])).map((spot) => [spot[0], spot[1]]) : [];
  game.underDamaged = Array.isArray(saved.underDamaged) ? saved.underDamaged.filter((spot) => Number.isInteger(spot?.[0]) && Number.isInteger(spot?.[1]) && Number.isInteger(spot?.[2])).map((spot) => [spot[0], spot[1], spot[2]]) : [];
  game.underSpot = saved.underSpot && Number.isInteger(saved.underSpot.col) && Number.isInteger(saved.underSpot.row)
    ? { col: saved.underSpot.col, row: saved.underSpot.row, facing: saved.underSpot.facing || "up" }
    : null;
  game.under = null;
  game.inUnder = saved.inUnder === true && game.lidCut;
  game.veinSeen = saved.veinSeen === true;
  game.worksCleared = readWorksCleared(saved.worksCleared);
  game.worksDamaged = readWorksDamaged(saved.worksDamaged);
  game.worksSpot = readWorksSpot(saved.worksSpot);
  game.works = null;
  game.inWorks = saved.inWorks === true && game.worksPhase === "open";
  game.goldPocket = saved.goldPocket === true;
  game.pocketSeen = saved.pocketSeen === true;
  game.goldSeam = saved.goldSeam === true;
  game.seamSeen = saved.seamSeen === true;
  game.pick = saved.pick === "copper" || saved.pick === "silver" || saved.pick === "gold"
    ? saved.pick
    : saved.pickaxeBench === true
      ? "silver"
      : "starter";
  game.pickaxeBench = game.pick === "silver" || game.pick === "gold";
  game.lamp = saved.lamp === "founder" || saved.lamp === "copper" ? saved.lamp : "starter";
  game.blueprint = saved.blueprint === true;
  game.swingUntil = 0;
  game.signalPost = saved.signalPost === true;
  game.archive = saved.archive === true;
  if (game.archive) openGoldPocket(game);
  if (game.plate) openWorksVein(game);
  if (game.worksPhase === "open") openGoldSeam(game);
  game.doorSeen = saved.doorSeen === true;
  game.doorPhase = saved.doorPhase === "fit" || saved.doorPhase === "opening" || saved.doorPhase === "open" ? saved.doorPhase : "closed";
  game.inRoom = saved.inRoom === true && game.doorPhase === "open";
  game.region = null;
  game.regionCleared = readRegionCleared(saved.regionCleared);
  game.mine = null;
  game.mineCleared = readMineCleared(saved.mineCleared);
  game.mineDamaged = readMineDamaged(saved.mineDamaged);
  game.mineVisited = new Set(readMineVisited(saved.mineVisited).map((spot) => `${spot[0]},${spot[1]}`));
  game.mineFound = readMineFound(saved.mineFound);
  game.mineSpot = readMineSpot(saved.mineSpot);
  game.mineSeen = saved.mineSeen === true;
  game.inMine = saved.inMine === true && game.inRoom === true && game.doorPhase === "open";
  game.cavernSeen = saved.cavernSeen === true;
  game.settlementSeen = saved.settlementSeen === true;
  game.gateSeen = saved.gateSeen === true;
  game.chamber = readChamber(saved.chamber);
  if (game.inRoom) ensureRegion(game);
  if (game.inMine) ensureMine(game);
  if (game.inUnder) {
    game.inWorks = false;
    game.inRoom = false;
    game.inMine = false;
    ensureUnder(game);
  } else if (game.inWorks) {
    game.inRoom = false;
    game.inMine = false;
    ensureWorks(game);
  }
  game.speech = null;
  game.discoveries = readDiscoveries(saved, game);
  game.freshMilestone = null;
  game.deepCamp = saved.deepCamp && Number.isInteger(saved.deepCamp.col) ? { col: saved.deepCamp.col + slide, row: saved.deepCamp.row } : null;
  game.camp = readCamp(saved.camp, slide);
  if (!game.camp && game.deepCamp) game.camp = { region: "claim", col: game.deepCamp.col, row: game.deepCamp.row };
  if (saved.player) {
    game.player.col = (saved.player.col ?? START_COL) + (Number.isInteger(saved.player.col) ? slide : 0);
    game.player.row = saved.player.row ?? 0;
    game.player.facing = saved.player.facing || "down";
  }
  for (const [col, row] of saved.cleared || []) {
    const shifted = col + slide;
    if (inBounds(shifted, row) && row > 0) game.world[row][shifted] = null;
  }
  for (const [col, row, hp] of saved.damaged || []) {
    const shifted = col + slide;
    const cell = inBounds(shifted, row) ? game.world[row]?.[shifted] : null;
    if (cell && BLOCK_HP[cell.kind] > 1) {
      const relic = cell.relic;
      game.world[row][shifted] = makeCell(cell.kind, hp);
      if (relic) game.world[row][shifted].relic = relic;
    }
  }
  ensureDiscoveries(game.world, game.seed, game.discoveries.found);
  if (game.plate) stampVeinNotes(game);
  const remembered = saved.visited || saved.cleared || [];
  containPlayer(game);
  game.visited = new Set(remembered.map(([col, row]) => `${col + slide},${row}`));
  game.visited.add(`${game.player.col},${game.player.row}`);
  return game;
}

function containPlayer(game) {
  const last = Math.max(0, game.world.length - 1);
  if (game.player.row > last) game.player.row = last;
  return game;
}

export function move(game, dir) {
  if (game.inUnder) return moveInUnder(game, dir);
  if (game.inWorks) return moveInWorks(game, dir);
  if (game.inMine) return moveInMine(game, dir);
  if (game.inRoom) return moveInRoom(game, dir);
  const step = STEP[dir];
  if (!step) return game;
  const col = game.player.col + step[0];
  const row = game.player.row + step[1];
  game.player.facing = dir;
  if (row >= game.world.length && !growShaft(game, row)) {
    game.notice = endOfShaft(game);
    return game;
  }
  const cell = at(game, col, row);
  if (cell?.kind === "door") return inspectDoor(game);
  if (!inBounds(col, row) || (cell && cell.kind !== "surface")) {
    game.notice = cell ? "Dig that block first." : "The shaft ends there.";
    return game;
  }
  if (row < game.player.row) game.stats.walkBackSteps += 1;
  const fromSurface = game.player.row === 0 && row > 0;
  game.player.col = col;
  game.player.row = row;
  game.stats.moves += 1;
  markDepth(game);
  if (fromSurface) startRun(game);
  remember(game);
  const milestone = pullMilestone(game);
  const door = noticeDoor(game);
  const pocket = notePocket(game);
  const vein = noteVein(game);
  const marked = noteWorkedMark(game);
  game.notice = marked || milestone || door || pocket || vein || (dir === "up" ? "Climb." : "Move.");
  return game;
}

export function dig(game) {
  if (game.inUnder) return digUnder(game);
  if (game.inWorks) return digWorks(game);
  if (game.inMine) return digMine(game);
  if (game.inRoom) return digRegion(game);
  const step = STEP[game.player.facing] || STEP.down;
  const col = game.player.col + step[0];
  const row = game.player.row + step[1];
  if (row >= game.world.length && !growShaft(game, row)) {
    game.notice = endOfShaft(game);
    return game;
  }
  const cell = at(game, col, row);
  if (cell?.kind === "door") return inspectDoor(game);
  if (!cell) {
    game.notice = "Nothing to dig.";
    return game;
  }
  if (cell.kind === "surface") {
    game.notice = "The camp stays where it is.";
    return game;
  }
  if (ORES.includes(cell.kind) && sackCount(game.sack) >= sackCap(game)) {
    game.notice = game.storehouse
      ? "The sack is full. Stand on your camp and press B, or press T, then B."
      : "The sack is full. Press T, then B to deposit.";
    return game;
  }
  const struck = cell.kind;
  cell.hp -= strikeDamage(game, struck);
  armSwing(game);
  game.stats.digs += 1;
  if (cell.hp > 0) {
    game.notice = struck === "stone" ? "The stone holds." : struck === "seam" ? "The seam holds." : struck === "ancient" ? "The ancient stone holds." : `The ${struck} holds.`;
    return game;
  }
  const kind = cell.kind;
  const note = cell.note || "";
  const relicId = cell.relic;
  game.world[row][col] = null;
  const lines = [];
  const found = relicId ? claimRelic(game, relicId, row) : null;
  if (found?.lines) {
    lines.push(...found.lines);
    say(game, SPEECH.relic);
  }
  if (ORES.includes(kind)) {
    game.sack[kind] += 1;
    emit(EVENTS.ORE_BROKEN, { ore: kind, depth: game.player.row, count: game.sack[kind] });
    if (!game.discoveries.ores[kind]) {
      game.discoveries.ores[kind] = true;
      lines.push(oreDiscoveryNotice(kind));
      say(game, SPEECH[kind]);
    } else lines.push(note ? `${note} Sack ${sackCount(game.sack)}/${sackCap(game)}.` : `Collected ${kind}. Sack ${sackCount(game.sack)}/${sackCap(game)}.`);
  } else if (!lines.length) lines.push(kind === "stone" ? "Stone cleared." : kind === "seam" ? "Seam cleared." : kind === "ancient" ? (note || "Ancient stone cleared.") : "Dirt cleared.");
  if (game.player.facing === "down") {
    const fromSurface = game.player.row === 0;
    game.player.col = col;
    game.player.row = row;
    markDepth(game);
    if (fromSurface) startRun(game);
    remember(game);
  }
  const milestone = pullMilestone(game);
  if (milestone) lines.push(milestone);
  const door = noticeDoor(game);
  if (door) lines.push(door);
  const pocket = notePocket(game);
  if (pocket) lines.push(pocket);
  const vein = noteVein(game);
  if (vein) lines.push(vein);
  const seam = noteGoldSeam(game);
  if (seam) lines.push(seam);
  const marked = noteWorkedMark(game);
  if (marked) lines.push(marked);
  game.notice = lines.join("\n");
  return game;
}

function notePocket(game) {
  if (!game.goldPocket || game.pocketSeen || game.inRoom) return "";
  const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => {
    const cell = at(game, game.player.col + dc, game.player.row + dr);
    return cell?.kind === "seam";
  });
  if (!near) return "";
  game.pocketSeen = true;
  say(game, "Gold in the wall...");
  return "The west wall is a gold pocket. The station takes 12 gold.";
}

export function fastTravel(game) {
  if (game.inUnder || game.inWorks || game.inRoom || game.player.row > 0) {
    game.lastRegion = game.inUnder ? "under" : game.inWorks ? "works" : game.inRoom ? "chamber" : "claim";
  }
  if (game.inUnder) game.inUnder = false;
  if (game.inWorks) game.inWorks = false;
  if (game.inMine) game.inMine = false;
  if (game.inRoom) game.inRoom = false;
  if (game.player.row === 0 && game.player.col === START_COL) {
    const carrying = sackCount(game.sack) > 0;
    game.notice = carrying
      ? "Surface Camp. Press B to deposit."
      : game.lastRegion
        ? "Surface Camp. The survey can return you to the open way."
        : "Already at Surface Camp.";
    return game;
  }
  const depth = game.player.row;
  game.player.col = START_COL;
  game.player.row = 0;
  game.player.facing = "down";
  game.stats.travels += 1;
  emit(EVENTS.RUN_RETURNED, { depth, sack: { ...game.sack } });
  remember(game);
  const carrying = sackCount(game.sack) > 0;
  const fromSide = game.lastRegion === "under" || game.lastRegion === "works" || game.lastRegion === "chamber";
  game.notice = carrying && game.deepCamp
    ? "Surface Camp. Deposit the sack, then press R to return to camp."
    : carrying
      ? "Surface Camp. Press B to deposit."
      : fromSide
        ? "Surface Camp. The survey can return you to the open way."
        : "Surface Camp.";
  return game;
}

export function buildStorehouse(game) {
  if (game.storehouse) {
    game.notice = "The Storehouse is standing.";
    return game;
  }
  if (!game.discoveries.ores.silver) {
    game.notice = `Discover silver. Silver country begins at depth 65. The Storehouse takes ${STOREHOUSE_COPPER} banked copper.`;
    return game;
  }
  const banked = game.bank.copper || 0;
  if (banked < STOREHOUSE_COPPER) {
    const short = STOREHOUSE_COPPER - banked;
    const held = game.sack.copper || 0;
    const deposit = held > 0 ? ` ${held} copper is still in the sack. Press B to deposit.` : "";
    game.notice = `The Storehouse needs ${STOREHOUSE_COPPER} banked copper. ${banked} banked, ${short} still to bring up.${deposit}`;
    return game;
  }
  if (game.player.row !== 0) {
    game.notice = "Build the Storehouse at Surface Camp. Press T.";
    return game;
  }
  game.bank.copper -= STOREHOUSE_COPPER;
  game.storehouse = true;
  game.notice = `Storehouse built. ${STOREHOUSE_COPPER} copper spent. You can now deposit ore at the Claim Deep Camp desk and at your active camp.`;
  return game;
}

function holdPick(game, id) {
  game.pick = id;
  game.pickaxeBench = id === "silver" || id === "gold";
}

export function storehouseGoal(game) {
  const banked = game.bank?.copper || 0;
  return {
    silver: game.discoveries?.ores?.silver === true,
    banked,
    remain: Math.max(0, STOREHOUSE_COPPER - banked),
    text: "BUILD YOUR STOREHOUSE — Discover silver, then collect and bank 24 copper to build your Storehouse at Surface Camp.",
  };
}

export function silverPickGoal(game) {
  const depth = game.bestDepth || 0;
  const banked = game.bank?.silver || 0;
  return {
    depth,
    banked,
    remain: Math.max(0, BENCH_SILVER - banked),
    text: "FORGE THE SILVER PICK — Reach depth 96 and bank 24 silver. Return to Surface Camp to forge your Silver Pick.",
  };
}

export function archiveGoal(game) {
  return {
    depth: game.bestDepth || 0,
    built: game.archive === true,
    text: "DISCOVER THE FIRST GCOIN — Reach depth 144 and return to Surface Camp. Raise the Archive to name the mysterious material.",
  };
}

export function copperGoal(game) {
  const depth = game.bestDepth || 0;
  const banked = game.bank?.copper || 0;
  const remain = Math.max(0, COPPER_PICK_COPPER - banked);
  const home = game.player?.row === 0 && !game.inRoom && !game.inWorks && !game.inUnder;
  if (depth < 32) return { phase: "depth", text: "Keep digging toward depth 32.", depth, banked, remain };
  if (remain > 0) return { phase: "bank", text: `Bank ${remain} more copper.`, depth, banked, remain };
  if (!home) return { phase: "camp", text: "Return to camp to forge your Copper Pick.", depth, banked, remain };
  return { phase: "forge", text: "Forge the copper pick. Copper then breaks in one hit.", depth, banked, remain };
}

export function craftCopperPick(game) {
  const held = currentPick(game);
  if (held !== "starter") {
    game.notice = "A stronger pick is already in hand.";
    return game;
  }
  if ((game.bestDepth || 0) < 32) {
    game.notice = `Reach depth 32. The pick takes ${COPPER_PICK_COPPER} banked copper.`;
    return game;
  }
  const banked = game.bank.copper || 0;
  if (banked < COPPER_PICK_COPPER) {
    const short = COPPER_PICK_COPPER - banked;
    const sack = game.sack.copper || 0;
    const deposit = sack > 0 ? ` ${sack} copper is still in the sack. Press B to deposit.` : "";
    game.notice = `The copper pick needs ${COPPER_PICK_COPPER} banked copper. ${banked} banked, ${short} still to bring up.${deposit}`;
    return game;
  }
  if (game.player.row !== 0) {
    game.notice = "Forge the copper pick at Surface Camp. Press T.";
    return game;
  }
  game.bank.copper -= COPPER_PICK_COPPER;
  holdPick(game, "copper");
  game.notice = `Copper pick forged. ${COPPER_PICK_COPPER} copper spent. Copper breaks in one hit.`;
  return game;
}

export function buildCopperLantern(game) {
  if (currentLamp(game) === "founder") {
    game.notice = "The Founder's Lantern is already in hand.";
    return game;
  }
  if (currentLamp(game) === "copper") {
    game.notice = "The copper lantern is lit. Ore shows through one layer of stone.";
    return game;
  }
  if (currentPick(game) === "starter") {
    game.notice = "The copper lantern waits on the copper pick.";
    return game;
  }
  if (game.player.row !== 0 || game.inRoom || game.inWorks) {
    game.notice = "Light the lantern at Surface Camp. Press T.";
    return game;
  }
  const banked = game.bank.copper || 0;
  if (banked < LAMP_COPPER) {
    const verb = banked === 1 ? "is" : "are";
    game.notice = `The copper lantern needs ${LAMP_COPPER} banked copper. ${banked} ${verb} banked.`;
    return game;
  }
  game.bank.copper -= LAMP_COPPER;
  game.lamp = "copper";
  game.notice = "Copper lantern lit. 8 copper spent. Ore shows through one layer of stone.";
  return game;
}

export function lanternStep(game) {
  const lamp = currentLamp(game);
  if (lamp === "founder") return { act: "", label: "Founder's Lantern", disabled: true };
  if (lamp === "copper") return { act: "", label: "Lantern lit", disabled: true };
  if (currentPick(game) === "starter") return { act: "", label: "Needs the Copper Pick.", disabled: true };
  const banked = game.bank?.copper || 0;
  const short = Math.max(0, LAMP_COPPER - banked);
  const home = (game.player?.row || 0) === 0 && !game.inRoom && !game.inWorks;
  if (short > 0) {
    const held = game.sack?.copper || 0;
    return { act: home && held > 0 ? "bank" : "", label: `Bank ${short} more copper`, disabled: !(home && held > 0) };
  }
  if (!home) return { act: "travel", label: "Return to Surface Camp.", disabled: false };
  return { act: "lantern", label: "Light lantern", disabled: false };
}

export function firstGcoinStatus(game) {
  if (game?.doorPhase === "fit" || game?.doorPhase === "opening" || game?.doorPhase === "open") return "Used";
  if (game?.discoveries?.found?.includes(FIRST_GCOIN)) return "Collected";
  if (game?.archive) return "Discovered";
  return "";
}

export function firstGcoinHeld(game) {
  const status = firstGcoinStatus(game);
  return status === "Collected" || status === "Used";
}

function pocketGoldLeft(game) {
  let left = 0;
  for (let dy = 0; dy < POCKET_H; dy += 1) {
    for (let dx = 0; dx < POCKET_W; dx += 1) {
      if (game.world?.[POCKET_ROW + dy]?.[POCKET_COL + dx]?.kind === "gold") left += 1;
    }
  }
  return left;
}

export function signalStep(game) {
  if (game.signalPost) return { act: "", label: "Signal standing", disabled: true };
  const pick = currentPick(game);
  if (pick !== "silver" && pick !== "gold") return { act: "", label: "Needs the Silver Pick.", disabled: true };
  if (!game.archive) return { act: "", label: "Needs the Archive.", disabled: true };
  const home = (game.player?.row || 0) === 0 && !game.inRoom && !game.inWorks && !game.inUnder;
  const gold = game.bank?.gold || 0;
  const held = game.sack?.gold || 0;
  const short = Math.max(0, SIGNAL_GOLD - gold);
  if (short > 0) {
    if (held > 0) {
      if (!home) return { act: "travel", label: "Return to Surface Camp.", disabled: false };
      return { act: "bank", label: "Deposit your gold.", disabled: false };
    }
    if (game.goldPocket && pocketGoldLeft(game) > 0 && gold + held < SIGNAL_GOLD) {
      return { act: "", label: "Find gold in the west pocket, depths 122–131.", disabled: true };
    }
    if (gold + held < SIGNAL_GOLD) {
      return { act: "", label: "Mine remaining gold in the deep claim below depth 108.", disabled: true };
    }
    return { act: "", label: `Bank ${short} more gold.`, disabled: true };
  }
  if (!home) return { act: "travel", label: "Return to Surface Camp.", disabled: false };
  return { act: "signal", label: "Build Signal Post", disabled: false };
}

export function packView(game) {
  const sack = game.sack || {};
  const bank = game.bank || {};
  const carried = (sack.copper || 0) + (sack.silver || 0) + (sack.gold || 0);
  const cap = sackCap(game);
  const pick = currentPick(game);
  const lamp = currentLamp(game);
  const gear = [
    `Pick: ${PICKS[pick]?.name || "Starter pick"}`,
    `Lantern: ${lamp === "founder" ? "Founder's Lantern" : lamp === "copper" ? "Copper lantern" : "Starter lamp"}`,
    `Sack: ${cap}`,
  ];
  if (game.discoveries?.found?.includes(ANCIENT_PACK)) gear.push("Ancient Mining Pack: Equipped.");
  const found = [];
  if (game.archive) {
    found.push("First GCoin");
    found.push(`Status: ${firstGcoinStatus(game)}.`);
  }
  if (game.blueprint) found.push(game.smelter ? "Blueprint: Used." : "Blueprint: At camp.");
  if (game.plate) found.push(game.worksPhase === "open" ? "Smelted Plate: Used." : "Smelted Plate: In the log.");
  if (game.founderPick) found.push("Founder's Pick: In hand. It does not replace the mining pick.");
  if (lamp === "founder") found.push("Founder's Lantern: Equipped.");
  return {
    sack: [
      `Copper: ${sack.copper || 0}`,
      `Silver: ${sack.silver || 0}`,
      `Gold: ${sack.gold || 0}`,
      `Carried: ${carried} / ${cap}`,
      `Space: ${Math.max(0, cap - carried)}`,
    ],
    bank: [
      `Copper: ${bank.copper || 0}`,
      `Silver: ${bank.silver || 0}`,
      `Gold: ${bank.gold || 0}`,
      `Copper bars: ${bank.copperBar || 0}`,
      `Silver bars: ${bank.silverBar || 0}`,
      `Gold bars: ${bank.goldBar || 0}`,
    ],
    gear,
    found: found.length ? found : ["Nothing unusual yet."],
  };
}

export function currentObjective(game) {
  const pick = currentPick(game);
  if (pick === "starter") return copperGoal(game).text;
  if (currentLamp(game) === "starter") return "Light the copper lantern at camp. 8 copper. Ore shows through one layer of stone.";
  if (!game.storehouse) return storehouseGoal(game).text;
  if (pick === "copper") return silverPickGoal(game).text;
  if (!game.archive) return archiveGoal(game).text;
  if (!game.signalPost) return signalStep(game).label;
  if (game.doorPhase !== "open") return firstGcoinHeld(game)
    ? "Return to the Ancient Door at depth 144."
    : "Take the first GCoin at the Archive.";
  if (!game.blueprint) return "The forge is north through the chamber. The blueprint is there. It builds the smelter at camp.";
  if (!game.smelter) return "Build the smelter at camp. 8 copper and 4 silver. Ore becomes bars.";
  if (!game.boundSack) return "Fit the bound sack at camp. 4 copper bars. The sack holds 12.";
  if (!game.plate) return "Set the smelted plate at camp. 3 silver bars. The gate can take it.";
  if (game.worksPhase !== "open") return "The gate is at the north end of the chamber. It wants the plate and 2 gold bars. It opens the Works.";
  if (!game.founderPick) return "The Founder's Pick is in the first hall, past the collapse. It opens the seal.";
  if (!game.sealOpen) return "The seal is at the north of the Works. Swing it with the Founder's Pick. The way down stays shut until the next swing.";
  if (!game.lidCut) return "Swing the open seal. Depth 144 is a lid. The swing opens the ground under the door.";
  if (currentLamp(game) !== "founder") return "A lantern was left under the lid, in the west rest. It reads the old cuts.";
  if (!game.lightSeen) return "Follow the light under the lid. It is still burning. The way is north.";
  if (!game.cutSeen) return "The cut is north of the light. Look at it. It stays shut.";
  return cutReadObjective(game);
}

function inClaim(game) {
  return !game.inRoom && !game.inMine && !game.inWorks && !game.inUnder;
}

function cutsReadCount(game) {
  return [game.readWorked, game.readWorks, game.readNotch].filter(Boolean).length;
}

function cutGuide(game) {
  if (!game.readWorked) {
    const onRow = inClaim(game) && game.player?.row === 48;
    return {
      next: onRow
        ? "Move or Dig at depth 48 to read the worked mark."
        : "Go to Claim depth 48 with the Founder's Lantern.",
      button: onRow
        ? "Move or Dig at depth 48 to read the worked mark."
        : "Go to Claim depth 48 with the Founder's Lantern.",
      where: "Claim, depth 48",
      how: "Stand on any dug cell of the depth-48 row with the Founder's Lantern. Move or Dig to read the worked mark. No column is required.",
    };
  }
  if (!game.readWorks) {
    const inWorks = game.inWorks === true;
    return {
      next: inWorks
        ? "Bump the pale mark on the west wall of the north hall."
        : "Travel to the Works, north hall. Find the mark on the west wall.",
      button: inWorks
        ? "Bump the Works mark in the north hall."
        : "Travel to the Works to read the mark.",
      where: "Works, north hall, west wall",
      how: "In the Works north hall, face the pale cross-shaped mark on the west wall at column 3, row 3. Bump it or Dig against it.",
    };
  }
  const inUnder = game.inUnder === true;
  return {
    next: inUnder
      ? "Bump either pale wall notch with the Founder's Lantern."
      : "Return under the lid and find a wall notch.",
    button: inUnder
      ? "Bump either pale wall notch with the Founder's Lantern."
      : "Return under the lid and find a wall notch.",
    where: "Under the lid, west or east wall",
    how: "Under the lid, face either pale wall notch and bump it or Dig against it. The west notch is column 2, row 5. The east notch is column 6, row 6. Either one completes the reading.",
  };
}

export function cutMapFocus(game) {
  if (!game.cutSeen || currentLamp(game) !== "founder") return "";
  if (!game.readWorked) return "claim";
  if (!game.readWorks) return "works";
  if (!game.readNotch) return "under";
  return "";
}

function cutReadObjective(game) {
  const unread = [];
  if (!game.readWorked) unread.push("the worked mark at Claim depth 48");
  if (!game.readWorks) unread.push("the Works mark in the north hall");
  if (!game.readNotch) unread.push("a wall notch under the lid");
  if (unread.length === 3) return "Read the old cuts with the lantern. The worked mark is at Claim depth 48. The Works mark is on the west wall of the north hall. A notch is under the lid. The Deep Cut stays shut.";
  if (unread.length) return `Read the old cuts still unread: ${unread.join(", ")}. The Deep Cut stays shut.`;
  return "BETA EXPLORATION COMPLETE. The three ancient cuts have been read. You've reached the end of the current Genesis Miners: The Forgotten Path beta expedition. The Deep Cut remains sealed, waiting for what comes next.";
}

function cutChecks(game) {
  return [
    task(
      "Worked mark",
      game.readWorked === true,
      game.readWorked
        ? "Complete. Claim, depth 48."
        : "Incomplete. Claim, depth 48. Stand on the row with the Founder's Lantern and Move or Dig.",
    ),
    task(
      "Works mark",
      game.readWorks === true,
      game.readWorks
        ? "Complete. Works, north hall, west wall."
        : "Incomplete. Works, north hall, west wall. Column 3, row 3. Pale cross on dark stone. Bump or Dig.",
    ),
    task(
      "Under-lid notch",
      game.readNotch === true,
      game.readNotch
        ? "Complete. Either wall notch under the lid."
        : "Incomplete. Under the lid, west or east wall. Three pale vertical marks. Bump or Dig either notch.",
    ),
  ];
}

function cutCompleteNotice(game, line) {
  if (cutsReadCount(game) !== 3) return line;
  return `${line} BETA EXPLORATION COMPLETE. The three ancient cuts have been read. You've reached the end of the current Genesis Miners: The Forgotten Path beta expedition. The Deep Cut remains sealed, waiting for what comes next.`;
}

function atSurface(game) {
  return (game.player?.row || 0) === 0 && !game.inRoom && !game.inWorks && !game.inUnder;
}

function queuedBars(game, ore) {
  return (game.smelterQueue || []).filter((job) => job.ore === ore).length;
}

function ownedBars(game, ore) {
  return game.bank?.[`${ore}Bar`] || 0;
}

function goldBarsCommitted(game) {
  return ownedBars(game, "gold") + queuedBars(game, "gold");
}

function barGoal(ore) {
  if (ore === "copper") return BOUND_BARS;
  if (ore === "silver") return PLATE_BARS;
  return WORKS_BARS;
}

function metalName(ore) {
  return ore === "copper" ? "Copper" : ore === "silver" ? "Silver" : "Gold";
}

function task(label, done, detail) {
  return { label, done: done === true, detail };
}

function mission(id, title, text, where, checks, nextAction, unlock, depthMark = null, how = "") {
  return { id, title, text, where, checks, nextAction, unlock, depthMark, how };
}

function homeStep(game, readyLabel, act) {
  if (!atSurface(game)) return { act: "travel", label: "Return to Surface Camp.", disabled: false };
  return { act, label: readyLabel, disabled: false };
}

function oreNeedStep(game, ore, short, bankLabel) {
  const held = game.sack?.[ore] || 0;
  if (held > 0) {
    if (!atSurface(game) && !atDeepDesk(game) && !atActiveCamp(game)) {
      return { act: "travel", label: "Return to Surface Camp.", disabled: false };
    }
    return { act: "bank", label: `Deposit your ${ore}.`, disabled: false };
  }
  return { act: "", label: bankLabel || `Bank ${short} more ${ore}.`, disabled: true };
}

function barNeedStep(game, ore, barsShort) {
  const bars = game.bank?.[`${ore}Bar`] || 0;
  const needBars = barsShort;
  const oreNeed = needBars * BAR_ORE;
  const bankedOre = game.bank?.[ore] || 0;
  const heldOre = game.sack?.[ore] || 0;
  if (!game.smelter) return { act: "", label: "Build the Smelter first.", disabled: true };
  if (bars >= (ore === "copper" ? BOUND_BARS : ore === "silver" ? PLATE_BARS : WORKS_BARS) && ore !== "gold") {
    return homeStep(game, ore === "copper" ? "Fit bound sack" : "Set plate", ore === "copper" ? "bound" : "plate");
  }
  if (game.bank?.[`${ore}Bar`] >= (ore === "gold" ? WORKS_BARS : ore === "copper" ? BOUND_BARS : PLATE_BARS)) {
    return null;
  }
  if (ore === "gold" && goldBarsCommitted(game) >= WORKS_BARS) {
    return { act: "", label: "Wait for the gold bars.", disabled: true };
  }
  if (atSurface(game) && bankedOre >= BAR_ORE) {
    return { act: `smelt-${ore}`, label: `Smelt ${ore}`, disabled: false };
  }
  if (heldOre > 0) return oreNeedStep(game, ore, oreNeed, `Deposit your ${ore}.`);
  if (bankedOre > 0 && bankedOre < BAR_ORE) {
    return { act: "", label: `Bank ${BAR_ORE - bankedOre} more ${ore} to smelt a bar.`, disabled: true };
  }
  return { act: "", label: `Smelt ${needBars} more ${ore} ${needBars === 1 ? "bar" : "bars"} at the Smelter. Each bar takes ${BAR_ORE} ${ore}.`, disabled: true };
}

function barMissionNext(game, ore, need) {
  const owned = ownedBars(game, ore);
  const queued = queuedBars(game, ore);
  const left = Math.max(0, need - owned);
  const metal = ore;
  if (owned >= need) {
    if (ore === "gold") return "Return to the Chamber gate.";
    if (!atSurface(game)) return "Return to Surface Camp.";
    return ore === "copper" ? "Fit Bound Sack." : "Set Smelted Plate.";
  }
  if (queued > 0 && owned + queued >= need) {
    return `${metalName(ore)} bar queued. Wait for the bank.`;
  }
  if (!atSurface(game)) return `Return to Surface Camp. Press F to smelt ${left} more ${metal} ${left === 1 ? "bar" : "bars"}.`;
  if ((game.sack?.[ore] || 0) > 0 && (game.bank?.[ore] || 0) < BAR_ORE) return `Deposit your ${ore}.`;
  if ((game.bank?.[ore] || 0) < BAR_ORE) return `Bank ${BAR_ORE - (game.bank?.[ore] || 0)} more ${ore}.`;
  return `Press F at Surface Camp. Smelt ${left} more ${metal} ${left === 1 ? "bar" : "bars"}.`;
}

export function missionAct(game) {
  const pick = currentPick(game);
  const lamp = currentLamp(game);
  if (pick === "starter") {
    const goal = copperGoal(game);
    const sack = game.sack?.copper || 0;
    if (goal.phase === "depth") return { act: "", label: "Reach depth 32.", disabled: true };
    if (goal.phase === "camp") return { act: "travel", label: "Return to Surface Camp.", disabled: false };
    if (goal.phase === "bank" && atSurface(game) && sack > 0) return { act: "bank", label: "Bank more copper.", disabled: false };
    if (goal.phase === "bank") return { act: "", label: "Bank more copper.", disabled: true };
    return { act: "copper-pick", label: "Forge copper pick", disabled: false };
  }
  if (lamp === "starter") return lanternStep(game);
  if (!game.storehouse) {
    const goal = storehouseGoal(game);
    if (!goal.silver) return { act: "", label: "Discover silver.", disabled: true };
    if (goal.remain > 0 && atSurface(game) && (game.sack?.copper || 0) > 0) return { act: "bank", label: "Bank more copper.", disabled: false };
    if (goal.remain > 0) return oreNeedStep(game, "copper", goal.remain, "Bank more copper.");
    return homeStep(game, "Build Storehouse", "storehouse");
  }
  if (pick === "copper") {
    const goal = silverPickGoal(game);
    if (goal.depth < 96) return { act: "", label: "Reach depth 96.", disabled: true };
    if (goal.remain > 0 && atSurface(game) && (game.sack?.silver || 0) > 0) return { act: "bank", label: "Bank more silver.", disabled: false };
    if (goal.remain > 0) return oreNeedStep(game, "silver", goal.remain, "Bank more silver.");
    return homeStep(game, "Forge silver pick", "bench");
  }
  if (!game.archive) {
    const reached = (game.bestDepth || 0) >= 144 || hasUnknownMaterial(game);
    if (!reached) return { act: "", label: "Reach depth 144.", disabled: true };
    return homeStep(game, "Raise Archive", "archive");
  }
  if (!firstGcoinHeld(game)) {
    return homeStep(game, "Take the first GCoin", "gcoin");
  }
  if (!game.signalPost) return signalStep(game);
  if (game.doorPhase !== "open") {
    if (game.doorPhase === "fit" || game.doorPhase === "opening") return { act: "", label: "Wait beside the door.", disabled: true };
    const beside = Math.abs((game.player?.col || 0) - DOOR_COL) + Math.abs((game.player?.row || 0) - DOOR_ROW) === 1;
    if (beside && !game.inRoom) return { act: "", label: "Step into the door.", disabled: true };
    return { act: "", label: "Return to the Ancient Door at depth 144.", disabled: true };
  }
  if (!game.blueprint) return { act: "", label: "Walk north through the Chamber and bump the Forge.", disabled: true };
  if (!game.smelter) {
    const copper = game.bank?.copper || 0;
    const silver = game.bank?.silver || 0;
    if (copper < SMELTER_COPPER) return oreNeedStep(game, "copper", SMELTER_COPPER - copper, `Bank ${SMELTER_COPPER - copper} more copper.`);
    if (silver < SMELTER_SILVER) return oreNeedStep(game, "silver", SMELTER_SILVER - silver, `Bank ${SMELTER_SILVER - silver} more silver.`);
    return homeStep(game, "Build Smelter", "smelter");
  }
  if (!game.boundSack) {
    const bars = game.bank?.copperBar || 0;
    if (bars >= BOUND_BARS) return homeStep(game, "Fit bound sack", "bound");
    return barNeedStep(game, "copper", BOUND_BARS - bars);
  }
  if (!game.plate) {
    const bars = game.bank?.silverBar || 0;
    if (bars >= PLATE_BARS) return homeStep(game, "Set plate", "plate");
    return barNeedStep(game, "silver", PLATE_BARS - bars);
  }
  if (game.worksPhase !== "open") {
    const bars = game.bank?.goldBar || 0;
    if (bars < WORKS_BARS) {
      if (!atSurface(game) && ((game.bank?.gold || 0) >= BAR_ORE || (game.sack?.gold || 0) > 0 || bars > 0)) {
        return { act: "travel", label: "Return to Surface Camp.", disabled: false };
      }
      const step = barNeedStep(game, "gold", WORKS_BARS - bars);
      if (step && step.label.startsWith("Smelt") && veinGoldLeft(game).left > 0 && (game.bank?.gold || 0) < BAR_ORE && (game.sack?.gold || 0) === 0) {
        return { act: "", label: "Mine the east store, columns 37–38, depths 96–98.", disabled: true };
      }
      if (step) return step;
    }
    if (besideGate(game)) return { act: "", label: "Wait beside the north gate. The plate seats on its own.", disabled: true };
    return { act: "", label: "Walk to the north gate in the Chamber.", disabled: true };
  }
  if (!game.founderPick) return { act: "", label: "Walk the Works hall and bump the cradle.", disabled: true };
  if (!game.sealOpen) return { act: "", label: "Go north in the Works and swing the seal.", disabled: true };
  if (!game.lidCut) return { act: "", label: "Swing the open seal again at the north of the Works.", disabled: true };
  if (lamp !== "founder") return { act: "", label: "Go under the lid and walk into the west rest.", disabled: true };
  if (!game.lightSeen) return { act: "", label: "Walk north under the lid to the light.", disabled: true };
  if (!game.cutSeen) return { act: "", label: "Bump the northern face under the lid. It stays shut.", disabled: true };
  if (!game.readWorked || !game.readWorks || !game.readNotch) {
    return { act: "", label: cutGuide(game).button, disabled: true };
  }
  return { act: "", label: "The Deep Cut remains sealed.", disabled: true };
}

function nextMissionTitle(id, game) {
  const titles = {
    copper: ["Light the Copper Lantern", true],
    lantern: ["Build the Storehouse", true],
    storehouse: ["Forge the Silver Pick", true],
    silver: ["Discover the first GCoin", true],
    archive: ["Light the Signal Post", true],
    signal: ["Open the Ancient Door", game.doorSeen === true],
    door: ["Take the Blueprint", game.doorPhase === "open" || game.blueprint === true],
    blueprint: ["Build the Smelter", true],
    smelter: ["Fit the Bound Sack", true],
    sack: ["Set the Smelted Plate", true],
    plate: ["Open the Works Gate", true],
    gate: ["Take the Founder's Pick", game.worksPhase === "open" || game.founderPick === true],
    founder: ["Open the Seal", true],
    seal: ["Open the Lid", game.sealOpen === true],
    lid: ["Take the Founder's Lantern", game.lidCut === true],
    rest: ["Follow the Light", currentLamp(game) === "founder"],
    light: ["", false],
    cut: ["Read the Old Cuts", game.cutSeen === true],
  };
  const pair = titles[id];
  if (!pair || pair[1] !== true) return "";
  return pair[0];
}

export function missionNow(game) {
  const home = atSurface(game);
  const pick = currentPick(game);
  const lamp = currentLamp(game);
  if (pick === "starter") {
    const goal = copperGoal(game);
    const next = goal.phase === "depth"
      ? "Reach depth 32."
      : goal.phase === "bank"
        ? `Bank ${goal.remain} more copper.`
        : goal.phase === "camp"
          ? "Return to Surface Camp."
          : "Forge copper pick.";
    return mission(
      "copper",
      "Forge Copper Pick",
      "Reach depth 32 and bank 24 copper. Forge it at Surface Camp.",
      "Surface Camp",
      [
        task("Depth", goal.depth >= 32, `${Math.min(goal.depth, 32)} / 32`),
        task("Copper banked", goal.remain === 0, `${goal.banked} / ${COPPER_PICK_COPPER}`),
        task("At Surface Camp", home, home ? "Yes" : "No"),
      ],
      missionAct(game).label,
      "Copper breaks in one hit.",
      goal.depth >= 32 ? null : 32,
      "Copper is the brown ore in the upper claim. Dig it, press B to deposit, then forge at Surface Camp.",
    );
  }
  if (lamp === "starter") {
    const banked = game.bank?.copper || 0;
    const short = Math.max(0, LAMP_COPPER - banked);
    return mission(
      "lantern",
      "Light the Copper Lantern",
      "Bank 8 copper and light the lantern at Surface Camp.",
      "Surface Camp",
      [
        task("Copper pick", true, "In hand"),
        task("Copper banked", short === 0, `${banked} / ${LAMP_COPPER}`),
        task("At Surface Camp", home, home ? "Yes" : "No"),
      ],
      missionAct(game).label,
      "Ore shows through one layer of stone.",
      null,
      "Copper is the brown ore. Deposit 8 with B, then light the lantern at Surface Camp.",
    );
  }
  if (!game.storehouse) {
    const goal = storehouseGoal(game);
    const next = !goal.silver
      ? "Discover silver."
      : goal.remain > 0
        ? `Bank ${goal.remain} more copper.`
        : home
          ? "Build Storehouse."
          : "Return to Surface Camp.";
    return mission(
      "storehouse",
      "Build the Storehouse",
      "Discover silver, then bank 24 copper. Build the Storehouse at Surface Camp.",
      "Surface Camp",
      [
        task("Silver discovered", goal.silver, goal.silver ? "Yes" : "No"),
        task("Copper banked", goal.remain === 0, `${goal.banked} / ${STOREHOUSE_COPPER}`),
        task("At Surface Camp", home, home ? "Yes" : "No"),
      ],
      missionAct(game).label,
      "The Deep Camp can take a deposit.",
      null,
      "Silver is the pale ore from depth 36. After silver is found, bank 24 copper with B and build the Storehouse at Surface Camp.",
    );
  }
  if (pick === "copper") {
    const goal = silverPickGoal(game);
    const next = goal.depth < 96
      ? "Reach depth 96."
      : goal.remain > 0
        ? `Bank ${goal.remain} more silver.`
        : home
          ? "Forge silver pick."
          : "Return to Surface Camp.";
    return mission(
      "silver",
      "Forge the Silver Pick",
      "Reach depth 96 and bank 24 silver. Return to Surface Camp to forge it.",
      "Surface Camp",
      [
        task("Depth", goal.depth >= 96, `${Math.min(goal.depth, 96)} / 96`),
        task("Silver banked", goal.remain === 0, `${goal.banked} / ${BENCH_SILVER}`),
        task("At Surface Camp", home, home ? "Yes" : "No"),
      ],
      missionAct(game).label,
      "Stone breaks in one hit.",
      goal.depth >= 96 ? null : 96,
      "Silver is the pale ore. Reach depth 96, bank 24 silver with B, and forge at Surface Camp.",
    );
  }
  if (!game.archive) {
    const depth = game.bestDepth || 0;
    const reached = depth >= 144 || hasUnknownMaterial(game);
    const next = !reached ? "Reach depth 144." : home ? "Raise Archive." : "Return to Surface Camp.";
    return mission(
      "archive",
      "Discover the first GCoin",
      "Reach depth 144 and return to Surface Camp. Raise the Archive.",
      "Surface Camp",
      [
        task("Depth", reached, `${Math.min(depth, 144)} / 144`),
        task("At Surface Camp", home, home ? "Yes" : "No"),
      ],
      missionAct(game).label,
      "The Archive names the material. It costs nothing.",
      reached ? null : 144,
      "Keep the middle shaft to depth 144. Return to Surface Camp and raise the Archive. Then take the first GCoin.",
    );
  }
  if (!game.signalPost) {
    const gold = game.bank?.gold || 0;
    const short = Math.max(0, SIGNAL_GOLD - gold);
    return mission(
      "signal",
      "Light the Signal Post",
      "Find gold in the west pocket, bank 12 gold, and build the Signal Post at Surface Camp.",
      "The gold pocket, then Surface Camp",
      [
        task("First GCoin", firstGcoinHeld(game), firstGcoinStatus(game) || "Not yet"),
        task("Gold banked", short === 0, `${gold} / ${SIGNAL_GOLD}`),
        task("At Surface Camp", home, home ? "Yes" : "No"),
      ],
      missionAct(game).label,
      "The door can take the first GCoin.",
      null,
      "Gold is the gold-colored ore. The west pocket is left of the shaft, depths 122–131, and holds eight gold nodes. Other natural gold appears in the deep claim below depth 108. Deposit with B. Build at Surface Camp.",
    );
  }
  if (game.doorPhase !== "open") {
    const beside = Math.abs((game.player?.col || 0) - DOOR_COL) + Math.abs((game.player?.row || 0) - DOOR_ROW) === 1;
    const next = game.doorPhase === "fit" || game.doorPhase === "opening"
      ? "Wait beside the door."
      : !firstGcoinHeld(game)
        ? "Take the first GCoin at the Archive."
        : beside
          ? "Step into the door."
          : "Return to the Ancient Door at depth 144.";
    return mission(
      "door",
      "Open the Ancient Door",
      "The door is at depth 144, to the right of the shaft. The first GCoin opens it.",
      "Depth 144, right of the shaft",
      [
        task("First GCoin", firstGcoinHeld(game), firstGcoinStatus(game) || "Not yet"),
        task("Signal Post", true, "Lit"),
        task("At the door", beside || game.doorPhase === "fit" || game.doorPhase === "opening", beside ? "Yes" : "No"),
      ],
      missionAct(game).label,
      "The way beyond the door opens.",
      null,
      "The Ancient Door is at depth 144, to the right of the shaft. Walk beside it and step in. The first GCoin opens it.",
    );
  }
  if (!game.blueprint) {
    return mission(
      "blueprint",
      "Take the Blueprint",
      "Walk north through the open door and bump the forge.",
      "The forge, north of the door",
      [task("Blueprint", false, "Still in the forge")],
      missionAct(game).label,
      "The smelter can be built at camp.",
      null,
      "Walk north through the Chamber and bump the Forge. The blueprint returns with you to camp.",
    );
  }
  if (!game.smelter) {
    const copper = game.bank?.copper || 0;
    const silver = game.bank?.silver || 0;
    const ready = copper >= SMELTER_COPPER && silver >= SMELTER_SILVER;
    const next = !ready ? "Bank 8 copper and 4 silver." : home ? "Build the smelter." : "Return to Surface Camp.";
    return mission(
      "smelter",
      "Build the Smelter",
      "Build the smelter at Surface Camp. 8 copper and 4 silver.",
      "Surface Camp",
      [
        task("Blueprint", true, "At camp"),
        task("Copper banked", copper >= SMELTER_COPPER, `${copper} / ${SMELTER_COPPER}`),
        task("Silver banked", silver >= SMELTER_SILVER, `${silver} / ${SMELTER_SILVER}`),
        task("At Surface Camp", home && ready, home ? "Yes" : "No"),
      ],
      missionAct(game).label,
      "Three ore become one bar.",
      null,
      "The blueprint is required. Bank 8 copper and 4 silver with B. Build the Smelter at Surface Camp. Three ore become one bar.",
    );
  }
  if (!game.boundSack) {
    const bars = game.bank?.copperBar || 0;
    const queued = queuedBars(game, "copper");
    return mission(
      "sack",
      "Fit the Bound Sack",
      "Fit the bound sack at Surface Camp. 4 copper bars.",
      "Surface Camp",
      [
        task("Smelter", true, "Standing"),
        task("Copper bars", bars >= BOUND_BARS, `${bars} owned + ${queued} queued / ${BOUND_BARS} needed`),
        task("At Surface Camp", home && bars >= BOUND_BARS, home ? "Yes" : "No"),
      ],
      barMissionNext(game, "copper", BOUND_BARS),
      "The sack holds 12.",
      null,
      "Four copper bars are required. Three copper ore become one bar. Press F at Surface Camp and smelt the remaining bars. Fit the Bound Sack when 4 copper bars are in the bank.",
    );
  }
  if (!game.plate) {
    const bars = game.bank?.silverBar || 0;
    const queued = queuedBars(game, "silver");
    return mission(
      "plate",
      "Set the Smelted Plate",
      "Set the smelted plate at Surface Camp. 3 silver bars.",
      "Surface Camp",
      [
        task("Smelter", true, "Standing"),
        task("Silver bars", bars >= PLATE_BARS, `${bars} owned + ${queued} queued / ${PLATE_BARS} needed`),
        task("At Surface Camp", home && bars >= PLATE_BARS, home ? "Yes" : "No"),
      ],
      barMissionNext(game, "silver", PLATE_BARS),
      "The gate can take the plate.",
      null,
      "Three silver bars are required. Three silver ore become one bar. Press F at Surface Camp and smelt the remaining bars. Set the plate when 3 silver bars are in the bank.",
    );
  }
  if (game.worksPhase !== "open") {
    const bars = game.bank?.goldBar || 0;
    const queued = queuedBars(game, "gold");
    const there = besideGate(game);
    return mission(
      "gate",
      "Open the Works Gate",
      "The gate is at the north end, beyond the door. It wants the plate and 2 gold bars.",
      "The north gate",
      [
        task("Plate", true, "Set"),
        task("Gold bars", bars >= WORKS_BARS, `${bars} owned + ${queued} queued / ${WORKS_BARS} needed`),
        task("At the gate", there, there ? "Yes" : "No"),
      ],
      bars >= WORKS_BARS ? (there ? "Wait beside the north gate. The plate seats on its own." : "Walk to the north gate in the Chamber.") : barMissionNext(game, "gold", WORKS_BARS),
      "The Works open.",
      null,
      "Two gold bars are required. Three gold ore become one bar. Press F at Surface Camp and smelt the remaining bars. Return to the Chamber gate when 2 gold bars are in the bank. The first GCoin is not gold ore.",
    );
  }
  if (!game.founderPick) {
    return mission(
      "founder",
      "Take the Founder's Pick",
      "The Founder's Pick is in the first hall, past the collapse.",
      "The first hall",
      [task("Works", true, "Open"), task("Pick", false, "Still in the cradle")],
      missionAct(game).label,
      "The pick opens the seal. It does not replace your mining pick.",
      null,
      "Enter the Works and find the cradle in the first hall, past the collapse.",
    );
  }
  if (!game.sealOpen) {
    return mission(
      "seal",
      "Open the Seal",
      "The seal is at the north of the Works. Swing it. The way down stays shut until the next swing.",
      "North of the Works",
      [task("Founder's Pick", true, "In hand"), task("Seal", false, "Shut")],
      missionAct(game).label,
      "The seal opens. The way down stays shut until you swing again.",
      null,
      "Go to the north of the Works and swing the seal with the Founder's Pick.",
    );
  }
  if (!game.lidCut) {
    return mission(
      "lid",
      "Open the Lid",
      "Swing the open seal. The swing opens the ground under the door.",
      "The seal",
      [task("Seal", true, "Open"), task("Lid", false, "Shut")],
      missionAct(game).label,
      "The ground under the door opens.",
      null,
      "Swing the open seal again. The lid under the door opens.",
    );
  }
  if (lamp !== "founder") {
    return mission(
      "rest",
      "Take the Founder's Lantern",
      "A lantern was left under the lid, in the west rest.",
      "The west rest",
      [task("Lid", true, "Open"), task("Lantern", false, "Still in the rest")],
      missionAct(game).label,
      "The lantern reads the old cuts.",
      null,
      "Go under the lid and walk into the west rest.",
    );
  }
  if (!game.lightSeen) {
    return mission(
      "light",
      "Follow the Light",
      "Follow the light under the lid. The way is north.",
      "North under the lid",
      [task("Lantern", true, "In hand"), task("Light", false, "Ahead")],
      missionAct(game).label,
      "The light is seen.",
      null,
      "Walk north under the lid to the light.",
    );
  }
  if (!game.cutSeen) {
    return mission(
      "cut",
      "Look at the Cut",
      "The cut is north of the light. Look at it. It stays shut.",
      "North of the light",
      [task("Light", true, "Seen"), task("The cut", false, "Not seen")],
      missionAct(game).label,
      "The face stays shut.",
      null,
      "Walk north of the light and examine the northern face. It stays shut.",
    );
  }
  const unread = !game.readWorked || !game.readWorks || !game.readNotch;
  if (unread) {
    const guide = cutGuide(game);
    return mission(
      "readings",
      "READ THE OLD CUTS",
      `Three ancient marks remain in the mountain. ${cutsReadCount(game)} of 3 read. The Founder's Lantern is required. Current: ${guide.how}`,
      guide.where,
      cutChecks(game),
      guide.next,
      "The three cuts are kept. The face stays shut.",
      null,
      guide.how,
    );
  }
  return mission(
    "complete",
    "BETA EXPLORATION COMPLETE",
    "The three ancient cuts have been read. You've reached the end of the current Genesis Miners: The Forgotten Path beta expedition. The Deep Cut remains sealed, waiting for what comes next.",
    "The Deep Cut",
    cutChecks(game),
    "The Deep Cut remains sealed.",
    "The survey can keep the readings.",
    null,
    "The three cuts are read. The Deep Cut remains sealed.",
  );
}

export function missionBoard(game) {
  const current = missionNow(game);
  const done = [];
  if (currentPick(game) !== "starter") done.push("Forge Copper Pick");
  if (currentLamp(game) !== "starter") done.push("Light the Copper Lantern");
  if (game.storehouse) done.push("Build the Storehouse");
  if (currentPick(game) === "silver" || currentPick(game) === "gold") done.push("Forge the Silver Pick");
  if (game.archive) done.push("Discover the first GCoin");
  if (game.signalPost) done.push("Light the Signal Post");
  if (game.doorPhase === "open") done.push("Open the Ancient Door");
  if (game.blueprint) done.push("Take the Blueprint");
  if (game.smelter) done.push("Build the Smelter");
  if (game.boundSack) done.push("Fit the Bound Sack");
  if (game.plate) done.push("Set the Smelted Plate");
  if (game.worksPhase === "open") done.push("Open the Works Gate");
  if (game.founderPick) done.push("Take the Founder's Pick");
  if (game.sealOpen) done.push("Open the Seal");
  if (game.lidCut) done.push("Open the Lid");
  if (currentLamp(game) === "founder") done.push("Take the Founder's Lantern");
  if (game.lightSeen) done.push("Follow the Light");
  if (game.cutSeen) done.push("Look at the Cut");
  if (game.readWorked && game.readWorks && game.readNotch) done.push("Read the Old Cuts");
  return { current, done, nextTitle: current.id === "complete" ? "" : nextMissionTitle(current.id, game) };
}

function marker(map, id, name, detail, action, col, row, color) {
  return { map, id, name, detail, action, col, row, color };
}

function veinGoldLeft(game) {
  let left = 0;
  let seen = false;
  for (const [dx, dy] of [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]]) {
    const cell = game.world?.[VEIN_ROW + dy]?.[VEIN_COL + dx];
    if (!cell && !game.world?.[VEIN_ROW + dy]) continue;
    seen = true;
    if (cell?.kind === "gold") left += 1;
  }
  return { left, seen };
}

export function mapMarkers(game) {
  const owned = new Set(ownedMaps(game).map((item) => item.id));
  const rows = [];
  const board = missionNow(game);
  rows.push(marker("claim", "camp", "Surface Camp", "Crafts and the bank are here.", "Press T to return.", START_COL, 0, "#3ddc97"));
  if (game.deepCamp) {
    const activeHere = activeCamp(game)?.region === "claim" && activeCamp(game).col === game.deepCamp.col && activeCamp(game).row === game.deepCamp.row;
    rows.push(marker(
      "claim",
      "deep-camp",
      activeHere ? "Deep Camp" : "Deep Camp desk",
      game.storehouse ? "B deposits on this cell." : "Deposits wait until the Storehouse stands.",
      activeHere ? "Press T to return to Surface Camp. Press R there to return to this camp." : "",
      game.deepCamp.col,
      game.deepCamp.row,
      "#e8c36a",
    ));
  }
  const camp = activeCamp(game);
  if (camp?.region === "claim" && (!game.deepCamp || camp.col !== game.deepCamp.col || camp.row !== game.deepCamp.row)) {
    rows.push(marker(
      "claim",
      "active-camp",
      "Active Camp",
      `Claim, depth ${camp.row}.`,
      "Press T to return to Surface Camp. Press R there to return to this camp.",
      camp.col,
      camp.row,
      "#f4ead4",
    ));
  }
  if (camp?.region === "chamber" && owned.has("chamber")) {
    rows.push(marker(
      "chamber",
      "active-camp",
      "Active Camp",
      "Chamber.",
      "Press T to return to Surface Camp. Press R there to return to this camp.",
      camp.col + (game.doorPhase === "open" ? MINE_COLS : 0),
      camp.row,
      "#f4ead4",
    ));
  }
  if (camp?.region === "mine" && owned.has("chamber") && game.doorPhase === "open") {
    rows.push(marker(
      "chamber",
      "active-camp",
      "Active Camp",
      "Western Chamber Mine.",
      "Press T to return to Surface Camp. Press R there to return to this camp.",
      camp.col,
      camp.row,
      "#f4ead4",
    ));
  }
  if (Number.isInteger(board.depthMark)) {
    rows.push(marker("claim", "depth", `Depth ${board.depthMark}`, "The current mission's depth.", board.nextAction, START_COL, board.depthMark, "#e8c36a"));
  }
  if (game.goldPocket) {
    const pocket = pocketProgress(game);
    rows.push(marker(
      "claim",
      "pocket",
      pocketGoldLeft(game) === 0 ? "Pocket gold taken" : "Gold pocket",
      pocketGoldLeft(game) === 0
        ? "The west pocket gold is taken. Remaining gold is in the deep claim below depth 108. The Signal Post takes 12 banked gold."
        : `West wall, depths 122–131. ${pocketGoldLeft(game)} gold still in the pocket. The pocket holds eight gold. The Signal Post takes 12 banked gold.`,
      pocketGoldLeft(game) === 0 ? "Mine remaining gold in the deep claim below depth 108." : "Find gold in the west pocket, depths 122–131.",
      POCKET_COL + 3,
      POCKET_ROW + 4,
      "#e8c36a",
    ));
  }
  if (game.worksPhase === "open") {
    const left = seamGoldLeft(game);
    rows.push(marker(
      "claim",
      "gold-seam",
      left === 0 ? "Gold seam taken" : "Gold seam",
      left === 0
        ? "The east gold seam is taken. The Gold Pick is optional and takes 12 banked gold."
        : `East wall, depths 108–113. ${left} gold still in the seam. The Gold Pick is optional and takes 12 banked gold.`,
      left === 0 ? "" : "Mine the east gold seam.",
      GOLD_SEAM_COL + 3,
      GOLD_SEAM_ROW + 2,
      "#e8c36a",
    ));
  }
  if (game.plate) {
    const vein = veinGoldLeft(game);
    const taken = vein.seen && vein.left === 0;
    rows.push(marker(
      "claim",
      "vein",
      taken ? "Vein taken" : "East vein",
      taken ? "The six gold cells are gone." : "Columns 37 and 38, depths 96 through 98. Six gold. The gate wants 2 gold bars.",
      taken ? "" : "Mine the six gold cells.",
      VEIN_COL,
      VEIN_ROW,
      "#e8c36a",
    ));
  }
  if (game.doorSeen) {
    const open = game.doorPhase === "open";
    rows.push(marker(
      "claim",
      "door",
      "Ancient Door",
      open
        ? "The passage is open."
        : firstGcoinHeld(game) && game.signalPost
          ? "Return to the Ancient Door to use your GCoin."
          : "The Ancient Door requires the first GCoin and an active Signal Post.",
      open
        ? "Step into the door."
        : !firstGcoinHeld(game)
          ? "Take the first GCoin at the Archive."
          : !game.signalPost
            ? "Build the Signal Post at Surface Camp."
            : "Return to the Ancient Door at depth 144.",
      DOOR_COL,
      DOOR_ROW,
      open ? "#7ee0ff" : "#8a6840",
    ));
  }
  if (owned.has("chamber")) {
    rows.push(marker(
      "chamber",
      "forge",
      "Forge",
      game.blueprint ? "The blueprint is at camp." : "Bump the forge.",
      game.blueprint ? "" : "Bump the forge.",
      22 + (game.doorPhase === "open" ? MINE_COLS : 0),
      9,
      "#a86840",
    ));
    rows.push(marker(
      "chamber",
      "gate",
      "Gate",
      game.worksPhase === "open"
        ? "The gate is open. Step north."
        : game.plate
          ? "The gate wants the plate and 2 gold bars."
          : "The gate is shut.",
      game.worksPhase === "open" ? "Step north." : "",
      27 + (game.doorPhase === "open" ? MINE_COLS : 0),
      2,
      game.worksPhase === "open" ? "#7ee0ff" : "#8a6840",
    ));
    if (game.doorPhase === "open") {
      rows.push(marker(
        "chamber",
        "mine-gate",
        "Western Mine",
        "The seam tunnel west of the pocket. Walk west to enter.",
        "Walk west through the pocket.",
        MINE_COLS + MINE_GATE_COL,
        MINE_GATE_ROW,
        "#c4a574",
      ));
      const seen = new Set((game.mineFound || []).map((spot) => spot[2]));
      const mine = game.mine || generateMine(game.seed);
      for (const mark of mineLandmarks(mine)) {
        if (!seen.has(mark.kind) && !game.mineSeen) continue;
        if (!seen.has(mark.kind)) continue;
        rows.push(marker(
          "chamber",
          `seam-${mark.kind}`,
          `${mark.kind[0].toUpperCase()}${mark.kind.slice(1)} seam`,
          `A ${mark.kind} seam in the western mine.`,
          `Mine the ${mark.kind} seam.`,
          mark.col,
          mark.row,
          mark.kind === "gold" ? "#e8c36a" : mark.kind === "silver" ? "#d7d2c8" : "#d4844a",
        ));
      }
    }
  }
  if (owned.has("works")) {
    rows.push(marker(
      "works",
      "cradle",
      game.founderPick ? "Cradle" : "Founder's Pick",
      game.founderPick ? "The pick is in hand." : "The cradle is in the first hall.",
      game.founderPick ? "" : "Walk to the cradle.",
      4,
      5,
      "#c4a574",
    ));
    rows.push(marker(
      "works",
      "seal",
      "Seal",
      game.sealOpen ? "The seal is open." : "The seal is north. Swing it.",
      game.sealOpen ? "" : "Swing the seal.",
      6,
      1,
      "#7ee0ff",
    ));
  }
  if (owned.has("under")) {
    if (currentLamp(game) !== "founder") {
      rows.push(marker("under", "rest", "Lantern rest", "The west rest.", "Walk into the west rest.", 2, 8, "#c4a574"));
    }
    if (currentLamp(game) === "founder" || game.lightSeen) {
      rows.push(marker(
        "under",
        "light",
        game.lightSeen ? "Light, seen" : "Light",
        game.lightSeen ? "The light has been seen." : "The light is north.",
        game.lightSeen ? "" : "Walk north.",
        4,
        1,
        "#d7ecff",
      ));
    }
    if (game.cutSeen) {
      rows.push(marker("under", "cut", "Deep Cut", "The face is shut.", "", 4, 0, "#d7ecff"));
    }
    if (game.cutSeen && currentLamp(game) === "founder" && !game.readNotch) {
      rows.push(marker(
        "under",
        "notch",
        "Notch",
        "West wall, column 2, row 5. The east notch at column 6, row 6 also completes this reading. Three pale vertical marks.",
        "Bump or Dig either notch with the Founder's Lantern.",
        2,
        5,
        "#c4a574",
      ));
    }
  }
  if (owned.has("works") && game.cutSeen && currentLamp(game) === "founder" && !game.readWorks) {
    rows.push(marker(
      "works",
      "works-mark",
      "Works mark",
      "North hall, west wall. Column 3, row 3. A pale cross on dark stone.",
      "Face the mark and bump it, or Dig against it.",
      3,
      3,
      "#c4a574",
    ));
  }
  if (game.cutSeen && currentLamp(game) === "founder" && !game.readWorked) {
    rows.push(marker(
      "claim",
      "worked-mark",
      "Worked mark",
      "Claim, depth 48, any column. Stand on the row with the Founder's Lantern.",
      "Move or Dig at depth 48.",
      START_COL,
      48,
      "#c4a574",
    ));
  }
  return rows.filter((item) => owned.has(item.map));
}

function craftLine(id, name, purpose, cost, banked, missing, unlock, where, status, result) {
  return { id, name, purpose, cost, banked, missing, unlock, where, status, result };
}

export function craftCards(game) {
  const copper = game.bank?.copper || 0;
  const silver = game.bank?.silver || 0;
  const gold = game.bank?.gold || 0;
  const copperBars = game.bank?.copperBar || 0;
  const silverBars = game.bank?.silverBar || 0;
  const goldBars = game.bank?.goldBar || 0;
  const pick = currentPick(game);
  const lamp = currentLamp(game);
  const home = atSurface(game);
  const place = "Location: Surface Camp.";
  const state = (finished, missing) => {
    if (finished) return finished;
    if (missing === "Missing: none." && home) return "Status: ready.";
    if (missing === "Missing: none.") return "Status: return to camp.";
    return "Status: waiting on the checklist.";
  };
  const copperCard = () => {
    const goal = copperGoal(game);
    const missing = pick !== "starter" ? "Missing: none." : goal.phase === "depth" ? "Missing: depth." : goal.remain > 0 ? `Missing: ${goal.remain} copper.` : "Missing: none.";
    const status = state(pick !== "starter" ? "Status: forged." : "", missing);
    return craftLine("copper", "Forge Copper Pick", "Purpose: Copper breaks in one hit.", `Cost: ${COPPER_PICK_COPPER} copper.`, `Banked: ${copper} copper.`, missing, "Unlock: reach depth 32.", place, status, "Result: the copper pick is equipped.");
  };
  const lanternCard = () => {
    const short = Math.max(0, LAMP_COPPER - copper);
    const done = lamp === "copper" || lamp === "founder";
    const missing = done ? "Missing: none." : pick === "starter" ? "Missing: the copper pick." : short > 0 ? `Missing: ${short} copper.` : "Missing: none.";
    return craftLine("lantern", "Light the Copper Lantern", "Purpose: ore shows through one layer of stone.", `Cost: ${LAMP_COPPER} copper.`, `Banked: ${copper} copper.`, missing, "Unlock: the copper pick is in hand.", place, state(done ? "Status: lit." : "", missing), "Result: the copper lantern is lit.");
  };
  const houseCard = () => {
    const goal = storehouseGoal(game);
    const missing = game.storehouse ? "Missing: none." : !goal.silver ? "Missing: silver." : goal.remain > 0 ? `Missing: ${goal.remain} copper.` : "Missing: none.";
    return craftLine("storehouse", "Build the Storehouse", "Purpose: the Deep Camp can take a deposit.", `Cost: ${STOREHOUSE_COPPER} copper.`, `Banked: ${copper} copper.`, missing, "Unlock: discover silver.", place, state(game.storehouse ? "Status: standing." : "", missing), "Result: 24 copper spent. The Deep Camp can take ore.");
  };
  const silverCard = () => {
    const goal = silverPickGoal(game);
    const owned = pick === "silver" || pick === "gold";
    const missing = owned ? "Missing: none." : pick === "starter" ? "Missing: the copper pick." : goal.depth < 96 ? "Missing: depth 96." : goal.remain > 0 ? `Missing: ${goal.remain} silver.` : "Missing: none.";
    return craftLine("silver", "Forge the Silver Pick", "Purpose: stone breaks in one hit.", `Cost: ${BENCH_SILVER} silver.`, `Banked: ${silver} silver.`, missing, "Unlock: depth 96 and the copper pick.", place, state(owned ? "Status: in hand." : "", missing), "Result: the silver pick is equipped.");
  };
  const archiveCard = () => {
    const depth = game.bestDepth || 0;
    const reached = depth >= 144 || hasUnknownMaterial(game);
    const missing = game.archive || reached ? "Missing: none." : `Missing: depth ${Math.max(0, 144 - depth)}.`;
    return craftLine("archive", "Raise the Archive", "Purpose: the material can be named as the first GCoin.", "Cost: none.", "Banked: no ore is spent.", missing, "Unlock: depth 144.", place, state(game.archive ? `Status: standing. First GCoin: ${firstGcoinStatus(game)}.` : "", missing), "Result: the first GCoin is discovered. The door stays shut.");
  };
  const signalCard = () => {
    const short = Math.max(0, SIGNAL_GOLD - gold);
    const step = signalStep(game);
    const missing = game.signalPost
      ? "Missing: none."
      : !game.archive
        ? "Missing: the Archive."
        : short > 0
          ? `Missing: ${step.label}`
          : "Missing: none.";
    return craftLine("signal", "Light the Signal Post", "Purpose: the door can take the first GCoin.", `Cost: ${SIGNAL_GOLD} gold.`, `Banked: ${gold} gold.`, missing, "Unlock: the silver pick and the Archive. The post is built at Surface Camp.", place, state(game.signalPost ? "Status: standing." : "", missing), "Result: 12 gold spent. The station is lit.");
  };
  const smelterCard = () => {
    const missing = game.smelter
      ? "Missing: none."
      : !game.blueprint
        ? "Missing: the blueprint."
        : copper < SMELTER_COPPER || silver < SMELTER_SILVER
          ? `Missing: ${Math.max(0, SMELTER_COPPER - copper)} copper and ${Math.max(0, SMELTER_SILVER - silver)} silver.`
          : "Missing: none.";
    return craftLine("smelter", "Build the Smelter", "Purpose: three ore become one bar.", `Cost: ${SMELTER_COPPER} copper and ${SMELTER_SILVER} silver.`, `Banked: ${copper} copper and ${silver} silver.`, missing, "Unlock: the blueprint is at camp.", place, state(game.smelter ? "Status: standing." : "", missing), "Result: the smelter stands. Smelt stays on this card.");
  };
  const sackCard = () => {
    const short = Math.max(0, BOUND_BARS - copperBars);
    const missing = game.boundSack || short === 0 ? "Missing: none." : `Missing: ${short} copper bars.`;
    return craftLine("sack", "Fit the Bound Sack", "Purpose: the sack holds 12.", `Cost: ${BOUND_BARS} copper bars.`, `Banked: ${copperBars} copper bars.`, missing, "Unlock: the smelter is standing.", place, state(game.boundSack ? "Status: fitted." : "", missing), "Result: the sack holds 12.");
  };
  const plateCard = () => {
    const short = Math.max(0, PLATE_BARS - silverBars);
    const missing = game.plate || short === 0 ? "Missing: none." : `Missing: ${short} silver bars.`;
    return craftLine("plate", "Set the Smelted Plate", "Purpose: the gate can take a plate.", `Cost: ${PLATE_BARS} silver bars.`, `Banked: ${silverBars} silver bars.`, missing, "Unlock: the smelter is standing.", place, state(game.plate ? "Status: set." : "", missing), "Result: the plate is in the log.");
  };
  const goldCard = () => {
    const reserve = worksGoldReserve(game);
    const owned = pick === "gold";
    const missing = owned
      ? "Missing: none."
      : pick !== "silver" && pick !== "gold"
        ? "Missing: the silver pick."
        : !game.signalPost
          ? "Missing: the Signal Post."
          : reserve > 0 && gold < GOLD_PICK_GOLD + reserve
            ? `Missing: the gate still keeps ${reserve} gold.`
            : gold < GOLD_PICK_GOLD
              ? `Missing: ${GOLD_PICK_GOLD - gold} gold.`
              : "Missing: none.";
    const goldStatus = owned ? "Status: in hand." : missing === "Missing: none." && home ? "Status: ready. Optional." : "Status: optional.";
    return craftLine("gold", "Forge the Gold Pick", "Purpose: a faster swing. Gold takes two hits. This craft is optional.", `Cost: ${GOLD_PICK_GOLD} gold.`, `Banked: ${gold} gold.`, missing, game.worksPhase === "open" ? "Unlock: the silver pick and the Signal Post. After the Works open, a gold seam answers in the east wall, depths 108–113." : "Unlock: the silver pick and the Signal Post. The gate's gold is kept back until the gate is paid.", place, goldStatus, "Result: the gold pick is equipped. Gold takes two hits.");
  };
  return [copperCard(), lanternCard(), houseCard(), silverCard(), archiveCard(), signalCard(), smelterCard(), sackCard(), plateCard(), goldCard()];
}

export function regionState(game) {
  if (game.inUnder) {
    const atFace = (game.underSpot?.row ?? 99) <= 1;
    if (atFace) {
      return {
        id: "cut",
        map: "under",
        name: "Deep Cut",
        description: "The face at depth 160. It is shut.",
        exit: "Step south. Down the center stair returns to the seal. The lid stays open. T returns to Surface Camp.",
      };
    }
    return {
      id: "lid",
      map: "under",
      name: "The Lid",
      description: "The ground under the seal. Depth 144 was a cover.",
      exit: "Down the center stair returns to the seal. The lid stays open. T returns to Surface Camp.",
    };
  }
  if (game.inWorks) {
    const atSeal = (game.worksSpot?.row ?? 99) <= 2;
    if (atSeal) {
      return {
        id: "seal",
        map: "works",
        name: "The Seal",
        description: game.lidCut ? "The seal is open. The lid stays open." : "The seal at the north of the Works.",
        exit: game.lidCut
          ? "Step into the breach to go under the lid. South through the hall returns to the gate. T returns to Surface Camp."
          : "South through the hall returns to the gate. The gate stays open. T returns to Surface Camp.",
      };
    }
    return {
      id: "works",
      map: "works",
      name: "The Works",
      description: "The hall beyond the gate.",
      exit: "The south exit returns to the gate. The gate stays open. T returns to Surface Camp.",
    };
  }
  if (game.inMine) {
    return {
      id: "chamber",
      map: "chamber",
      name: "Western Chamber Mine",
      description: "Copper, silver, and gold seams west of the Chamber.",
      exit: "Walk east to the Chamber. T returns to Surface Camp. B deposits at Surface Camp or on your active camp after the Storehouse.",
    };
  }
  if (game.inRoom) {
    return {
      id: "chamber",
      map: "chamber",
      name: "Crystal Chamber",
      description: game.doorPhase === "open"
        ? "Beyond the ancient door. The shaft is south. The western seam tunnel leads to the mine."
        : "Beyond the ancient door. The shaft is south.",
      exit: "The south exit returns to the shaft. The door stays open. T returns to Surface Camp.",
    };
  }
  if ((game.player?.row || 0) <= 0) {
    const from = game.lastRegion === "under"
      ? "You left the lid."
      : game.lastRegion === "works"
        ? "You left the Works."
        : game.lastRegion === "chamber"
          ? "You left the chamber."
          : game.lastRegion === "claim"
            ? "You left the claim."
            : "The camp above the claim.";
    const returns = [];
    if (game.doorPhase === "open") returns.push("the door");
    if (game.worksPhase === "open") returns.push("the gate");
    if (game.sealOpen) returns.push("the seal");
    const back = returns.length ? ` The survey can return you to ${returns.join(", ")}.` : " Dig down to enter the shaft.";
    return {
      id: "camp",
      map: "claim",
      name: "Surface Camp",
      description: from,
      exit: `Press R to return to camp.${back}`,
    };
  }
  const row = game.player.row;
  if (row === DOOR_ROW && Math.abs(game.player.col - DOOR_COL) <= 1) {
    return {
      id: "door",
      map: "claim",
      name: "Ancient Door",
      description: game.doorPhase === "open" ? "The door stands open." : "The door is shut.",
      exit: game.doorPhase === "open"
        ? "Step into the door. It stays open. Climb, or press T for Surface Camp."
        : "Climb, or press T for Surface Camp.",
    };
  }
  const name = groundName(row);
  return {
    id: "claim",
    map: "claim",
    name,
    description: bandBlurb(name),
    exit: "Climb, or press T for Surface Camp. From Surface Camp, press R to return to camp.",
  };
}

function bandBlurb(name) {
  if (name === "Copper country") return "The upper claim. Copper is the common ore.";
  if (name === "Packed ground") return "The stone tightens. Silver is deeper.";
  if (name === "Silver country") return "Cold stone. The silver pick is forged from this band.";
  if (name === "Worked ground") return "Someone cut this stone before you.";
  if (name === "Gold band") return "The deepest ore of this claim. The door is at depth 144.";
  if (name === "The door") return "The floor of the shaft. The door is to the right.";
  return "The claim.";
}

export function ownedMaps(game) {
  const maps = [{ id: "claim", name: "Claim Map" }];
  if (game.chamber || game.inRoom || game.cavernSeen) maps.push({ id: "chamber", name: "Chamber Map" });
  if (game.worksSpot || game.inWorks) maps.push({ id: "works", name: "Works Map" });
  if (game.lidCut || game.inUnder) maps.push({ id: "under", name: "Underside Map" });
  return maps;
}

export function connectionStrip(game) {
  const where = regionState(game).id;
  const current = where === "door" ? "door" : where === "camp" ? "camp" : where === "claim" ? "claim" : where === "chamber" ? "chamber" : where === "works" ? "works" : where === "seal" ? "seal" : where === "lid" ? "lid" : where === "cut" ? "cut" : "claim";
  const nodes = [
    { id: "camp", label: "Camp", state: "open" },
    { id: "claim", label: "Claim", state: "open" },
    { id: "door", label: "Door", state: game.doorPhase === "open" ? "open" : game.doorSeen ? "shut" : "hidden" },
    { id: "chamber", label: "Chamber", state: game.chamber || game.inRoom || game.cavernSeen ? "open" : game.doorPhase === "open" ? "open" : "hidden" },
    { id: "works", label: "Works", state: game.worksPhase === "open" ? "open" : game.gateSeen ? "shut" : "hidden" },
    { id: "seal", label: "Seal", state: game.sealOpen ? "open" : game.worksPhase === "open" && game.founderPick ? "shut" : "hidden" },
    { id: "lid", label: "Lid", state: game.lidCut ? "open" : game.sealOpen ? "shut" : "hidden" },
    { id: "cut", label: "Deep Cut", state: game.cutSeen ? "shut" : "hidden" },
  ];
  return nodes.filter((node) => node.state !== "hidden").map((node) => ({ ...node, here: node.id === current }));
}

export function openMysteries(game) {
  const miles = game.discoveries?.milestones || [];
  const open = [];
  if (miles.includes("worked-mark") && !miles.includes("ancient-signal")) open.push({ id: "mark-down", text: "The mark points down." });
  if (miles.includes("ancient-signal") && !game.signalPost) open.push({ id: "station-dark", text: "The station is dark." });
  if (game.archive && game.doorPhase !== "open") open.push({ id: "coin-seal", text: "The first GCoin belongs to the seal." });
  if (game.gateSeen && game.worksPhase !== "open") open.push({ id: "works-wait", text: "Another mine waits beyond the gate." });
  if (game.sealOpen && !game.lightSeen) open.push({ id: "below-lit", text: "Something below is lit." });
  if (game.lightSeen) open.push({ id: "keeper", text: "The light has no keeper." });
  if (game.cutSeen) open.push({ id: "cut-shut", text: "The cut is shut." });
  return open;
}

export function archiveEntries(game) {
  const miles = game.discoveries?.milestones || [];
  const entries = [];
  if (miles.includes("worked-mark")) entries.push({ id: "worked-mark", text: "A worked mark. Someone cut this stone before you." });
  if (miles.includes("signal-mark")) entries.push({ id: "signal-mark", text: "The mark repeats. It points down, toward a signal." });
  if (miles.includes("ancient-signal")) entries.push({ id: "ancient-signal", text: "Ancient Signal Detected." });
  if (game.archive) entries.push({ id: "coin", text: "First GCoin discovered. The coin bears the mark of the Ancient Door." });
  if (game.blueprint) entries.push({ id: "blueprint", text: "Ancient Smelter Blueprint. Ore becomes bars." });
  if (game.founderPick) entries.push({ id: "founder", text: "The Founder's Pick. The head matches the marks in the mine." });
  if (game.sealOpen) entries.push({ id: "seal", text: "The seal gave. Something below is still lit." });
  if (game.lidCut) entries.push({ id: "lid", text: "The lid gave. Depth 144 was a cover." });
  if (currentLamp(game) === "founder") entries.push({ id: "founder-lamp", text: "Founder's Lantern. The old cuts read." });
  if (game.lightSeen) entries.push({ id: "below-lit", text: "Something below was lit. It still burns." });
  if (game.cutSeen) entries.push({ id: "deep-cut", text: "The Deep Cut. The face is shut. The mountain goes on." });
  if (miles.includes("ancient-signal") && miles.includes("worked-mark")) entries.push({ id: "mark-down", text: "The mark pointed down. It was the signal." });
  if (game.signalPost) entries.push({ id: "station-dark", text: "The station was dark. It is lit." });
  if (game.archive && game.doorPhase === "open") entries.push({ id: "coin-seal", text: "The first GCoin belonged to the seal. The door took it." });
  if (game.gateSeen && game.worksPhase === "open") entries.push({ id: "works-wait", text: "Another mine waited. The Works are open." });
  return entries;
}

export function buildPickaxeBench(game) {
  const held = currentPick(game);
  if (held === "silver" || held === "gold") {
    game.notice = "The silver pick is already in hand.";
    return game;
  }
  if (held === "starter") {
    game.notice = "The silver pick waits for the copper pick.";
    return game;
  }
  if ((game.bestDepth || 0) < 96) {
    game.notice = `Reach depth 96. The Silver Pick takes ${BENCH_SILVER} banked silver.`;
    return game;
  }
  const banked = game.bank.silver || 0;
  if (banked < BENCH_SILVER) {
    const short = BENCH_SILVER - banked;
    const sack = game.sack.silver || 0;
    const deposit = sack > 0 ? ` ${sack} silver is still in the sack. Press B to deposit.` : "";
    game.notice = `The silver pick needs ${BENCH_SILVER} banked silver. ${banked} banked, ${short} still to bring up.${deposit}`;
    return game;
  }
  if (game.player.row !== 0) {
    game.notice = "Forge the silver pick at Surface Camp. Press T.";
    return game;
  }
  game.bank.silver -= BENCH_SILVER;
  holdPick(game, "silver");
  game.notice = `Silver pick forged. ${BENCH_SILVER} silver spent. Stone now breaks in one hit.`;
  return game;
}

function worksGoldReserve(game) {
  if (game.worksPhase === "open") return 0;
  const barsShort = Math.max(0, WORKS_BARS - (game.bank.goldBar || 0));
  return barsShort * BAR_ORE;
}

function writeGround(game, col, row, kind) {
  const line = game.world[row];
  if (!line) return false;
  const cell = line[col];
  if (cell?.kind === "door" || cell?.relic) return false;
  const relic = cell?.relic;
  line[col] = makeCell(kind);
  if (relic) line[col].relic = relic;
  return true;
}

export function craftGoldPick(game) {
  const held = currentPick(game);
  if (held === "gold") {
    game.notice = "The gold pick is already in hand.";
    return game;
  }
  if (held !== "silver") {
    game.notice = "The gold pick waits for the silver pick.";
    return game;
  }
  if (!game.signalPost) {
    game.notice = "The gold pick waits until the Signal Post is standing.";
    return game;
  }
  if (game.player.row !== 0) {
    game.notice = "Forge the gold pick at Surface Camp. Press T.";
    return game;
  }
  const reserved = worksGoldReserve(game);
  const banked = game.bank.gold || 0;
  if (reserved > 0 && banked < GOLD_PICK_GOLD + reserved) {
    game.notice = `The gold pick waits on the Works gate. The gate still takes ${reserved} gold.`;
    return game;
  }
  if (banked < GOLD_PICK_GOLD) {
    const short = GOLD_PICK_GOLD - banked;
    const sack = game.sack.gold || 0;
    const deposit = sack > 0 ? ` ${sack} gold is still in the sack. Press B to deposit.` : "";
    game.notice = `The gold pick needs ${GOLD_PICK_GOLD} banked gold. ${banked} banked, ${short} still to bring up.${deposit}`;
    return game;
  }
  game.bank.gold -= GOLD_PICK_GOLD;
  holdPick(game, "gold");
  game.notice = `Gold pick forged. ${GOLD_PICK_GOLD} gold spent. Gold takes two hits.`;
  return game;
}

export function buildSignalPost(game) {
  if (game.signalPost) {
    game.notice = "The Signal Post is standing.";
    return game;
  }
  if (currentPick(game) !== "silver" && currentPick(game) !== "gold") {
    game.notice = `The Signal Post is locked until the silver pick is in hand. It will take ${SIGNAL_GOLD} gold.`;
    return game;
  }
  if (game.player.row !== 0) {
    game.notice = "Build the Signal Post at Surface Camp. Press T.";
    return game;
  }
  if (!game.archive) {
    game.notice = `The Signal Post stays dark until the archive names the coin. It will take ${SIGNAL_GOLD} gold.`;
    return game;
  }
  const banked = game.bank.gold || 0;
  if (banked < SIGNAL_GOLD) {
    const short = SIGNAL_GOLD - banked;
    const held = game.sack.gold || 0;
    const deposit = held > 0 ? ` ${held} gold is still in the sack. Press B to deposit.` : "";
    game.notice = `The Signal Post needs ${SIGNAL_GOLD} banked gold. ${banked} banked, ${short} still to bring up.${deposit}`;
    return game;
  }
  game.bank.gold -= SIGNAL_GOLD;
  game.signalPost = true;
  game.notice = `Signal Post built. ${SIGNAL_GOLD} gold spent. The Ancient Signal has a station.`;
  return game;
}

export function hasUnknownMaterial(game) {
  return game.discoveries.milestones.includes("unknown-material");
}

export function buildArchive(game) {
  if (game.archive) {
    game.notice = firstGcoinHeld(game)
      ? "The Archive is standing. The first GCoin is held. The station is still dark."
      : "The Archive is standing. The first GCoin is discovered. Take it here. The station is still dark.";
    return game;
  }
  if ((game.bestDepth || 0) < 144 && !hasUnknownMaterial(game)) {
    game.notice = "Reach depth 144. Then raise the Archive at Surface Camp.";
    return game;
  }
  if (game.player.row !== 0) {
    game.notice = "Raise the Archive at Surface Camp. Press T.";
    return game;
  }
  game.archive = true;
  openGoldPocket(game);
  say(game, "First GCoin discovered.");
  game.notice = "FIRST GCOIN DISCOVERED\nAn ancient Genesis coin has been uncovered.\nThis is your first GCoin discovery.\nThe coin bears the mark of the Ancient Door.\nTake the coin at the Archive.";
  return game;
}

export function collectFirstGcoin(game) {
  if (!game.archive) {
    game.notice = "The Archive has not named the coin yet.";
    return game;
  }
  if (firstGcoinHeld(game)) {
    game.notice = firstGcoinStatus(game) === "Used"
      ? "The first GCoin is already in the door."
      : "The first GCoin is already held.";
    return game;
  }
  if (game.player.row !== 0 || game.inRoom || game.inWorks || game.inUnder) {
    game.notice = "Take the first GCoin at the Archive. Press T.";
    return game;
  }
  if (!game.discoveries.found.includes(FIRST_GCOIN)) game.discoveries.found.push(FIRST_GCOIN);
  say(game, "First GCoin collected.");
  game.notice = "First GCoin collected. The Ancient Door can take this coin once the Signal Post is lit.";
  return game;
}

const POCKET_GOLD = [[1, 2], [2, 2], [1, 3], [3, 4], [2, 5], [1, 6], [2, 7], [3, 8]];

export function pocketProgress(game) {
  let dug = 0;
  const need = POCKET_W * POCKET_H;
  for (let dy = 0; dy < POCKET_H; dy += 1) {
    for (let dx = 0; dx < POCKET_W; dx += 1) {
      if (!game.world[POCKET_ROW + dy]?.[POCKET_COL + dx]) dug += 1;
    }
  }
  return { dug, need, ready: dug >= need };
}

export function openGoldPocket(game) {
  if (!game.archive) return game;
  while (shaftFloor(game) < POCKET_ROW + POCKET_H - 1 && shaftFloor(game) < MAX_DEPTH) {
    if (game.bestDepth < shaftFloor(game)) game.bestDepth = shaftFloor(game);
    appendBand(game.world, game.seed);
  }
  const goldHere = new Set(POCKET_GOLD.map(([dx, dy]) => `${dx},${dy}`));
  for (let dy = 0; dy < POCKET_H; dy += 1) {
    for (let dx = 0; dx < POCKET_W; dx += 1) {
      const row = POCKET_ROW + dy;
      const col = POCKET_COL + dx;
      const slot = goldHere.has(`${dx},${dy}`);
      if (!slot && !game.world[row]?.[col]) continue;
      writeGround(game, col, row, slot ? "gold" : "seam");
    }
  }
  let placed = 0;
  for (let dy = 0; dy < POCKET_H; dy += 1) {
    for (let dx = 0; dx < POCKET_W; dx += 1) {
      if (game.world[POCKET_ROW + dy]?.[POCKET_COL + dx]?.kind === "gold") placed += 1;
    }
  }
  if (placed < POCKET_GOLD.length) {
    for (let row = POCKET_ROW - 4; row <= POCKET_ROW + POCKET_H + 4 && placed < POCKET_GOLD.length; row += 1) {
      for (let col = POCKET_COL - 4; col <= POCKET_COL + POCKET_W + 4 && placed < POCKET_GOLD.length; col += 1) {
        const cell = game.world[row]?.[col];
        if (!cell || cell.kind === "door" || cell.kind === "gold" || cell.relic) continue;
        const relic = cell.relic;
        game.world[row][col] = makeCell("gold");
        if (relic) game.world[row][col].relic = relic;
        placed += 1;
      }
    }
  }
  game.goldPocket = true;
  return game;
}

const GOLD_SEAM_GOLD = [[1, 0], [3, 0], [5, 0], [6, 1], [2, 2], [4, 2], [1, 3], [6, 3], [3, 4], [5, 5]];

function seamGoldLeft(game) {
  let left = 0;
  for (let dy = 0; dy < GOLD_SEAM_H; dy += 1) {
    for (let dx = 0; dx < GOLD_SEAM_W; dx += 1) {
      if (game.world?.[GOLD_SEAM_ROW + dy]?.[GOLD_SEAM_COL + dx]?.kind === "gold") left += 1;
    }
  }
  return left;
}

export function openGoldSeam(game) {
  if (game.worksPhase !== "open") return game;
  if (shaftFloor(game) < GOLD_SEAM_ROW + GOLD_SEAM_H - 1) return game;
  const goldHere = new Set(GOLD_SEAM_GOLD.map(([dx, dy]) => `${dx},${dy}`));
  for (let dy = 0; dy < GOLD_SEAM_H; dy += 1) {
    for (let dx = 0; dx < GOLD_SEAM_W; dx += 1) {
      const row = GOLD_SEAM_ROW + dy;
      const col = GOLD_SEAM_COL + dx;
      const slot = goldHere.has(`${dx},${dy}`);
      if (!slot && !game.world[row]?.[col]) continue;
      writeGround(game, col, row, slot ? "gold" : "seam");
    }
  }
  let placed = 0;
  for (let dy = 0; dy < GOLD_SEAM_H; dy += 1) {
    for (let dx = 0; dx < GOLD_SEAM_W; dx += 1) {
      if (game.world[GOLD_SEAM_ROW + dy]?.[GOLD_SEAM_COL + dx]?.kind === "gold") placed += 1;
    }
  }
  if (placed < GOLD_SEAM_COUNT) {
    for (let row = GOLD_SEAM_ROW - 2; row <= GOLD_SEAM_ROW + GOLD_SEAM_H + 2 && placed < GOLD_SEAM_COUNT; row += 1) {
      for (let col = GOLD_SEAM_COL - 2; col <= GOLD_SEAM_COL + GOLD_SEAM_W + 2 && placed < GOLD_SEAM_COUNT; col += 1) {
        const cell = game.world[row]?.[col];
        if (!cell || cell.kind === "door" || cell.kind === "gold" || cell.relic) continue;
        const relic = cell.relic;
        game.world[row][col] = makeCell("gold");
        if (relic) game.world[row][col].relic = relic;
        placed += 1;
      }
    }
  }
  game.goldSeam = true;
  return game;
}

function noteGoldSeam(game) {
  if (game.worksPhase !== "open" || game.seamSeen || game.inRoom || game.inWorks || game.inUnder) return "";
  const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => {
    const cell = at(game, game.player.col + dc, game.player.row + dr);
    return cell?.kind === "seam" && game.player.col + dc >= GOLD_SEAM_COL && game.player.col + dc < GOLD_SEAM_COL + GOLD_SEAM_W
      && game.player.row + dr >= GOLD_SEAM_ROW && game.player.row + dr < GOLD_SEAM_ROW + GOLD_SEAM_H;
  });
  if (!near) return "";
  game.seamSeen = true;
  say(game, "Gold in the east wall...");
  return "The east wall is a gold seam. The Gold Pick takes 12 gold.";
}

const VEIN_GOLD = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]];
const VEIN_LINE = {
  140: "A lamp. The glass is crushed.",
  132: "The worked mark, cut deeper than in the mine.",
  124: "Tools on the floor. They face the gold.",
  100: "The gold was stored. It was not left in the wall.",
};

function stampVeinNotes(game) {
  for (let dy = 0; dy < VEIN_H; dy += 1) {
    for (let dx = 0; dx < VEIN_W; dx += 1) {
      const row = VEIN_ROW + dy;
      const col = VEIN_COL + dx;
      const cell = game.world[row]?.[col];
      if (!cell) continue;
      if (cell.kind === "gold") cell.note = "Stored gold. The gate takes it as bars.";
      else if (dx === 0 && VEIN_LINE[row]) cell.note = VEIN_LINE[row];
    }
  }
}

export function openWorksVein(game) {
  if (!game.plate) return game;
  while (shaftFloor(game) < VEIN_ROW + VEIN_H - 1 && shaftFloor(game) < MAX_DEPTH) {
    if (game.bestDepth < shaftFloor(game)) game.bestDepth = shaftFloor(game);
    appendBand(game.world, game.seed);
  }
  const goldHere = new Set(VEIN_GOLD.map(([dx, dy]) => `${dx},${dy}`));
  for (let dy = 0; dy < VEIN_H; dy += 1) {
    for (let dx = 0; dx < VEIN_W; dx += 1) {
      const row = VEIN_ROW + dy;
      const col = VEIN_COL + dx;
      const slot = goldHere.has(`${dx},${dy}`);
      if (!slot && !game.world[row]?.[col]) continue;
      writeGround(game, col, row, slot ? "gold" : "ancient");
    }
  }
  let placed = 0;
  for (let dy = 0; dy < VEIN_H; dy += 1) {
    for (let dx = 0; dx < VEIN_W; dx += 1) {
      if (game.world[VEIN_ROW + dy]?.[VEIN_COL + dx]?.kind === "gold") placed += 1;
    }
  }
  if (placed < VEIN_GOLD.length) {
    for (let row = VEIN_ROW; row < VEIN_ROW + VEIN_H && placed < VEIN_GOLD.length; row += 1) {
      for (let col = VEIN_COL; col < VEIN_COL + VEIN_W && placed < VEIN_GOLD.length; col += 1) {
        const cell = game.world[row]?.[col];
        if (!cell || cell.kind === "door" || cell.kind === "gold" || cell.relic) continue;
        game.world[row][col] = makeCell("gold");
        placed += 1;
      }
    }
  }
  stampVeinNotes(game);
  return game;
}

function noteVein(game) {
  if (!game.plate || game.veinSeen || game.inRoom || game.inWorks || game.worksPhase === "open") return "";
  const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => at(game, game.player.col + dc, game.player.row + dr)?.kind === "ancient");
  if (!near) return "";
  game.veinSeen = true;
  say(game, "Stored gold...");
  return "The east wall is a worked store. The gate takes 2 gold bars.";
}

function atDeepDesk(game) {
  return Boolean(
    game.storehouse && game.deepCamp && !game.inRoom && !game.inMine && !game.inWorks && !game.inUnder
    && game.player.row === game.deepCamp.row && game.player.col === game.deepCamp.col
    && game.player.row >= DEEP_CAMP_DEPTH,
  );
}

function atActiveCamp(game) {
  const camp = activeCamp(game);
  if (!game.storehouse || !camp) return false;
  if (camp.region === "claim") {
    return !game.inRoom && !game.inMine && !game.inWorks && !game.inUnder
      && game.player.col === camp.col && game.player.row === camp.row;
  }
  if (camp.region === "chamber") {
    return game.inRoom === true && game.inMine !== true && game.chamber?.col === camp.col && game.chamber?.row === camp.row;
  }
  if (camp.region === "mine") {
    return game.inMine === true && game.mineSpot?.col === camp.col && game.mineSpot?.row === camp.row;
  }
  return false;
}

export function bankOre(game) {
  const atCampSurface = atSurface(game);
  const atDesk = atDeepDesk(game);
  const atCamp = atActiveCamp(game);
  if (!atCampSurface && !atDesk && !atCamp) {
    game.notice = game.storehouse
      ? "Deposit at Surface Camp, the Claim Deep Camp, or your active camp."
      : "Deposit at the surface. Press T, then B.";
    return game;
  }
  const moved = { ...game.sack };
  if (!sackCount(moved)) {
    game.notice = "The sack is empty.";
    return game;
  }
  for (const ore of ORES) {
    game.bank[ore] += game.sack[ore];
    game.sack[ore] = 0;
  }
  const line = `Banked ${describeOre(moved)}. The bank holds ${describeOre(game.bank)}.`;
  game.notice = !atCampSurface && (atDesk || atCamp) ? `The storehouse takes the load. ${line}` : line;
  return game;
}

export function buildSmelter(game) {
  if (game.smelter) {
    game.notice = "The smelter is standing.";
    return game;
  }
  if (!game.blueprint) {
    game.notice = "The smelter waits on the Ancient Smelter Blueprint.";
    return game;
  }
  if (!atSurface(game)) {
    game.notice = "Build the smelter at Surface Camp. Press T.";
    return game;
  }
  const copper = game.bank.copper || 0;
  const silver = game.bank.silver || 0;
  if (copper < SMELTER_COPPER || silver < SMELTER_SILVER) {
    game.notice = `The smelter needs ${SMELTER_COPPER} copper and ${SMELTER_SILVER} silver in the bank. ${copper} copper and ${silver} silver are banked.`;
    return game;
  }
  game.bank.copper -= SMELTER_COPPER;
  game.bank.silver -= SMELTER_SILVER;
  game.smelter = true;
  game.notice = `Smelter built. ${SMELTER_COPPER} copper and ${SMELTER_SILVER} silver spent. Three ore becomes one bar.`;
  return game;
}

export function pullSmelter(game, now = Date.now()) {
  const queue = game.smelterQueue || [];
  const wait = [];
  const done = [];
  for (const job of queue) {
    if (job.ready <= now) done.push(job);
    else wait.push(job);
  }
  game.smelterQueue = wait;
  if (!done.length) return game;
  const counts = { copper: 0, silver: 0, gold: 0 };
  for (const job of done) {
    const key = `${job.ore}Bar`;
    game.bank[key] = (game.bank[key] || 0) + 1;
    counts[job.ore] += 1;
  }
  const finished = ORES.filter((ore) => counts[ore]);
  if (finished.length === 1 && counts[finished[0]] === 1) {
    game.notice = `${metalName(finished[0])} bar ready. Added to your bank.`;
    return game;
  }
  const parts = finished.map((ore) => `${counts[ore]} ${ore} ${counts[ore] === 1 ? "bar" : "bars"}`);
  game.notice = `${parts.join(", ")} ready. Added to your bank.`;
  return game;
}

export function queueSmelt(game, ore, now = Date.now()) {
  pullSmelter(game, now);
  if (!game.smelter) {
    game.notice = "The smelter is not standing.";
    return game;
  }
  if (!atSurface(game)) {
    game.notice = "Return to Surface Camp to smelt.";
    return game;
  }
  if (!ORES.includes(ore)) return game;
  if ((game.smelterQueue || []).length >= SMELT_QUEUE) {
    game.notice = "The queue is full. Eight bars at a time.";
    return game;
  }
  if (ore === "gold" && game.worksPhase !== "open" && goldBarsCommitted(game) >= WORKS_BARS) {
    game.notice = "The Works Gate needs only 2 gold bars. Extra gold bars are not smelted yet.";
    return game;
  }
  if ((game.bank[ore] || 0) < BAR_ORE) {
    game.notice = `A ${ore} bar takes ${BAR_ORE} banked ${ore}. ${game.bank[ore] || 0} are banked.`;
    return game;
  }
  game.bank[ore] -= BAR_ORE;
  if (!game.smelterQueue) game.smelterQueue = [];
  const last = game.smelterQueue[game.smelterQueue.length - 1];
  const start = Math.max(now, last ? last.ready : now);
  game.smelterQueue.push({ ore, ready: start + SMELT_MS });
  game.notice = `Smelting ${ore}. One bar will be ready shortly.`;
  return game;
}

function smeltButton(game, ore) {
  const home = atSurface(game);
  const banked = game.bank?.[ore] || 0;
  const carried = game.sack?.[ore] || 0;
  const queued = game.smelterQueue?.length || 0;
  const owned = ownedBars(game, ore);
  const need = barGoal(ore);
  const label = `Smelt ${metalName(ore)} Bar`;
  if (!game.smelter) return { act: "", label, disabled: true, reason: "Smelter not built." };
  if (!home) return { act: "", label, disabled: true, reason: "Return to Surface Camp to smelt." };
  if (ore === "gold" && game.worksPhase !== "open" && goldBarsCommitted(game) >= WORKS_BARS) {
    return { act: "", label, disabled: true, reason: "Bars already sufficient." };
  }
  if (ore !== "gold" && owned + queuedBars(game, ore) >= need) {
    return { act: "", label, disabled: true, reason: "Bars already sufficient." };
  }
  if (queued >= SMELT_QUEUE) return { act: "", label, disabled: true, reason: "Queue full." };
  if (carried > 0 && banked < BAR_ORE) return { act: "", label, disabled: true, reason: `Ore still carried. Deposit your ${ore}.` };
  if (banked < BAR_ORE) return { act: "", label, disabled: true, reason: `Insufficient ore. Bank ${BAR_ORE - banked} more ${ore}.` };
  return { act: `smelt-${ore}`, label, disabled: false, reason: "Smelting available." };
}

export function smeltView(game) {
  const home = atSurface(game);
  const queue = game.smelterQueue || [];
  const copper = game.bank?.copper || 0;
  const silver = game.bank?.silver || 0;
  const location = home ? "Surface Camp" : "Away from Surface Camp";
  if (!game.smelter) {
    const missing = [];
    if (!game.blueprint) missing.push("the blueprint");
    if (copper < SMELTER_COPPER) missing.push(`${SMELTER_COPPER - copper} copper`);
    if (silver < SMELTER_SILVER) missing.push(`${SMELTER_SILVER - silver} silver`);
    if (!home) missing.push("Surface Camp");
    const ready = game.blueprint === true && copper >= SMELTER_COPPER && silver >= SMELTER_SILVER && home;
    return {
      locked: true,
      title: "SMELTING LOCKED",
      lead: "Build the Smelter at Surface Camp.",
      blueprint: game.blueprint ? "At camp" : "Not yet",
      copper: `${Math.min(copper, SMELTER_COPPER)} / ${SMELTER_COPPER}`,
      silver: `${Math.min(silver, SMELTER_SILVER)} / ${SMELTER_SILVER}`,
      location,
      missing: missing.length ? missing.join(", ") : "none",
      build: {
        act: ready ? "smelter" : "",
        label: ready ? "Build Smelter" : game.blueprint ? "Build Smelter" : "Locked",
        disabled: ready !== true,
      },
    };
  }
  const card = (ore, purpose) => {
    const owned = ownedBars(game, ore);
    const queued = queuedBars(game, ore);
    const need = barGoal(ore);
    const left = Math.max(0, need - owned);
    return {
      ore,
      title: `${metalName(ore).toUpperCase()} BARS`,
      purpose,
      bankedOre: game.bank?.[ore] || 0,
      carriedOre: game.sack?.[ore] || 0,
      bars: owned,
      queued,
      need,
      remaining: left,
      progress: `${metalName(ore)} bars: ${owned} owned + ${queued} queued / ${need} needed`,
      cost: `${BAR_ORE} ore per bar`,
      button: smeltButton(game, ore),
    };
  };
  return {
    locked: false,
    title: "CAMP SMELTER",
    lead: "Three banked ore become one bar.",
    time: "Processing time: two seconds.",
    capacity: `Queue capacity: ${SMELT_QUEUE} jobs.`,
    queue: queue.length,
    processing: queue[0]?.ore || "",
    waiting: Math.max(0, queue.length - (queue[0] ? 1 : 0)),
    location,
    away: home ? "" : "Return to Surface Camp to smelt.",
    goldNote: game.worksPhase === "open" ? "The Gold Pick requires gold ore, not gold bars." : "Gold smelting stops at the 2 bars the Works Gate needs.",
    cards: [
      card("copper", "Used to fit the Bound Sack."),
      card("silver", "Used to set the Smelted Plate."),
      card("gold", "Used to open the Works Gate."),
    ],
  };
}

export function fitBoundSack(game) {
  if (game.boundSack) {
    game.notice = "The bound sack is fitted. It holds 12.";
    return game;
  }
  if (!game.smelter) {
    game.notice = "The bound sack is sewn from copper bars. The smelter comes first.";
    return game;
  }
  if (game.player.row !== 0 || game.inRoom) {
    game.notice = "Fit the bound sack at Surface Camp. Press T.";
    return game;
  }
  pullSmelter(game);
  const bars = game.bank.copperBar || 0;
  if (bars < BOUND_BARS) {
    game.notice = `The bound sack needs ${BOUND_BARS} copper bars. ${bars} are in the bank.`;
    return game;
  }
  game.bank.copperBar -= BOUND_BARS;
  game.boundSack = true;
  game.notice = "Bound sack fitted. The sack holds 12.";
  return game;
}

export function setPlate(game) {
  if (game.plate) {
    game.notice = game.worksPhase === "open"
      ? "The plate seated in the Works gate."
      : "The smelted plate is already in the camp log. The Works stay shut.";
    return game;
  }
  if (!game.smelter) {
    game.notice = "The smelted plate is cast from silver bars. The smelter comes first.";
    return game;
  }
  if (game.player.row !== 0 || game.inRoom) {
    game.notice = "Set the plate at Surface Camp. Press T.";
    return game;
  }
  pullSmelter(game);
  const bars = game.bank.silverBar || 0;
  if (bars < PLATE_BARS) {
    game.notice = `The smelted plate needs ${PLATE_BARS} silver bars. ${bars} are in the bank.`;
    return game;
  }
  game.bank.silverBar -= PLATE_BARS;
  game.plate = true;
  openWorksVein(game);
  game.notice = "Smelted plate set into the camp log. The Works stay shut.";
  return game;
}

const CAMP_REGIONS = new Set(["claim", "chamber", "mine"]);

function snapshotCamp(game) {
  const camp = game.camp || (game.deepCamp ? { region: "claim", col: game.deepCamp.col, row: game.deepCamp.row } : null);
  if (!camp || !Number.isInteger(camp.col) || !Number.isInteger(camp.row)) return null;
  return { region: camp.region, col: camp.col, row: camp.row };
}

function readCamp(saved, slide) {
  if (!saved || typeof saved !== "object") return null;
  if (!Number.isInteger(saved.col) || !Number.isInteger(saved.row)) return null;
  const region = typeof saved.region === "string" ? saved.region : "";
  const col = region === "claim" ? saved.col + slide : saved.col;
  return { region, col, row: saved.row };
}

export function activeCamp(game) {
  if (game?.camp && Number.isInteger(game.camp.col) && Number.isInteger(game.camp.row)) return game.camp;
  if (game?.deepCamp) return { region: "claim", col: game.deepCamp.col, row: game.deepCamp.row };
  return null;
}

function campPlaceName(camp) {
  if (!camp) return "";
  if (camp.region === "claim") return `Claim, depth ${camp.row}`;
  if (camp.region === "chamber") return "Chamber";
  if (camp.region === "mine") return "Western Chamber Mine";
  return "an unknown place";
}

export function campStatus(game) {
  const camp = activeCamp(game);
  if (!camp || !CAMP_REGIONS.has(camp.region)) return "No camp set";
  return `Active Camp: ${campPlaceName(camp)}`;
}

function currentCampSpot(game) {
  if (game.inMine && game.mineSpot) return { region: "mine", col: game.mineSpot.col, row: game.mineSpot.row };
  if (game.inRoom && game.chamber) return { region: "chamber", col: game.chamber.col, row: game.chamber.row };
  return { region: "claim", col: game.player.col, row: game.player.row };
}

function campCellProblem(game, camp) {
  if (!camp || !CAMP_REGIONS.has(camp.region) || !Number.isInteger(camp.col) || !Number.isInteger(camp.row)) {
    return "The camp is no longer safe. Press C at a valid mining location.";
  }
  if (camp.region === "claim") {
    if (camp.row < DEEP_CAMP_DEPTH) return `Camps open at depth ${DEEP_CAMP_DEPTH}.`;
    if (!inBounds(camp.col, camp.row) || camp.row <= 0) return "The camp is no longer safe. Press C at a valid mining location.";
    if (camp.col === DOOR_COL && camp.row === DOOR_ROW) return "Camps cannot be set on the Ancient Door.";
    const cell = game.world?.[camp.row]?.[camp.col];
    if (cell) return "Stand on a dug Claim cell to set camp.";
    return "";
  }
  if (game.doorPhase !== "open") return "The Ancient Door is shut. The camp stays where it is.";
  if (camp.region === "chamber") {
    ensureRegion(game);
    if (camp.col < 0 || camp.row < 0 || camp.col >= REGION_COLS || camp.row >= REGION_ROWS) {
      return "The camp is no longer safe. Press C at a valid mining location.";
    }
    const cell = game.region?.[camp.row]?.[camp.col];
    if (!cell || !REGION_WALK.has(cell.kind)) return "Stand on a Chamber floor to set camp.";
    if (cell.kind === "exit") return "Camps cannot be set on the Chamber exit.";
    return "";
  }
  ensureMine(game);
  if (camp.col < 0 || camp.row < 0 || camp.col >= MINE_COLS || camp.row >= MINE_ROWS) {
    return "The camp is no longer safe. Press C at a valid mining location.";
  }
  const cell = game.mine?.[camp.row]?.[camp.col];
  if (!mineWalkable(cell)) return "Stand on a cleared mine cell to set camp.";
  if (camp.col === MINE_EXIT_COL && camp.row === MINE_EXIT_ROW) return "Camps cannot be set on the mine exit.";
  return "";
}

function campRefusal(game) {
  if (game.inUnder) return "Camps cannot be set under the lid. The Deep Cut stays shut.";
  if (game.inWorks) return "Camps cannot be set in the Works.";
  if (atSurface(game)) return "Camps cannot be set at Surface Camp. Press C underground.";
  if ((game.inRoom || game.inMine) && game.doorPhase !== "open") return "The Ancient Door is shut.";
  return campCellProblem(game, currentCampSpot(game));
}

export function setDeepCamp(game) {
  const refused = campRefusal(game);
  if (refused) {
    game.notice = refused;
    return game;
  }
  const next = currentCampSpot(game);
  const previous = activeCamp(game);
  game.camp = { region: next.region, col: next.col, row: next.row };
  if (next.region === "claim") game.deepCamp = { col: next.col, row: next.row };
  const place = campPlaceName(game.camp);
  game.notice = previous ? `Camp moved: ${place}. Previous camp replaced.` : `Camp set: ${place}.`;
  return game;
}

export function setCamp(game) {
  return setDeepCamp(game);
}

export function returnToCamp(game) {
  if (!atSurface(game)) {
    game.notice = "Return to Surface Camp with T, then press R.";
    return game;
  }
  const camp = activeCamp(game);
  if (!camp) {
    game.notice = "No camp set. Press C at a valid mining location.";
    return game;
  }
  const blocked = campCellProblem(game, camp);
  if (blocked) {
    game.notice = blocked;
    return game;
  }
  game.inUnder = false;
  game.inWorks = false;
  game.inMine = false;
  game.inRoom = false;
  if (camp.region === "claim") {
    game.player.col = camp.col;
    game.player.row = camp.row;
    game.player.facing = "down";
    markDepth(game);
    startRun(game);
    game.notice = `Back at camp, Claim, depth ${camp.row}.`;
  } else if (camp.region === "chamber") {
    game.inRoom = true;
    ensureRegion(game);
    game.chamber = { col: camp.col, row: camp.row, facing: game.chamber?.facing || "up" };
    game.notice = "Back at camp in the Chamber.";
  } else {
    game.inRoom = true;
    game.inMine = true;
    ensureRegion(game);
    ensureMine(game);
    game.mineSpot = { col: camp.col, row: camp.row, facing: game.mineSpot?.facing || "left" };
    game.notice = "Back at camp in the Western Chamber Mine.";
  }
  game.stats.travels += 1;
  remember(game);
  return game;
}

function growShaft(game, row) {
  const floor = shaftFloor(game);
  if (row !== floor + 1 || floor >= MAX_DEPTH) return false;
  if (game.bestDepth < floor && game.player.row < floor) return false;
  appendBand(game.world, game.seed);
  return true;
}

export function openShaft(game) {
  if (game.inUnder) {
    game.notice = "The lid is not the next shaft.";
    return game;
  }
  if (game.inRoom) {
    game.notice = "The shaft is behind you.";
    return game;
  }
  const floor = shaftFloor(game);
  if (floor >= MAX_DEPTH) {
    game.notice = endOfShaft(game);
    return game;
  }
  if (game.bestDepth < floor) {
    game.notice = `Reach depth ${floor} to open the next shaft.`;
    return game;
  }
  appendBand(game.world, game.seed);
  if (game.worksPhase === "open") openGoldSeam(game);
  game.notice = `The next shaft is open. The floor is depth ${shaftFloor(game)}.`;
  return game;
}

function endOfShaft(game) {
  if (shaftFloor(game) < MAX_DEPTH) return `The floor is depth ${shaftFloor(game)}.`;
  if (!game.doorSeen && game.world[DOOR_ROW]?.[DOOR_COL]?.kind === "door") {
    return `This foundation ends at depth ${MAX_DEPTH}. Cut stone waits to the right.`;
  }
  if (game.cutSeen) return "The shaft ends at the door. The Deep Cut is shut. The next step is the old cuts.";
  if (game.lidCut) return "The shaft ends at the door. The lid is open under the seal.";
  if (game.doorPhase === "open") return "The shaft ends at the door. The door stays open.";
  if (game.doorSeen) return "The shaft ends at the door. The door is to the right.";
  return `This foundation ends at depth ${MAX_DEPTH}.`;
}

function noteWorkedMark(game) {
  if (game.inUnder || game.inWorks || game.inRoom) return "";
  if (currentLamp(game) !== "founder" || game.player.row !== 48 || game.readWorked) return "";
  game.readWorked = true;
  return cutCompleteNotice(game, "The worked mark. With the lantern it counts downward. The lid was one.");
}

export function returnToPlace(game, place) {
  if (game.inUnder || game.inWorks || game.inRoom || game.player.row !== 0) {
    game.notice = "Press T for Surface Camp. The survey can return you from there.";
    return game;
  }
  if (place === "door") {
    if (game.doorPhase !== "open") {
      game.notice = "The door is not open.";
      return game;
    }
    const approach = game.world[DOOR_ROW]?.[DOOR_COL - 1];
    if (approach && approach.kind !== "surface") {
      game.notice = "The path to the door is still in the stone. Walk the claim.";
      return game;
    }
    game.player.col = DOOR_COL - 1;
    game.player.row = DOOR_ROW;
    game.player.facing = "right";
    remember(game);
    game.notice = "Back at the door. It stays open. Step into it.";
    return game;
  }
  if (place === "gate") {
    if (game.worksPhase !== "open") {
      game.notice = "The gate is not open.";
      return game;
    }
    game.inRoom = true;
    game.inWorks = false;
    game.inUnder = false;
    game.inMine = false;
    ensureRegion(game);
    game.chamber = { col: 27, row: 3, facing: "up" };
    game.notice = "Back at the gate. The Works stay open. Step north to enter.";
    return game;
  }
  if (place === "seal") {
    if (!game.sealOpen) {
      game.notice = "The seal is not open.";
      return game;
    }
    game.inWorks = true;
    game.inRoom = false;
    game.inUnder = false;
    ensureWorks(game);
    game.worksSpot = { col: 6, row: 2, facing: "up" };
    game.notice = game.lidCut
      ? "Back at the seal. The lid stays open. Step into the breach."
      : "Back at the seal. Swing it. The way down stays shut until you do.";
    return game;
  }
  game.notice = "That way is not open.";
  return game;
}

function besideDoor(game) {
  return Math.abs(game.player.col - DOOR_COL) + Math.abs(game.player.row - DOOR_ROW) === 1;
}

const REGION_WALK = new Set(["arrival", "cavern", "symbol", "signal", "street", "exit"]);

function readRegionCleared(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((spot) => Number.isInteger(spot?.[0]) && Number.isInteger(spot?.[1]) && spot[0] >= 0 && spot[0] < REGION_COLS && spot[1] >= 0 && spot[1] < REGION_ROWS);
}

function readWorksCleared(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((spot) => Number.isInteger(spot?.[0]) && Number.isInteger(spot?.[1]) && spot[0] >= 0 && spot[0] < WORKS_COLS && spot[1] >= 0 && spot[1] < WORKS_ROWS);
}

function readWorksDamaged(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((spot) => readWorksCleared([spot]).length === 1 && Number.isInteger(spot[2]) && spot[2] > 0);
}

function readWorksSpot(spot) {
  if (!spot || !Number.isInteger(spot.col) || !Number.isInteger(spot.row)) return null;
  return {
    col: Math.max(0, Math.min(WORKS_COLS - 1, spot.col)),
    row: Math.max(0, Math.min(WORKS_ROWS - 1, spot.row)),
    facing: ["up", "down", "left", "right"].includes(spot.facing) ? spot.facing : "up",
  };
}

function readChamber(spot) {
  if (!spot || !Number.isInteger(spot.col) || !Number.isInteger(spot.row)) return null;
  return {
    col: Math.max(0, Math.min(REGION_COLS - 1, spot.col)),
    row: Math.max(0, Math.min(REGION_ROWS - 1, spot.row)),
    facing: ["up", "down", "left", "right"].includes(spot.facing) ? spot.facing : "up",
  };
}

function ensureRegion(game) {
  if (!game.region) game.region = generateRegion();
  for (const [col, row] of game.regionCleared) {
    if (game.region[row]?.[col]?.kind === "rubble") game.region[row][col] = { kind: "cavern", hp: 1 };
  }
  if (game.inRoom && !game.chamber) game.chamber = { ...REGION_SPAWN };
  if (game.chamber) {
    const stood = game.region[game.chamber.row]?.[game.chamber.col];
    if (!stood || !REGION_WALK.has(stood.kind) || stood.kind === "exit") game.chamber = { ...REGION_SPAWN };
  }
  return game;
}

function regionAt(game, col, row) {
  if (col < 0 || row < 0 || col >= REGION_COLS || row >= REGION_ROWS) return undefined;
  return game.region?.[row]?.[col];
}

function enterRegion(game) {
  game.inRoom = true;
  ensureRegion(game);
  return game;
}

function leaveRoom(game) {
  game.inRoom = false;
  game.inMine = false;
  game.player.col = DOOR_COL - 1;
  game.player.row = DOOR_ROW;
  game.player.facing = "left";
  remember(game);
  game.notice = "Back in the shaft. The door stands open.";
  return game;
}

function readBlueprint(game) {
  if (game.blueprint && game.smelter) {
    game.notice = "The smelter is standing at camp. Three ore becomes one bar. The forge stays cold.";
    return game;
  }
  if (game.blueprint) {
    game.notice = "The Ancient Smelter Blueprint is at camp. Ore becomes bars. The smelter is the next build. It is not standing yet. The forge stays cold.";
    return game;
  }
  game.blueprint = true;
  say(game, "A blueprint...");
  game.notice = "Ancient Smelter Blueprint. Ore becomes bars. Three ore becomes one bar. Return to camp. The smelter is the next build. It is not standing yet.";
  return game;
}

function bumpRegion(game, cell) {
  if (cell.kind === "forge") return readBlueprint(game);
  const lines = {
    wall: "The rock holds.",
    crystal: "The crystal holds.",
    ruin: "A broken column. It stays.",
    store: "An ancient storehouse. Abandoned. The shelves are empty.",
    forge: "An ancient forge. Cold.",
    hall: "An ancient archive. Silent. The marks match the ones at camp.",
    structure: game.worksPhase === "open"
      ? "Ancient walls. No one remains. The gate ahead is open."
      : "Ancient walls. No one remains. The gate ahead is shut.",
    gate: "A collapsed tunnel. Another mine waits beyond. It is shut. The Works stay closed.",
    rubble: "Ancient rock. It can be broken.",
  };
  if (cell.kind === "gate") {
    const crossing = approachWorks(game);
    if (crossing) return crossing;
    if (!game.gateSeen) {
      game.gateSeen = true;
      say(game, "Another mine...");
    }
  }
  game.notice = lines[cell.kind] || "The way is blocked.";
  return game;
}

function noteRegion(game, kind) {
  if (kind === "cavern" && !game.cavernSeen) {
    game.cavernSeen = true;
    say(game, "A cavern...");
    game.notice = "The cavern opens. The shaft is behind you.";
    return game;
  }
  if (kind === "street" && !game.settlementSeen) {
    game.settlementSeen = true;
    say(game, "Abandoned...");
    game.notice = "An abandoned settlement. The buildings are still.";
    return game;
  }
  if (kind === "signal") {
    game.notice = "Signal markings. The same sign as the post.";
    return game;
  }
  if (kind === "symbol") {
    game.notice = "An ancient symbol. The coin carried the same mark.";
    return game;
  }
  game.notice = "Move.";
  return game;
}

function moveInRoom(game, dir) {
  const step = STEP[dir];
  if (!step || !game.chamber) return game;
  const col = game.chamber.col + step[0];
  const row = game.chamber.row + step[1];
  game.chamber.facing = dir;
  const cell = regionAt(game, col, row);
  if (!cell) {
    if (dir === "left" && game.chamber.col === MINE_GATE_COL && game.chamber.row === MINE_GATE_ROW && game.doorPhase === "open") {
      return enterMine(game);
    }
    game.notice = "The chamber ends there.";
    return game;
  }
  if (cell.kind === "exit") return leaveRoom(game);
  if (!REGION_WALK.has(cell.kind)) return bumpRegion(game, cell);
  game.chamber.col = col;
  game.chamber.row = row;
  if (col <= 1 && row >= 25 && row <= 27 && !game.mineSeen) {
    game.notice = "A seam tunnel runs west. Walk into it to reach the Western Chamber Mine.";
    return game;
  }
  return noteRegion(game, cell.kind);
}

function digRegion(game) {
  const step = STEP[game.chamber?.facing] || STEP.up;
  const col = game.chamber.col + step[0];
  const row = game.chamber.row + step[1];
  const cell = regionAt(game, col, row);
  if (!cell) {
    game.notice = "The chamber ends there.";
    return game;
  }
  if (cell.kind === "rubble") {
    cell.hp -= 1;
    armSwing(game);
    if (cell.hp > 0) {
      game.notice = "The rock holds.";
      return game;
    }
    game.region[row][col] = { kind: "cavern", hp: 1 };
    if (!game.regionCleared.some((spot) => spot[0] === col && spot[1] === row)) game.regionCleared.push([col, row]);
    game.notice = "Ancient rock cleared.";
    return game;
  }
  if (cell.kind === "arrival" || cell.kind === "symbol") {
    game.notice = "The arrival chamber stays whole.";
    return game;
  }
  if (REGION_WALK.has(cell.kind)) {
    game.notice = cell.kind === "street" ? "The settlement floor stays." : "The cavern floor stays.";
    return game;
  }
  return bumpRegion(game, cell);
}

const MINE_WALK = new Set(["floor"]);
const MINE_DIG = new Set(["dirt", "stone", "copper", "silver", "gold", "seam"]);

function snapshotMineCleared(game) {
  if (!game.mine) return (game.mineCleared || []).map((spot) => [spot[0], spot[1]]);
  const cleared = [];
  for (let row = 0; row < MINE_ROWS; row += 1) {
    for (let col = 0; col < MINE_COLS; col += 1) {
      if (!game.mine[row][col]) cleared.push([col, row]);
    }
  }
  return cleared;
}

function snapshotMineDamaged(game) {
  if (!game.mine) return (game.mineDamaged || []).map((spot) => [spot[0], spot[1], spot[2]]);
  const damaged = [];
  for (let row = 0; row < MINE_ROWS; row += 1) {
    for (let col = 0; col < MINE_COLS; col += 1) {
      const cell = game.mine[row][col];
      if (cell && BLOCK_HP[cell.kind] > 1 && cell.hp < BLOCK_HP[cell.kind]) damaged.push([col, row, cell.hp]);
    }
  }
  return damaged;
}

function readMineCleared(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((spot) => Number.isInteger(spot?.[0]) && Number.isInteger(spot?.[1]) && spot[0] >= 0 && spot[0] < MINE_COLS && spot[1] >= 0 && spot[1] < MINE_ROWS);
}

function readMineDamaged(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((spot) => readMineCleared([spot]).length === 1 && Number.isInteger(spot[2]) && spot[2] > 0);
}

function readMineVisited(list) {
  return readMineCleared(list);
}

function readMineFound(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((spot) => readMineCleared([spot]).length === 1 && ORES.includes(spot[2])).map((spot) => [spot[0], spot[1], spot[2]]);
}

function readMineSpot(spot) {
  if (!spot || !Number.isInteger(spot.col) || !Number.isInteger(spot.row)) return null;
  return {
    col: Math.max(0, Math.min(MINE_COLS - 1, spot.col)),
    row: Math.max(0, Math.min(MINE_ROWS - 1, spot.row)),
    facing: ["up", "down", "left", "right"].includes(spot.facing) ? spot.facing : "left",
  };
}

function mineWalkable(cell) {
  return !cell || MINE_WALK.has(cell.kind);
}

function mineAt(game, col, row) {
  if (col < 0 || row < 0 || col >= MINE_COLS || row >= MINE_ROWS) return undefined;
  return game.mine?.[row]?.[col];
}

function rememberMine(game) {
  if (!game.mineVisited) game.mineVisited = new Set();
  if (!game.mineFound) game.mineFound = [];
  const spot = game.mineSpot;
  if (!spot) return;
  const radius = lampRadius(game);
  for (let row = Math.max(0, spot.row - radius - 1); row <= Math.min(MINE_ROWS - 1, spot.row + radius + 1); row += 1) {
    for (let col = Math.max(0, spot.col - radius - 1); col <= Math.min(MINE_COLS - 1, spot.col + radius + 1); col += 1) {
      if (!isMineVisible(game, col, row)) continue;
      game.mineVisited.add(`${col},${row}`);
      const cell = game.mine?.[row]?.[col];
      if (cell && ORES.includes(cell.kind) && !game.mineFound.some((found) => found[0] === col && found[1] === row)) {
        game.mineFound.push([col, row, cell.kind]);
      }
    }
  }
}

export function isMineVisible(game, col, row) {
  if (col < 0 || row < 0 || col >= MINE_COLS || row >= MINE_ROWS) return false;
  if (game.mineVisited?.has(`${col},${row}`)) return true;
  const spot = game.mineSpot;
  if (!spot) return false;
  const radius = lampRadius(game);
  const dc = col - spot.col;
  const dr = row - spot.row;
  if (Math.abs(dc) <= radius && Math.abs(dr) <= radius) return true;
  if (currentLamp(game) !== "copper" || Math.max(Math.abs(dc), Math.abs(dr)) !== radius + 1) return false;
  const cell = game.mine?.[row]?.[col];
  if (!cell || !ORES.includes(cell.kind)) return false;
  const between = game.mine[row - Math.sign(dr)]?.[col - Math.sign(dc)];
  return between?.kind === "stone";
}

function ensureMine(game) {
  if (!game.mine) game.mine = generateMine(game.seed);
  for (const [col, row] of game.mineCleared || []) {
    if (game.mine[row]?.[col] && MINE_DIG.has(game.mine[row][col].kind)) game.mine[row][col] = null;
  }
  for (const [col, row, hp] of game.mineDamaged || []) {
    const cell = game.mine[row]?.[col];
    if (cell && BLOCK_HP[cell.kind] > 1 && hp < cell.hp) cell.hp = hp;
  }
  if (!game.mineVisited) game.mineVisited = new Set();
  if (!game.mineFound) game.mineFound = [];
  if (game.inMine && !game.mineSpot) game.mineSpot = { ...MINE_SPAWN };
  if (game.mineSpot) {
    const stood = game.mine[game.mineSpot.row]?.[game.mineSpot.col];
    if (!mineWalkable(stood)) game.mineSpot = { ...MINE_SPAWN };
  }
  rememberMine(game);
  return game;
}

function enterMine(game) {
  if (game.doorPhase !== "open") {
    game.notice = "The Ancient Door is shut.";
    return game;
  }
  game.inMine = true;
  game.inRoom = true;
  ensureMine(game);
  game.mineSpot = { ...MINE_SPAWN };
  rememberMine(game);
  if (!game.mineSeen) {
    game.mineSeen = true;
    say(game, "A mine...");
    game.notice = "New mining area discovered: Western Chamber Mine.\nCopper, silver, and gold seams run through the western stone.\nReturn to Surface Camp to bank and smelt what you find.";
    return game;
  }
  game.notice = "Western Chamber Mine. Walk east to return to the Chamber.";
  return game;
}

function leaveMine(game) {
  game.inMine = false;
  game.inRoom = true;
  ensureRegion(game);
  game.chamber = { col: MINE_GATE_COL, row: MINE_GATE_ROW, facing: "right" };
  game.notice = "Back in the Chamber. The western mine stays open.";
  return game;
}

function moveInMine(game, dir) {
  const step = STEP[dir];
  if (!step || !game.mineSpot) return game;
  ensureMine(game);
  const col = game.mineSpot.col + step[0];
  const row = game.mineSpot.row + step[1];
  game.mineSpot.facing = dir;
  if (dir === "right" && game.mineSpot.col === MINE_EXIT_COL && game.mineSpot.row === MINE_EXIT_ROW) return leaveMine(game);
  const cell = mineAt(game, col, row);
  if (cell === undefined && (col < 0 || col >= MINE_COLS || row < 0 || row >= MINE_ROWS)) {
    game.notice = "The mine ends there.";
    return game;
  }
  if (!mineWalkable(cell)) {
    game.notice = cell.kind === "seam" ? "The seam holds. Dig it." : `The ${cell.kind} holds. Dig it.`;
    return game;
  }
  game.mineSpot.col = col;
  game.mineSpot.row = row;
  rememberMine(game);
  game.notice = "Move.";
  return game;
}

function digMine(game) {
  ensureMine(game);
  const step = STEP[game.mineSpot?.facing] || STEP.left;
  const col = game.mineSpot.col + step[0];
  const row = game.mineSpot.row + step[1];
  const cell = mineAt(game, col, row);
  if (!cell) {
    game.notice = cell === undefined ? "The mine ends there." : "Nothing to dig.";
    return game;
  }
  if (cell.kind === "floor") {
    game.notice = "The mine floor stays.";
    return game;
  }
  if (!MINE_DIG.has(cell.kind)) {
    game.notice = "The stone holds.";
    return game;
  }
  if (ORES.includes(cell.kind) && sackCount(game.sack) >= sackCap(game)) {
    game.notice = game.storehouse
      ? "The sack is full. Stand on your camp and press B, or press T, then B."
      : "The sack is full. Press T, then B to deposit.";
    return game;
  }
  const struck = cell.kind;
  cell.hp -= strikeDamage(game, struck);
  armSwing(game);
  game.stats.digs += 1;
  if (cell.hp > 0) {
    if (!game.mineDamaged.some((spot) => spot[0] === col && spot[1] === row)) game.mineDamaged.push([col, row, cell.hp]);
    else {
      const held = game.mineDamaged.find((spot) => spot[0] === col && spot[1] === row);
      held[2] = cell.hp;
    }
    game.notice = struck === "stone" ? "The stone holds." : struck === "seam" ? "The seam holds." : `The ${struck} holds.`;
    rememberMine(game);
    return game;
  }
  game.mine[row][col] = null;
  game.mineDamaged = game.mineDamaged.filter((spot) => spot[0] !== col || spot[1] !== row);
  if (!game.mineCleared.some((spot) => spot[0] === col && spot[1] === row)) game.mineCleared.push([col, row]);
  const lines = [];
  if (ORES.includes(struck)) {
    game.sack[struck] += 1;
    emit(EVENTS.ORE_BROKEN, { ore: struck, depth: game.player.row, count: game.sack[struck] });
    if (!game.mineFound.some((found) => found[0] === col && found[1] === row)) game.mineFound.push([col, row, struck]);
    if (!game.discoveries.ores[struck]) {
      game.discoveries.ores[struck] = true;
      lines.push(oreDiscoveryNotice(struck));
      say(game, SPEECH[struck]);
    } else lines.push(`Collected ${struck}. Sack ${sackCount(game.sack)}/${sackCap(game)}.`);
  } else lines.push(struck === "stone" ? "Stone cleared." : struck === "seam" ? "Seam cleared." : "Dirt cleared.");
  game.notice = lines.join("\n");
  rememberMine(game);
  return game;
}

const WORKS_WALK = new Set(["floor", "scorch", "exit"]);

function ensureWorks(game) {
  if (!game.works) game.works = generateWorks();
  for (const [col, row] of game.worksCleared) {
    if (game.works[row]?.[col]?.kind === "collapse") game.works[row][col] = { kind: "floor", hp: 1 };
  }
  for (const [col, row, hp] of game.worksDamaged) {
    const cell = game.works[row]?.[col];
    if (cell?.kind === "collapse" && hp < cell.hp) cell.hp = hp;
  }
  if (game.sealOpen) {
    for (const col of [5, 6, 7]) {
      if (game.works[1]?.[col]) game.works[1][col] = { kind: "breach", hp: 1 };
    }
  }
  if (!game.worksSpot) game.worksSpot = { ...WORKS_SPAWN };
  const stood = game.works[game.worksSpot.row]?.[game.worksSpot.col];
  if (!stood || !WORKS_WALK.has(stood.kind)) game.worksSpot = { ...WORKS_SPAWN };
  return game;
}

function besideGate(game) {
  return game.inRoom && game.chamber && game.chamber.row === 3 && game.chamber.col >= 24 && game.chamber.col <= 30;
}

function enterWorks(game) {
  game.inWorks = true;
  game.inRoom = false;
  game.inMine = false;
  ensureWorks(game);
  return game;
}

function leaveWorks(game) {
  game.inWorks = false;
  game.inRoom = true;
  ensureRegion(game);
  game.chamber = { col: 27, row: 3, facing: "up" };
  game.notice = "Back at the gate. The Works stay open.";
  return game;
}

function approachWorks(game) {
  if (!game.plate) return null;
  if (game.worksPhase === "open") {
    enterWorks(game);
    game.notice = game.sealOpen
      ? "The Works are open. Something below is still lit. The way down stays shut."
      : game.founderPick
        ? "The Works are open. The Founder's Pick is in hand."
        : "The Works are open. The first hall is buried ahead.";
    return game;
  }
  if (game.worksPhase === "seating" || game.worksPhase === "answering") return game;
  const bars = game.bank.goldBar || 0;
  if (bars < WORKS_BARS) {
    const held = bars === 1 ? "1 is banked" : `${bars} are banked`;
    game.notice = `The plate from the camp log fits this frame. The gate wants ${WORKS_BARS} gold bars. ${held}. A worked store is cut in the east wall, beside the door.`;
    return game;
  }
  game.bank.goldBar -= WORKS_BARS;
  game.worksPhase = "seating";
  say(game, "The plate seats.");
  game.notice = "The plate seats in the frame. Two gold bars follow it. The frame is heavier than the door.";
  return game;
}

export function advanceWorks(game) {
  if (game.worksPhase === "seating") {
    game.worksPhase = "answering";
    say(game, "The bars answer.");
    game.notice = "The gold bars answer. The frame takes the plate and the bars. It is heavier than the ancient door.";
    return game;
  }
  if (game.worksPhase === "answering") {
    game.worksPhase = "open";
    say(game, "The Works open.");
    openGoldSeam(game);
    game.notice = "The Works open. The threshold is crossed.";
    if (besideGate(game)) enterWorks(game);
    return game;
  }
  return game;
}

function openSeal(game) {
  for (const col of [5, 6, 7]) game.works[1][col] = { kind: "breach", hp: 1 };
  game.sealOpen = true;
  say(game, "It answers...");
  game.notice = "The seal gives. Something below is still lit. The way down stays shut.";
  return game;
}

function takeFounderPick(game) {
  if (game.founderPick) {
    game.notice = "The cradle is empty. The Founder's Pick is in hand.";
    return game;
  }
  game.founderPick = true;
  say(game, "The founder's pick...");
  game.notice = "The Founder's Pick. The head matches the marks in the mine. It was left in the cradle.";
  return game;
}

function moveInWorks(game, dir) {
  const step = STEP[dir];
  if (!step || !game.worksSpot) return game;
  const col = game.worksSpot.col + step[0];
  const row = game.worksSpot.row + step[1];
  game.worksSpot.facing = dir;
  const cell = game.works?.[row]?.[col];
  if (!cell) {
    game.notice = "The Works end there.";
    return game;
  }
  if (cell.kind === "exit") return leaveWorks(game);
  if (!WORKS_WALK.has(cell.kind)) return bumpWorks(game, cell);
  game.worksSpot.col = col;
  game.worksSpot.row = row;
  if (cell.kind === "scorch") game.notice = "The floor is scorched in front of the machine.";
  else game.notice = "Move.";
  return game;
}

function bumpWorks(game, cell) {
  if (cell.kind === "cradle") return takeFounderPick(game);
  if (cell.kind === "seal") {
    game.notice = game.founderPick ? "The crystal holds. The pick is in your hand." : "The crystal holds.";
    return game;
  }
  if (cell.kind === "breach" || cell.kind === "dark") {
    if (game.lidCut && cell.kind === "breach") return enterUnder(game, false);
    game.notice = "The seal is open. Something below is still lit. The way down stays shut.";
    return game;
  }
  if (cell.kind === "mark" && currentLamp(game) === "founder") {
    game.readWorks = true;
    game.notice = cutCompleteNotice(game, "The Works mark. It counts downward. The lid was one.");
    return game;
  }
  const lines = {
    wall: "Dressed stone. Older than the mine.",
    collapse: "The collapse blocks the hall.",
    machine: "A machine, cold, larger than the smelter. The cradle is cut into its face.",
    tools: "Hung tools. One peg is empty.",
    mark: "The same mark as the mine. Cut by a heavier hand.",
    chain: "A hoist chain. It snapped under a load.",
    haft: "A pick head. The haft is gone. This is not the one.",
    ember: "A lamp still seated. The glass is black.",
    cart: "A cart. The axle is bent toward the hall.",
    score: "Scorch on the masonry. The heat went out.",
  };
  game.notice = lines[cell.kind] || "The way is blocked.";
  return game;
}

function digWorks(game) {
  const step = STEP[game.worksSpot?.facing] || STEP.up;
  const col = game.worksSpot.col + step[0];
  const row = game.worksSpot.row + step[1];
  const cell = game.works?.[row]?.[col];
  if (!cell) {
    game.notice = "The Works end there.";
    return game;
  }
  if (cell.kind === "collapse") {
    cell.hp -= 1;
    armSwing(game);
    game.stats.digs += 1;
    if (cell.hp > 0) {
      const known = game.worksDamaged.findIndex((spot) => spot[0] === col && spot[1] === row);
      if (known >= 0) game.worksDamaged[known] = [col, row, cell.hp];
      else game.worksDamaged.push([col, row, cell.hp]);
      game.notice = cell.hp > 8 ? "The collapse holds." : cell.hp > 4 ? "A beam shifts." : "Dust.";
      return game;
    }
    const line = cell.line;
    game.works[row][col] = { kind: "floor", hp: 1 };
    game.worksDamaged = game.worksDamaged.filter((spot) => spot[0] !== col || spot[1] !== row);
    if (!game.worksCleared.some((spot) => spot[0] === col && spot[1] === row)) game.worksCleared.push([col, row]);
    game.notice = line || "The collapse gives.";
    return game;
  }
  if (cell.kind === "seal") {
    armSwing(game);
    game.stats.digs += 1;
    if (!game.founderPick) {
      game.notice = "The crystal holds.";
      return game;
    }
    return openSeal(game);
  }
  if ((cell.kind === "breach" || cell.kind === "dark") && game.sealOpen) {
    armSwing(game);
    game.stats.digs += 1;
    if (!game.lidCut) return cutLid(game);
    if (cell.kind === "breach") return enterUnder(game, false);
    game.notice = "The lid is open. The way is the breach.";
    return game;
  }
  if (cell.kind === "cradle") return takeFounderPick(game);
  if (WORKS_WALK.has(cell.kind)) {
    game.notice = "The floor stays.";
    return game;
  }
  return bumpWorks(game, cell);
}

const UNDER_WALK = new Set(["ashfloor", "stair", "light"]);

function ensureUnder(game) {
  if (!game.under) game.under = generateUnder();
  for (const [col, row] of game.underCleared || []) {
    if (game.under[row]?.[col]?.kind === "ash") game.under[row][col] = { kind: "ashfloor", hp: 1 };
  }
  for (const [col, row, hp] of game.underDamaged || []) {
    const cell = game.under[row]?.[col];
    if (cell?.kind === "ash" && hp < cell.hp) cell.hp = hp;
  }
  if (!game.underSpot) game.underSpot = { ...UNDER_SPAWN };
  const stood = game.under[game.underSpot.row]?.[game.underSpot.col];
  if (!stood || !UNDER_WALK.has(stood.kind)) game.underSpot = { ...UNDER_SPAWN };
  return game;
}

function cutLid(game) {
  game.lidCut = true;
  return enterUnder(game, true);
}

function enterUnder(game, fresh) {
  game.inUnder = true;
  game.inWorks = false;
  game.inRoom = false;
  game.inMine = false;
  ensureUnder(game);
  if (fresh) {
    game.underSpot = { ...UNDER_SPAWN };
    say(game, "The lid gives.");
    game.notice = "The lid gives. Depth 144 was a cover.";
  } else game.notice = "Back under the lid. The claim is above you.";
  const depth = underDepth(game.underSpot.row);
  if (depth > (game.underBest || 0)) game.underBest = depth;
  return game;
}

function leaveUnder(game) {
  game.inUnder = false;
  game.inWorks = true;
  ensureWorks(game);
  game.worksSpot = { col: 6, row: 2, facing: "up" };
  game.notice = "Back at the seal. The lid stays open.";
  return game;
}

function seeLight(game) {
  if (game.lightSeen) {
    game.notice = "The light is still burning. Nothing tends it.";
    return;
  }
  game.lightSeen = true;
  say(game, "It is still lit.");
  game.notice = "A light in the stone. Nothing tends it. It does not go out.";
}

function seeCut(game) {
  const first = !game.cutSeen;
  game.cutSeen = true;
  game.underBest = Math.max(game.underBest || 0, 160);
  if (first) say(game, "The cut...");
  game.notice = "The Deep Cut. The face is shut. The mountain goes on.";
}

function takeFounderLamp(game) {
  if (currentLamp(game) === "founder") {
    game.notice = "The rest is empty. The Founder's Lantern is in hand.";
    return;
  }
  game.lamp = "founder";
  say(game, "The lantern...");
  game.notice = "Founder's Lantern. The old cuts will read.";
}

function moveInUnder(game, dir) {
  const step = STEP[dir];
  if (!step || !game.underSpot) return game;
  const col = game.underSpot.col + step[0];
  const row = game.underSpot.row + step[1];
  game.underSpot.facing = dir;
  if (row >= (game.under?.length || 0)) {
    if (game.underSpot.row === UNDER_SPAWN.row && dir === "down") return leaveUnder(game);
    game.notice = "The underside ends there.";
    return game;
  }
  const cell = game.under?.[row]?.[col];
  if (!cell) {
    game.notice = "The underside ends there.";
    return game;
  }
  if (!UNDER_WALK.has(cell.kind)) return bumpUnder(game, cell);
  game.underSpot.col = col;
  game.underSpot.row = row;
  const depth = underDepth(row);
  if (depth > (game.underBest || 0)) game.underBest = depth;
  if (cell.kind === "light") seeLight(game);
  else if (cell.kind === "stair") game.notice = "The stair back to the seal.";
  else if (row === 8 && currentLamp(game) !== "founder") game.notice = "A rest is cut in the west wall.";
  else game.notice = "Move.";
  return game;
}

function bumpUnder(game, cell) {
  if (cell.kind === "rest") {
    takeFounderLamp(game);
    return game;
  }
  if (cell.kind === "notch") {
    if (currentLamp(game) === "founder") {
      game.readNotch = true;
      game.notice = cutCompleteNotice(game, "A notch. It counts lids. This one was not the last.");
    } else game.notice = "A notch. It is too dark to read.";
    return game;
  }
  if (cell.kind === "cut") {
    seeCut(game);
    return game;
  }
  if (cell.kind === "ash") {
    game.notice = "Ash stone. It is not the gold band. Dig it.";
    return game;
  }
  game.notice = "The ash wall holds.";
  return game;
}

function digUnder(game) {
  const step = STEP[game.underSpot?.facing] || STEP.up;
  const col = game.underSpot.col + step[0];
  const row = game.underSpot.row + step[1];
  const cell = game.under?.[row]?.[col];
  if (!cell) {
    game.notice = "The underside ends there.";
    return game;
  }
  if (cell.kind === "ash") {
    cell.hp -= 1;
    armSwing(game);
    game.stats.digs += 1;
    if (cell.hp > 0) {
      const known = (game.underDamaged || []).findIndex((spot) => spot[0] === col && spot[1] === row);
      if (known >= 0) game.underDamaged[known] = [col, row, cell.hp];
      else game.underDamaged.push([col, row, cell.hp]);
      game.notice = "The ash stone holds. It is not the gold band.";
      return game;
    }
    game.under[row][col] = { kind: "ashfloor", hp: 1 };
    game.underDamaged = (game.underDamaged || []).filter((spot) => spot[0] !== col || spot[1] !== row);
    if (!game.underCleared.some((spot) => spot[0] === col && spot[1] === row)) game.underCleared.push([col, row]);
    game.notice = "Ash stone cleared.";
    return game;
  }
  if (cell.kind === "rest") {
    takeFounderLamp(game);
    return game;
  }
  if (cell.kind === "cut") {
    armSwing(game);
    seeCut(game);
    return game;
  }
  if (cell.kind === "notch") return bumpUnder(game, cell);
  if (UNDER_WALK.has(cell.kind)) {
    game.notice = "The floor stays.";
    return game;
  }
  return bumpUnder(game, cell);
}

export function advanceSeal(game) {
  if (game.doorPhase === "fit") {
    game.doorPhase = "opening";
    say(game, "The seal unlocks.");
    game.notice = "The seal unlocks. The frame grinds open.";
    return game;
  }
  if (game.doorPhase === "opening") {
    game.doorPhase = "open";
    const beside = besideDoor(game);
    if (beside) enterRegion(game);
    say(game, "The ancient door opens.");
    game.notice = beside
      ? "The ancient door opens. The Crystal Chamber lies beyond the mine. Walk west through the pocket to the Western Chamber Mine."
      : "The ancient door opens. Walk west through the Chamber pocket to the Western Chamber Mine.";
  }
  return game;
}

function inspectDoor(game) {
  const first = !game.doorSeen;
  game.doorSeen = true;
  if (game.doorPhase === "open") {
    enterRegion(game);
    game.notice = "The Crystal Chamber lies beyond the mine. Walk west through the pocket to the Western Chamber Mine.";
    return game;
  }
  if (game.doorPhase === "fit" || game.doorPhase === "opening") return game;
  if (!game.archive && hasUnknownMaterial(game)) {
    if (first) say(game, SPEECH.door);
    game.notice = "The recess is empty. Return to camp and raise the Archive.";
  } else if (!game.archive) {
    if (first) say(game, SPEECH.door);
    game.notice = "The recess is empty. This door needs something.";
  } else if (!firstGcoinHeld(game)) {
    if (first) say(game, SPEECH.door);
    game.notice = "The first GCoin is named. Take it at the Archive. The recess stays empty.";
  } else if (!game.signalPost) {
    if (first) say(game, SPEECH.door);
    game.notice = "The first GCoin is held. The recess stays empty. The Signal Post is dark.";
  } else {
    game.doorPhase = "fit";
    say(game, "The coin fits.");
    game.notice = "The coin fits. The first GCoin seats in the seal.";
  }
  return game;
}

function noticeDoor(game) {
  if (game.doorSeen) return "";
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => at(game, game.player.col + dc, game.player.row + dr)?.kind === "door");
  if (!near) return "";
  game.doorSeen = true;
  say(game, SPEECH.door);
  return "A sealed door. The recess is empty.";
}

function at(game, col, row) {
  if (!inBounds(col, row) || row >= game.world.length) return undefined;
  return game.world[row][col];
}

function remember(game) {
  game.visited.add(`${game.player.col},${game.player.row}`);
}

function markDepth(game) {
  if (game.player.row <= game.bestDepth) return;
  game.bestDepth = game.player.row;
  emit(EVENTS.DEPTH_MARK, { depth: game.bestDepth });
  let fresh = "";
  for (const item of MILESTONES) {
    if (game.bestDepth < item.depth || game.discoveries.milestones.includes(item.id)) continue;
    game.discoveries.milestones.push(item.id);
    fresh = item.notice;
    if (SPEECH[item.id]) say(game, SPEECH[item.id]);
  }
  if (fresh) game.freshMilestone = fresh;
}

function say(game, text) {
  if (!text) return;
  game.speech = { text, at: Date.now(), ms: SPEECH_MS };
}

export function speechText(game, now = Date.now()) {
  const speech = game?.speech;
  if (!speech?.text) return "";
  if (now - speech.at >= (speech.ms || SPEECH_MS)) return "";
  return speech.text;
}

function pullMilestone(game) {
  const text = game.freshMilestone || "";
  game.freshMilestone = null;
  return text;
}

function claimRelic(game, id, row) {
  if (!id || row <= 0) return null;
  const entry = catalogEntry(id);
  if (!entry || game.discoveries.found.includes(id)) return null;
  game.discoveries.found.push(id);
  return entry;
}

function readDiscoveries(saved, game) {
  const found = blankDiscoveries();
  const incoming = saved?.discoveries;
  for (const ore of ORES) {
    const held = (game.sack[ore] || 0) + (game.bank[ore] || 0) > 0;
    found.ores[ore] = Boolean(incoming?.ores?.[ore]) || held;
  }
  const recorded = Array.isArray(incoming?.found) ? incoming.found : [];
  for (const id of recorded) {
    if ((catalogEntry(id) || id === FIRST_GCOIN) && !found.found.includes(id)) found.found.push(id);
  }
  const seen = new Set(Array.isArray(incoming?.milestones) ? incoming.milestones : []);
  for (const item of MILESTONES) {
    if (seen.has(item.id) || game.bestDepth >= item.depth) found.milestones.push(item.id);
  }
  return found;
}

function startRun(game) {
  game.runs += 1;
  emit(EVENTS.SHAFT_STARTED, { run: game.runs, depth: game.player.row });
}
