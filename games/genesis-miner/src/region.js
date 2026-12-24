/** The Crystal Chamber. A fixed region beyond the ancient door. The hall itself is not a mine. */

import { BLOCK_HP, hashSeed, mulberry32 } from "./world.js";

export const REGION_COLS = 55;
export const REGION_ROWS = 48;
export const REGION_SPAWN = { col: 27, row: 44, facing: "up" };
export const MINE_GATE_COL = 0;
export const MINE_GATE_ROW = 26;
export const MINE_COLS = 55;
export const MINE_ROWS = 72;
export const MINE_ORE = 72;
export const MINE_SPAWN = { col: 53, row: 36, facing: "left" };
export const MINE_EXIT_COL = 54;
export const MINE_EXIT_ROW = 36;

function cell(kind) {
  return { kind, hp: kind === "rubble" ? 2 : 1 };
}

function fill(region, kind, c0, r0, c1, r1) {
  for (let row = r0; row <= r1; row += 1) {
    for (let col = c0; col <= c1; col += 1) {
      if (region[row]?.[col]) region[row][col] = cell(kind);
    }
  }
}

function crystal(region, col, row) {
  for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const spot = region[row + dr]?.[col + dc];
    if (spot?.kind === "cavern") region[row + dr][col + dc] = cell("crystal");
  }
}

export function generateRegion() {
  const region = [];
  for (let row = 0; row < REGION_ROWS; row += 1) {
    region[row] = [];
    for (let col = 0; col < REGION_COLS; col += 1) region[row][col] = cell("wall");
  }

  fill(region, "arrival", 22, 42, 32, 46);
  region[47][27] = cell("exit");
  fill(region, "cavern", 8, 36, 46, 41);
  fill(region, "cavern", 6, 14, 48, 37);

  crystal(region, 30, 40);
  crystal(region, 16, 28);
  crystal(region, 40, 24);
  crystal(region, 22, 18);
  for (const [col, row] of [[24, 40], [18, 22], [38, 20], [34, 30], [27, 16]]) {
    if (region[row][col].kind === "cavern") region[row][col] = cell("ruin");
  }
  for (let row = 20; row <= 36; row += 4) {
    if (region[row][27].kind === "cavern") region[row][27] = cell("symbol");
  }
  for (let col = 25; col <= 29; col += 1) region[15][col] = cell("signal");
  region[43][27] = cell("symbol");

  fill(region, "cavern", 2, 24, 4, 28);
  fill(region, "cavern", 0, 25, 1, 27);
  region[26][5] = cell("rubble");
  fill(region, "cavern", 50, 24, 52, 28);
  region[26][49] = cell("rubble");
  region[28][14] = cell("rubble");
  region[22][40] = cell("rubble");

  fill(region, "street", 10, 12, 44, 13);
  fill(region, "store", 12, 8, 16, 11);
  fill(region, "forge", 20, 8, 24, 11);
  fill(region, "hall", 29, 8, 34, 11);
  fill(region, "structure", 38, 8, 42, 11);
  fill(region, "street", 17, 8, 19, 11);
  fill(region, "street", 25, 8, 28, 11);
  fill(region, "street", 35, 8, 37, 11);
  fill(region, "street", 22, 6, 32, 7);
  fill(region, "street", 24, 3, 30, 5);
  fill(region, "gate", 24, 2, 30, 2);
  region[12][18] = cell("rubble");
  region[13][36] = cell("rubble");
  region[7][26] = cell("rubble");
  region[5][28] = cell("rubble");

  return region;
}

function mineCell(kind) {
  return { kind, hp: BLOCK_HP[kind] || 1 };
}

function mineOpen(cell) {
  return cell?.kind === "stone" || cell?.kind === "dirt";
}

function shuffleDirs(rand) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let i = dirs.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const swap = dirs[i];
    dirs[i] = dirs[j];
    dirs[j] = swap;
  }
  return dirs;
}

function growOre(mine, kind, want, rand, col0, col1, row0, row1, blob) {
  let placed = 0;
  let attempts = 0;
  while (placed < want && attempts < 12000) {
    attempts += 1;
    const col = col0 + Math.floor(rand() * (col1 - col0 + 1));
    const row = row0 + Math.floor(rand() * (row1 - row0 + 1));
    if (!mineOpen(mine[row]?.[col])) continue;
    const queue = [[col, row]];
    const seen = new Set();
    const grown = [];
    while (queue.length && grown.length < blob && placed + grown.length < want) {
      const [c, r] = queue.shift();
      const key = `${c},${r}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (c < col0 || c > col1 || r < row0 || r > row1) continue;
      if (!mineOpen(mine[r]?.[c])) continue;
      grown.push([c, r]);
      for (const [dc, dr] of shuffleDirs(rand)) queue.push([c + dc, r + dr]);
    }
    for (const [c, r] of grown) {
      mine[r][c] = mineCell(kind);
      placed += 1;
    }
  }
  if (placed < want) {
    for (let row = row0; row <= row1 && placed < want; row += 1) {
      for (let col = col0; col <= col1 && placed < want; col += 1) {
        if (!mineOpen(mine[row][col])) continue;
        mine[row][col] = mineCell(kind);
        placed += 1;
      }
    }
  }
  if (placed < want) {
    for (let row = 0; row < MINE_ROWS && placed < want; row += 1) {
      for (let col = 0; col < MINE_COLS && placed < want; col += 1) {
        if (!mineOpen(mine[row][col])) continue;
        mine[row][col] = mineCell(kind);
        placed += 1;
      }
    }
  }
  return placed;
}

function wrapGold(mine) {
  const seams = [];
  for (let row = 0; row < MINE_ROWS; row += 1) {
    for (let col = 0; col < MINE_COLS; col += 1) {
      if (mine[row][col].kind !== "gold") continue;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const spot = mine[row + dr]?.[col + dc];
        if (mineOpen(spot)) seams.push([col + dc, row + dr]);
      }
    }
  }
  for (const [col, row] of seams) {
    if (mineOpen(mine[row][col])) mine[row][col] = mineCell("seam");
  }
}

export function countMineOre(mine) {
  const tally = { copper: 0, silver: 0, gold: 0, floor: 0, seam: 0, dirt: 0, stone: 0 };
  for (const row of mine || []) {
    for (const cell of row) {
      if (cell && tally[cell.kind] != null) tally[cell.kind] += 1;
    }
  }
  return tally;
}

export function mineLandmarks(mine) {
  const bags = { copper: [], silver: [], gold: [] };
  for (let row = 0; row < (mine || []).length; row += 1) {
    for (let col = 0; col < mine[row].length; col += 1) {
      const kind = mine[row][col]?.kind;
      if (bags[kind]) bags[kind].push([col, row]);
    }
  }
  const marks = [];
  for (const kind of ["copper", "silver", "gold"]) {
    const spots = bags[kind];
    if (!spots.length) continue;
    const col = Math.round(spots.reduce((sum, spot) => sum + spot[0], 0) / spots.length);
    const row = Math.round(spots.reduce((sum, spot) => sum + spot[1], 0) / spots.length);
    marks.push({ kind, col, row });
  }
  return marks;
}

/** Western Chamber Mine. 55 × 72. Exact 72 / 72 / 72 seams. */
export function generateMine(seed = "gm-001") {
  const rand = mulberry32(hashSeed(`${seed}:chamber-mine`));
  const mine = [];
  for (let row = 0; row < MINE_ROWS; row += 1) {
    mine[row] = [];
    for (let col = 0; col < MINE_COLS; col += 1) {
      mine[row][col] = mineCell(rand() < 0.3 ? "dirt" : "stone");
    }
  }
  for (let row = 35; row <= 37; row += 1) {
    for (let col = 50; col <= 54; col += 1) mine[row][col] = { kind: "floor", hp: 1 };
  }
  growOre(mine, "copper", 8, rand, 47, 50, 33, 39, 4);
  growOre(mine, "copper", 52, rand, 36, 50, 8, 64, 6);
  growOre(mine, "copper", 12, rand, 32, 40, 20, 52, 5);
  growOre(mine, "silver", 54, rand, 18, 36, 10, 62, 6);
  growOre(mine, "silver", 12, rand, 32, 40, 18, 54, 5);
  growOre(mine, "silver", 6, rand, 14, 22, 16, 56, 4);
  growOre(mine, "gold", 60, rand, 2, 18, 6, 66, 5);
  growOre(mine, "gold", 12, rand, 14, 22, 14, 58, 4);
  wrapGold(mine);
  return mine;
}

/** The first opening of the Works. One hallway, one hall. Not a second mine. */
export const WORKS_COLS = 13;
export const WORKS_ROWS = 64;
export const WORKS_SPAWN = { col: 6, row: 58, facing: "up" };

const WORKS_STORY = {
  14: "A hoist chain. It snapped under a load.",
  20: "A lamp still seated. The glass is black.",
  26: "A cart. The axle is bent toward the hall.",
  32: "The worked mark again. It points up, into the hall.",
  38: "Scorch on the masonry. The heat went out.",
  44: "A second set of tools. They were dropped, not stored.",
  50: "The collapse is newer than the walls.",
  56: "The hall is close. The air is still.",
};

export function generateWorks() {
  const works = [];
  for (let row = 0; row < WORKS_ROWS; row += 1) {
    works[row] = [];
    for (let col = 0; col < WORKS_COLS; col += 1) works[row][col] = { kind: "wall", hp: 1 };
  }
  for (const col of [5, 6, 7]) {
    works[0][col] = { kind: "dark", hp: 1 };
    works[1][col] = { kind: "seal", hp: 1 };
  }
  fill(works, "floor", 2, 2, 10, 8);
  works[3][3] = { kind: "mark", hp: 1 };
  works[5][4] = { kind: "cradle", hp: 1 };
  fill(works, "machine", 8, 3, 10, 5);
  works[6][6] = { kind: "scorch", hp: 1 };
  works[7][2] = { kind: "tools", hp: 1 };
  fill(works, "floor", 5, 9, 7, 9);
  for (let row = 10; row <= 57; row += 1) {
    const line = WORKS_STORY[row] || "";
    works[row][6] = line ? { kind: "collapse", hp: 4, line } : { kind: "floor", hp: 1 };
  }
  works[14][5] = { kind: "chain", hp: 1 };
  works[14][7] = { kind: "haft", hp: 1 };
  works[20][7] = { kind: "ember", hp: 1 };
  works[26][5] = { kind: "cart", hp: 1 };
  works[44][7] = { kind: "score", hp: 1 };
  fill(works, "floor", 3, 58, 9, 61);
  works[62][6] = { kind: "exit", hp: 1 };
  return works;
}

/** One band under the lid. Depths 145 through 159. The face at 160 does not open. */
export const UNDER_COLS = 9;
export const UNDER_ROWS = 16;
export const UNDER_SPAWN = { col: 4, row: 15, facing: "up" };
export const LID_DEPTH = 144;
export const CUT_DEPTH = 160;

export function underDepth(row) {
  return CUT_DEPTH - row;
}

export function generateUnder() {
  const under = [];
  for (let row = 0; row < UNDER_ROWS; row += 1) {
    under[row] = [];
    for (let col = 0; col < UNDER_COLS; col += 1) under[row][col] = { kind: "ashwall", hp: 1 };
  }
  for (let row = 1; row < UNDER_ROWS; row += 1) {
    for (const col of [3, 4, 5]) under[row][col] = { kind: "ashfloor", hp: 1 };
  }
  under[15][4] = { kind: "stair", hp: 1 };
  for (const col of [3, 4, 5]) under[12][col] = { kind: "ash", hp: 2 };
  under[9][2] = { kind: "ashfloor", hp: 1 };
  under[9][6] = { kind: "ashfloor", hp: 1 };
  under[8][2] = { kind: "rest", hp: 1 };
  under[6][6] = { kind: "notch", hp: 1 };
  under[5][2] = { kind: "notch", hp: 1 };
  under[1][4] = { kind: "light", hp: 1 };
  for (const col of [3, 4, 5]) under[0][col] = { kind: "cut", hp: 1 };
  return under;
}
