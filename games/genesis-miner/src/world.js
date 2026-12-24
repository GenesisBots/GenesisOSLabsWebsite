/** Seeded shaft. Row 0 is the surface. Each band is 16 rows. The foundation stops at depth 144. */

import { buriedEntries } from "./discoveries.js";

export const CORE_COLS = 11;
export const INNER_WING = 11;
export const OUTER_WING = 11;
export const WING = INNER_WING + OUTER_WING;
export const PREVIOUS_COLS = CORE_COLS + INNER_WING * 2;
export const COLS = CORE_COLS + WING * 2;
export const BAND = 16;
export const MAX_DEPTH = 144;
export const ROWS = BAND + 1;
export const DEEP_CAMP_DEPTH = 8;
export const SACK_CAP = 8;
const CORE_START = 5;
export const START_COL = WING + CORE_START;
export const DOOR_COL = START_COL + 6;
export const DOOR_ROW = 144;

export const BLOCK_HP = { dirt: 1, stone: 12, copper: 12, silver: 12, gold: 12, seam: 12, ancient: 12, surface: 1 };
const FULL_HP = BLOCK_HP;

export function hashSeed(text) {
  let hash = 2166136261;
  const source = String(text);
  for (let index = 0; index < source.length; index += 1) {
    hash = Math.imul(hash ^ source.charCodeAt(index), 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed) {
  let value = seed >>> 0;
  return function rand() {
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCell(kind, hp) {
  return { kind, hp: hp ?? FULL_HP[kind] };
}

export function generateWorld(seed) {
  return generateShaft(seed, BAND);
}

export function generateShaft(seed, depth = BAND) {
  const limit = Math.max(BAND, Math.min(MAX_DEPTH, depth));
  const core = [Array.from({ length: CORE_COLS }, () => makeCell("surface"))];
  const bands = Math.ceil(limit / BAND);
  for (let band = 0; band < bands; band += 1) fillCoreBand(core, seed, band, limit);
  const world = core.map(() => Array.from({ length: COLS }, () => makeCell("surface")));
  stampCore(world, core);
  for (let band = 0; band < bands; band += 1) fillWings(world, seed, band, limit);
  placeSealedDoor(world);
  return world;
}

export function appendBand(world, seed) {
  const depth = world.length - 1;
  if (depth >= MAX_DEPTH) return depth;
  const next = Math.min(MAX_DEPTH, depth + BAND);
  const band = Math.floor(depth / BAND);
  const core = extractCore(world);
  fillCoreBand(core, seed, band, next);
  for (let row = world.length; row < core.length; row += 1) {
    world[row] = Array.from({ length: COLS }, () => makeCell("surface"));
  }
  stampCore(world, core);
  fillWings(world, seed, band, next);
  placeSealedDoor(world);
  return world.length - 1;
}

export function placeSealedDoor(world) {
  const row = world[DOOR_ROW];
  if (!row || DOOR_ROW < 129 || DOOR_ROW > 144 || DOOR_COL === START_COL) return;
  row[DOOR_COL] = makeCell("door");
}

function extractCore(world) {
  const core = [];
  for (let row = 0; row < world.length; row += 1) {
    core[row] = [];
    for (let col = 0; col < CORE_COLS; col += 1) core[row][col] = world[row][WING + col];
  }
  return core;
}

function stampCore(world, core) {
  for (let row = 0; row < core.length; row += 1) {
    if (!world[row]) world[row] = Array.from({ length: COLS }, () => makeCell("surface"));
    for (let col = 0; col < CORE_COLS; col += 1) world[row][WING + col] = core[row][col];
  }
}

function fillWings(world, seed, band, limit) {
  const first = band * BAND + 1;
  const last = Math.min(limit, first + BAND - 1);
  for (const side of ["left", "right"]) {
    fillWing(world, seed, band, first, last, side, "inner");
    fillWing(world, seed, band, first, last, side, "outer");
  }
}

function fillWing(world, seed, band, first, last, side, layer) {
  const span = layer === "inner" ? INNER_WING : OUTER_WING;
  const rand = mulberry32(hashSeed(layer === "inner" ? `${seed}:wing:${side}:${band}` : `${seed}:wing:outer:${side}:${band}`));
  const origin = side === "left"
    ? (layer === "outer" ? 0 : OUTER_WING)
    : WING + CORE_COLS + (layer === "outer" ? INNER_WING : 0);
  for (let row = first; row <= last; row += 1) {
    const local = row - band * BAND;
    if (!world[row]) world[row] = Array.from({ length: COLS }, () => makeCell("surface"));
    for (let col = 0; col < span; col += 1) {
      world[row][origin + col] = makeCell(kindAt(local, rand(), band));
    }
  }
}

export function inBounds(col, row) {
  return col >= 0 && row >= 0 && col < COLS && row <= MAX_DEPTH;
}

function fillCoreBand(world, seed, band, limit) {
  const rand = mulberry32(hashSeed(`${seed}:band:${band}`));
  const first = band * BAND + 1;
  const last = Math.min(limit, first + BAND - 1);
  for (let row = first; row <= last; row += 1) {
    const local = row - band * BAND;
    const line = [];
    for (let col = 0; col < CORE_COLS; col += 1) line.push(makeCell(kindAt(local, rand(), band)));
    world[row] = line;
  }
  ensureCore(world, "copper", 4, first, Math.min(last, first + 7));
  if (band >= 2 && band <= 5) ensureCore(world, "silver", 3, Math.min(last, first + 5), Math.min(last, first + 11));
  if (band === 4 && first <= 65 && last >= 80) ensureSilverCut(world);
  if (band >= 6) layCenterGold(world, first, last);
  placeDiscoveries(world, seed, CORE_COLS, CORE_START);
}

function layCenterGold(core, first, last) {
  let placed = 0;
  for (const row of [first + 12, first + 15]) {
    if (row > last || !core[row]) continue;
    for (const col of [CORE_START - 1, CORE_START, CORE_START + 1]) {
      if (placed >= 2) return;
      if (core[row][col]) {
        core[row][col] = makeCell("gold");
        placed += 1;
      }
    }
  }
}

function kindAt(local, roll, band) {
  if (band <= 1) {
    if (roll < 0.11) return "copper";
    if (roll < 0.68) return "stone";
    return "dirt";
  }
  if (band <= 5) {
    const silverCut = 0.12 + (band % 3) * 0.01;
    if (local >= 4 && roll < silverCut) return "silver";
    if (roll < 0.30) return "copper";
    if (roll < 0.55) return "stone";
    return "dirt";
  }
  if (local >= 12 && roll < 0.002) return "gold";
  if (local >= 4 && roll < 0.10) return "silver";
  if (roll < 0.26) return "copper";
  if (roll < 0.55) return "stone";
  return "dirt";
}

export function findRelics(world) {
  const found = [];
  for (let row = 0; row < world.length; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const cell = world[row]?.[col];
      if (cell?.relic) found.push({ col, row, id: cell.relic, kind: cell.kind });
    }
  }
  return found;
}

export function ensureDiscoveries(world, seed, foundIds = []) {
  placeDiscoveries(world, seed, COLS, START_COL, foundIds);
}

function placeDiscoveries(world, seed, width, startCol, foundIds = []) {
  const found = new Set(foundIds);
  const origin = width === COLS ? WING : 0;
  for (const entry of buriedEntries()) {
    const holding = cellsHolding(world, entry.id, width);
    if (found.has(entry.id)) {
      for (const cell of holding) delete cell.relic;
      continue;
    }
    if (holding.length) continue;
    bury(world, entry, coreSite(seed, entry), origin, startCol);
  }
}

function cellsHolding(world, id, width) {
  const cells = [];
  const span = width === COLS ? COLS : width;
  for (let row = 0; row < world.length; row += 1) {
    for (let col = 0; col < span; col += 1) {
      if (world[row]?.[col]?.relic === id) cells.push(world[row][col]);
    }
  }
  return cells;
}

function coreSite(seed, entry) {
  const rand = mulberry32(hashSeed(`${seed}:discovery:${entry.id}`));
  let col = Math.floor(rand() * (CORE_COLS - 1));
  if (col >= CORE_START) col += 1;
  const local = 14 + Math.floor(rand() * 3);
  return { col, row: entry.band * BAND + local };
}

function bury(world, entry, site, origin, startCol) {
  const rowStart = entry.band * BAND + 1;
  const rowEnd = Math.min(world.length - 1, entry.band * BAND + BAND);
  if (!world[site.row]) return;
  const preferred = world[site.row][origin + site.col];
  if (preferred && !preferred.relic) {
    preferred.relic = entry.id;
    return;
  }
  for (let row = rowEnd; row >= rowStart; row -= 1) {
    for (let col = origin; col < origin + CORE_COLS; col += 1) {
      if (col === startCol) continue;
      const cell = world[row]?.[col];
      if (cell && !cell.relic) {
        cell.relic = entry.id;
        return;
      }
    }
  }
}

function ensureSilverCut(core) {
  const first = 65;
  const last = 80;
  const col0 = CORE_START - 3;
  const col1 = CORE_START + 3;
  let count = 0;
  for (let row = first; row <= last; row += 1) {
    for (let col = col0; col <= col1; col += 1) {
      if (core[row]?.[col]?.kind === "silver") count += 1;
    }
  }
  for (const kind of ["dirt", "stone"]) {
    for (let row = first; row <= last && count < 16; row += 1) {
      for (let col = col0; col <= col1 && count < 16; col += 1) {
        const cell = core[row]?.[col];
        if (!cell || cell.relic || cell.kind !== kind) continue;
        const relic = cell.relic;
        core[row][col] = makeCell("silver");
        if (relic) core[row][col].relic = relic;
        count += 1;
      }
    }
  }
}

function ensureCore(world, kind, need, firstRow, lastRow) {
  let count = 0;
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let col = 0; col < CORE_COLS; col += 1) if (world[row][col].kind === kind) count += 1;
  }
  for (let row = firstRow; row <= lastRow && count < need; row += 1) {
    for (let col = 0; col < CORE_COLS && count < need; col += 1) {
      if (world[row][col].kind === "dirt") {
        world[row][col] = makeCell(kind);
        count += 1;
      }
    }
  }
}
