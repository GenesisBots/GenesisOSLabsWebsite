/** Surface Camp V2.1 scenery. Procedural fallback art; missing sprites stay safe. */

import { COLORS, spriteReady } from "./assets.js";
import { BENCH_SILVER, SIGNAL_GOLD, currentPick, hasUnknownMaterial, ownedMaps } from "./sim.js?v=gcoin-option2-20261223";
import { WING } from "./world.js";

const SPRITE = 32;
const SPAWN_OX = 64;

const INK = "#120c08";
const SKY_TOP = "#0a101e";
const SKY_MID = "#141e30";
const SKY_LOW = "#222c40";
const DUSK = "#603a3e";
const HORIZON = "#cc7638";
const HORIZON_HI = "#eeac58";
const MOON = "#f4e2a8";
const MOON_HI = "#fff6d6";
const MOON_RIM = "#bacedc";
const STAR = "#e8dcc4";
const STAR_DIM = "#8a9ab0";
const MTN_FAR = "#1c2436";
const MTN_MID = "#262c3a";
const MTN_NEAR = "#20262c";
const PINE = "#16261e";
const PINE_HI = "#30462e";
const PINE_FAR = "#121e1c";
const DIRT = "#664630";
const DIRT_L = "#866040";
const DIRT_D = "#422c1e";
const DIRT_WET = "#4e3424";
const GRAVEL = "#746858";
const GRAVEL_L = "#9a8c76";
const GRAVEL_D = "#4c443a";
const TIMBER = "#7a5032";
const TIMBER_L = "#a2724a";
const TIMBER_D = "#442c1c";
const TIMBER_INK = "#22140c";
const TIMBER_WEAR = "#5c3e28";
const RED = "#9e3228";
const RED_L = "#d26048";
const RED_D = "#641c18";
const RED_WEAR = "#842a22";
const STONE = "#685e52";
const STONE_L = "#9a9080";
const STONE_D = "#38322c";
const IRON = "#92949a";
const IRON_L = "#d2d4d8";
const IRON_D = "#44464c";
const FIRE = "#e25822";
const FIRE_H = "#f4c542";
const FIRE_C = "#ffecb0";
const WINDOW = "#ffc064";
const WINDOW_H = "#ffe8a8";
const COPPER = COLORS.copper;
const COPPER_L = "#e09258";
const SILVER = "#c4ccd6";
const GOLD = "#d4a852";
const CREAM = "#e6d2a2";
const SHAFT = "#060508";

export const LADDER_RAIL = TIMBER;
export const LADDER_RUNG = IRON;

function hash2(x, y, n = 0) {
  let h = BigInt(x + 3) * 374761393n + BigInt(y + 5) * 668265263n + BigInt(n + 7) * 1442695041n;
  h = h ^ (h >> 13n);
  h = h * 1274126177n;
  return Number(h & 0xffffffffn);
}

function fill(ctx, x, y, w, h, color) {
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function hline(ctx, x, y, w, color) {
  fill(ctx, x, y, w, 1, color);
}

function vline(ctx, x, y, h, color) {
  fill(ctx, x, y, 1, h, color);
}

function outline(ctx, x, y, w, h, color = INK) {
  hline(ctx, x, y, w, color);
  hline(ctx, x, y + h - 1, w, color);
  vline(ctx, x, y, h, color);
  vline(ctx, x + w - 1, y, h, color);
}

function line(ctx, x0, y0, x1, y1, color, thick = 1) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (true) {
    fill(ctx, x0, y0, thick, thick, color);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
  }
}

function shadow(ctx, x, y, w, h = 5) {
  for (let yy = 0; yy < h; yy += 1) {
    fill(ctx, x, y + yy, w, 1, `rgba(12, 8, 6, ${(130 - yy * 20) / 255})`);
  }
}

function lightPool(ctx, cx, cy, rx, ry, color, strength = 70) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y += 2) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x += 2) {
      const dx = (x - cx) / Math.max(1, rx);
      const dy = (y - cy) / Math.max(1, ry);
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const a = Math.round(strength * (1 - d));
      if (a > 8) fill(ctx, x, y, 2, 2, `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${a / 255})`);
    }
  }
}

function mountainHeight(x, base, amp, seed, freq) {
  const n = Math.sin((x + seed) * freq) + 0.5 * Math.sin((x + seed * 2) * freq * 2.2) + 0.22 * Math.sin((x + seed * 3) * freq * 4.1);
  return Math.round(base - amp * (0.52 + 0.48 * n));
}

function drawSky(ctx, viewWidth) {
  for (let y = 0; y < 142; y += 1) {
    let col = HORIZON_HI;
    if (y < 34) col = SKY_TOP;
    else if (y < 74) col = SKY_MID;
    else if (y < 108) col = SKY_LOW;
    else if (y < 122) col = DUSK;
    else if (y < 132) col = HORIZON;
    fill(ctx, 0, y, viewWidth, 1, col);
    if (y >= 34 && y < 74 && y % 2 === 0) {
      for (let x = 0; x < viewWidth; x += 2) fill(ctx, x + (y & 1), y, 1, 1, SKY_TOP);
    }
    if (y >= 74 && y < 108 && y % 2 === 1) {
      for (let x = 0; x < viewWidth; x += 2) fill(ctx, x, y, 1, 1, SKY_MID);
    }
    if (y >= 108 && y < 122) {
      for (let x = 0; x < viewWidth; x += 1) {
        if ((x + y) & 1) fill(ctx, x, y, 1, 1, y < 116 ? SKY_LOW : DUSK);
      }
    }
    if (y >= 122 && y < 132) {
      for (let x = 0; x < viewWidth; x += 1) {
        if ((x + y) & 1) fill(ctx, x, y, 1, 1, DUSK);
      }
    }
  }
  const stars = [
    [16, 12, STAR], [42, 26, STAR_DIM], [68, 9, STAR], [94, 34, STAR_DIM],
    [124, 16, STAR], [150, 7, STAR], [182, 28, STAR_DIM], [210, 14, STAR],
    [242, 11, STAR], [270, 24, STAR_DIM], [300, 8, STAR], [332, 20, STAR],
    [360, 13, STAR_DIM], [418, 30, STAR], [448, 10, STAR], [468, 22, STAR_DIM],
    [28, 46, STAR_DIM], [86, 52, STAR], [168, 44, STAR_DIM], [256, 48, STAR],
    [346, 42, STAR_DIM], [430, 50, STAR], [58, 18, STAR_DIM], [390, 8, STAR],
  ];
  for (const [x, y, col] of stars) {
    if (x < viewWidth) fill(ctx, x, y, 1, 1, col);
  }
  const mx = Math.min(368, viewWidth - 18);
  const my = 16;
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const dx = x - 7.5;
      const dy = y - 7.5;
      if (dx * dx + dy * dy <= 52) fill(ctx, mx + x, my + y, 1, 1, MOON);
      if (dx * dx + dy * dy <= 16 && dx + dy < -2) fill(ctx, mx + x, my + y, 1, 1, MOON_HI);
    }
  }
  fill(ctx, mx + 11, my + 10, 1, 1, "#d6ba70");
}

function drawMountains(ctx, viewWidth) {
  const layers = [
    [MTN_FAR, 104, 24, 9, 0.032],
    [MTN_MID, 116, 18, 27, 0.046],
    [MTN_NEAR, 128, 12, 51, 0.06],
  ];
  for (const [color, base, amp, seed, freq] of layers) {
    const rgb = color === MTN_FAR ? [28, 36, 54] : color === MTN_MID ? [38, 44, 58] : [32, 38, 44];
    const ridge = `rgb(${Math.min(255, rgb[0] + 22)}, ${Math.min(255, rgb[1] + 18)}, ${Math.min(255, rgb[2] + 16)})`;
    const shade = `rgb(${Math.max(0, rgb[0] - 6)}, ${Math.max(0, rgb[1] - 6)}, ${Math.max(0, rgb[2] - 4)})`;
    for (let x = 0; x < viewWidth; x += 1) {
      const top = mountainHeight(x, base, amp, seed, freq);
      fill(ctx, x, top, 1, 142 - top, color);
      fill(ctx, x, top, 1, 1, ridge);
      for (let y = top + 1; y < top + 3 && y < 142; y += 1) {
        if ((x + y) & 1) fill(ctx, x, y, 1, 1, shade);
      }
    }
  }
}

function drawPine(ctx, x, y, h, far) {
  const leaf = far ? PINE_FAR : PINE;
  const hi = far ? "#26362c" : PINE_HI;
  vline(ctx, x, y - 3, 5, "#1e1812");
  const layers = h > 20 ? 5 : 4;
  const step = Math.max(3, Math.floor(h / layers));
  for (let i = 0; i < layers; i += 1) {
    const top = y - h + i * step;
    const width = 2 + i * 2 + (far ? 0 : 1);
    for (let row = 0; row < step + 2; row += 1) {
      const half = 1 + Math.floor((row * width) / (step + 2));
      const yy = top + row;
      for (let dx = -half; dx <= half; dx += 1) {
        fill(ctx, x + dx, yy, 1, 1, dx <= -half + 1 && row < 2 ? hi : leaf);
      }
      if (!far) {
        fill(ctx, x - half, yy, 1, 1, INK);
        fill(ctx, x + half, yy, 1, 1, INK);
      }
    }
  }
}

function drawPines(ctx, viewWidth) {
  for (let i = 0, x = 4; x < viewWidth; i += 1, x += 14) drawPine(ctx, x, 138, 14 + ((i * 3) % 7), true);
  for (const [i, x] of [8, 34, 52, viewWidth - 32, viewWidth - 12].entries()) {
    if (x > 0 && x < viewWidth) drawPine(ctx, x, 144, 24 + (i % 2) * 4, false);
  }
}

function drawGround(ctx, ox, viewWidth) {
  const at = (px) => ox + (px - SPAWN_OX);
  for (let y = 142; y < 246; y += 1) {
    for (let x = 0; x < viewWidth; x += 1) {
      const n = hash2(x >> 1, y >> 1, 3);
      const m = hash2(x, y, 8);
      let col = DIRT;
      if (y < 168) col = n % 4 === 0 ? DIRT_L : DIRT;
      else if (y < 208) col = n % 3 ? DIRT : DIRT_D;
      else col = n % 3 ? DIRT_WET : DIRT_D;
      if (m % 29 === 0) col = GRAVEL;
      if (m % 61 === 0) col = DIRT_L;
      fill(ctx, x, y, 1, 1, col);
    }
  }
  const pathL = at(-90);
  const pathR = at(760);
  for (let y = 206; y < 246; y += 1) {
    for (let x = Math.max(0, pathL); x < Math.min(viewWidth, pathR); x += 1) {
      const n = hash2(x, y, 9);
      let col = n % 3 ? GRAVEL : GRAVEL_D;
      if (n % 11 === 0) col = GRAVEL_L;
      const local = x - ox + SPAWN_OX;
      if ((local === 198 || local === 199 || local === 278 || local === 279) && y > 214) col = DIRT_D;
      fill(ctx, x, y, 1, 1, col);
    }
  }
  for (const [x0, y0, w, h] of [[-96, 198, 150, 30], [330, 200, 150, 28], [540, 200, 180, 28]]) {
    const left = at(x0);
    for (let y = y0; y < y0 + h; y += 1) {
      for (let x = left; x < left + w; x += 1) {
        if (x < 0 || x >= viewWidth) continue;
        fill(ctx, x, y, 1, 1, hash2(x, y, 12) % 2 ? GRAVEL : GRAVEL_D);
      }
    }
  }
  for (let y = 246; y < 256; y += 1) {
    for (let x = 0; x < viewWidth; x += 1) {
      const n = hash2(x, y, 4);
      let col = y < 250 ? TIMBER : TIMBER_D;
      if (n % 7 === 0) col = TIMBER_L;
      if (n % 17 === 0) col = TIMBER_WEAR;
      fill(ctx, x, y, 1, 1, col);
    }
  }
  hline(ctx, 0, 255, viewWidth, INK);
  for (let x = 0; x < viewWidth; x += 14) {
    vline(ctx, x, 246, 10, TIMBER_INK);
    fill(ctx, x + 1, 248, 1, 1, IRON_D);
  }
}

function plankWall(ctx, x, y, w, h) {
  fill(ctx, x, y, w, h, TIMBER);
  outline(ctx, x, y, w, h);
  for (let yy = y + 2; yy < y + h - 1; yy += 4) {
    hline(ctx, x + 1, yy, w - 2, TIMBER_D);
    hline(ctx, x + 1, yy + 1, w - 2, TIMBER_L);
    if (hash2(x, yy, 2) % 3 === 0) fill(ctx, x + 4 + (yy % 7), yy + 1, 1, 1, TIMBER_WEAR);
  }
  for (let xx = x + 5; xx < x + w - 3; xx += 13) {
    vline(ctx, xx, y + 1, h - 2, TIMBER_INK);
    vline(ctx, xx + 1, y + 1, h - 2, TIMBER_L);
  }
  fill(ctx, x, y, 3, h, TIMBER_D);
  fill(ctx, x + w - 3, y, 3, h, TIMBER_D);
}

function stoneBase(ctx, x, y, w, h = 12) {
  fill(ctx, x, y, w, h, STONE);
  outline(ctx, x, y, w, h);
  let row = 0;
  for (let yy = y + 2; yy < y + h - 1; yy += 4) {
    const offset = row % 2 ? 3 : 0;
    for (let xx = x + 2 + offset; xx < x + w - 3; xx += 8) {
      hline(ctx, xx, yy, 6, STONE_D);
      fill(ctx, xx + 1, yy - 1, 1, 1, STONE_L);
    }
    row += 1;
  }
  hline(ctx, x + 1, y + 1, w - 2, STONE_L);
}

function shingleRoof(ctx, x, y, w, h) {
  const peak = x + Math.floor(w / 2);
  for (let row = 0; row < h; row += 1) {
    const half = Math.floor(((row + 1) * (w / 2)) / h);
    const left = peak - half;
    const right = peak + half;
    const yy = y + row;
    for (let xx = left; xx <= right; xx += 1) {
      let col = RED;
      if (xx < peak - 1) col = row < 3 ? RED_L : RED;
      else if (xx > peak + 1) col = RED_D;
      if (row % 3 === 2) col = xx >= peak ? RED_WEAR : RED_D;
      fill(ctx, xx, yy, 1, 1, col);
    }
    fill(ctx, left, yy, 1, 1, INK);
    fill(ctx, right, yy, 1, 1, INK);
    if (row < h - 1) fill(ctx, left + 1, yy, 1, 1, row < 4 ? MOON_RIM : RED_L);
    if (row % 3 === 0) {
      const offset = Math.floor(row / 3) % 2 ? 2 : 0;
      for (let xx = left + 2 + offset; xx < right - 1; xx += 5) {
        fill(ctx, xx, yy, 1, 1, RED_D);
        if (xx + 1 < right) fill(ctx, xx + 1, yy + 1, 1, 1, RED_L);
      }
    }
  }
  hline(ctx, x - 1, y + h - 1, w + 2, INK);
  fill(ctx, peak, y, 1, 1, INK);
  hline(ctx, peak - 1, y + 1, 3, RED_L);
}

function windowPane(ctx, x, y, w = 13, h = 13) {
  fill(ctx, x - 1, y - 1, w + 2, h + 2, TIMBER_D);
  outline(ctx, x - 1, y - 1, w + 2, h + 2);
  fill(ctx, x, y, w, h, INK);
  fill(ctx, x + 1, y + 1, w - 2, h - 2, WINDOW);
  hline(ctx, x + 1, y + Math.floor(h / 2), w - 2, TIMBER_D);
  vline(ctx, x + Math.floor(w / 2), y + 1, h - 2, TIMBER_D);
  fill(ctx, x + 2, y + 2, 1, 1, WINDOW_H);
  fill(ctx, x + 3, y + 2, 1, 1, WINDOW_H);
  lightPool(ctx, x + Math.floor(w / 2), y + h + 10, 18, 14, [255, 168, 78], 52);
}

function door(ctx, x, y, w = 18, h = 34) {
  fill(ctx, x, y, w, h, TIMBER_D);
  outline(ctx, x, y, w, h);
  fill(ctx, x + 2, y + 2, w - 4, h - 3, "#301e12");
  for (let yy = y + 4; yy < y + h - 3; yy += 5) hline(ctx, x + 3, yy, w - 6, TIMBER_INK);
  fill(ctx, x + 2, y + 2, 2, h - 4, IRON_D);
  fill(ctx, x + w - 5, y + Math.floor(h / 2), 1, 1, GOLD);
  fill(ctx, x + w - 4, y + Math.floor(h / 2), 1, 1, GOLD);
}

function crate(ctx, x, y, w = 18, h = 16, ore = null) {
  shadow(ctx, x + 1, y + h, w, 3);
  fill(ctx, x, y, w, h, TIMBER);
  outline(ctx, x, y, w, h);
  hline(ctx, x + 1, y + 1, w - 2, TIMBER_L);
  vline(ctx, x + 1, y + 1, h - 2, TIMBER_L);
  hline(ctx, x + 1, y + h - 2, w - 2, TIMBER_D);
  hline(ctx, x + 2, y + Math.floor(h / 2), w - 4, TIMBER_D);
  vline(ctx, x + Math.floor(w / 2), y + 2, h - 4, TIMBER_D);
  fill(ctx, x + 3, y + 3, 1, 1, IRON_D);
  fill(ctx, x + w - 4, y + 3, 1, 1, IRON_D);
  if (ore) {
    fill(ctx, x + 4, y + 3, 4, 3, ore);
    fill(ctx, x + 9, y + 4, 5, 3, ore);
    fill(ctx, x + 5, y + 3, 1, 1, CREAM);
  }
}

function timberStack(ctx, x, y) {
  shadow(ctx, x, y + 16, 30, 3);
  for (const [i, yy] of [[0, y + 10], [1, y + 5], [2, y]]) {
    fill(ctx, x + i, yy, 28, 5, TIMBER);
    outline(ctx, x + i, yy, 28, 5);
    hline(ctx, x + i + 1, yy + 1, 26, TIMBER_L);
    fill(ctx, x + i + 2, yy + 2, 1, 1, TIMBER_D);
    fill(ctx, x + i + 25, yy + 2, 1, 1, TIMBER_D);
  }
}

function sack(ctx, x, y, ore) {
  shadow(ctx, x, y + 12, 12, 3);
  fill(ctx, x + 1, y + 3, 10, 9, "#845c3a");
  outline(ctx, x + 1, y + 3, 10, 9);
  fill(ctx, x + 3, y, 6, 4, TIMBER_L);
  fill(ctx, x + 4, y + 6, 4, 3, ore);
}

function drawLodge(ctx, ox, developed) {
  const x = ox + (120 - SPAWN_OX);
  const y = 76;
  const w = 88;
  shadow(ctx, x + 1, 216, w + 2, 5);
  shingleRoof(ctx, x - 6, y, w + 12, 38);
  fill(ctx, x + 66, y + 8, 11, 28, STONE);
  outline(ctx, x + 66, y + 8, 11, 28);
  fill(ctx, x + 64, y + 5, 15, 5, STONE_D);
  outline(ctx, x + 64, y + 5, 15, 5);
  fill(ctx, x + 71, y + 2, 1, 1, "rgba(120, 112, 104, 0.67)");
  fill(ctx, x + 74, y - 3, 1, 1, "rgba(140, 132, 122, 0.47)");
  plankWall(ctx, x + 2, y + 36, w - 4, 70);
  fill(ctx, x, y + 36, w, 4, TIMBER_L);
  outline(ctx, x, y + 36, w, 4);
  stoneBase(ctx, x, 204, w, 12);
  door(ctx, x + 34, y + 68, 20, 36);
  windowPane(ctx, x + 12, y + 50);
  windowPane(ctx, x + 62, y + 50);
  if (developed) {
    fill(ctx, x + 26, y + 64, 36, 4, TIMBER_L);
    outline(ctx, x + 26, y + 64, 36, 4);
    fill(ctx, x + 8, y + 46, 3, 16, IRON_D);
    fill(ctx, x + 5, y + 44, 9, 8, IRON);
    outline(ctx, x + 5, y + 44, 9, 8);
    fill(ctx, x + 7, y + 46, 5, 4, WINDOW);
    lightPool(ctx, x + 10, y + 56, 16, 12, [255, 180, 90], 56);
    fill(ctx, x + 4, 200, 10, 4, TIMBER);
    fill(ctx, x + 74, 200, 10, 4, TIMBER);
  }
}

function drawStoreUnbuilt(ctx, ox) {
  const shift = ox - SPAWN_OX;
  shadow(ctx, 8 + shift, 216, 104, 4);
  for (const px of [12, 98]) {
    fill(ctx, px + shift, 152, 7, 64, TIMBER_D);
    outline(ctx, px + shift, 152, 7, 64);
    vline(ctx, px + 1 + shift, 153, 62, TIMBER);
    fill(ctx, px - 4 + shift, 148, 15, 5, CREAM);
    fill(ctx, px + shift, 176, 7, 3, IRON_D);
  }
  fill(ctx, 10 + shift, 146, 96, 5, TIMBER);
  outline(ctx, 10 + shift, 146, 96, 5);
  timberStack(ctx, 18 + shift, 176);
  crate(ctx, 22 + shift, 198, 20, 16);
  crate(ctx, 46 + shift, 194, 18, 20, COPPER);
  crate(ctx, 68 + shift, 200, 18, 14);
  sack(ctx, 86 + shift, 202, COPPER);
  vline(ctx, 16 + shift, 190, 22, CREAM);
  vline(ctx, 104 + shift, 192, 20, CREAM);
}

function drawStorehouse(ctx, ox, game) {
  const x = ox + (4 - SPAWN_OX);
  const y = 110;
  const w = 112;
  const bank = game?.bank || {};
  shadow(ctx, x + 1, 222, w + 2, 5);
  shingleRoof(ctx, x - 2, y, w + 4, 30);
  plankWall(ctx, x + 2, y + 28, w - 4, 72);
  fill(ctx, x, y + 28, w, 4, TIMBER_L);
  stoneBase(ctx, x, 210, w, 12);
  const ores = [
    ["copper", COPPER, bank.copper],
    ["silver", SILVER, bank.silver],
    ["gold", GOLD, bank.gold],
  ];
  ores.forEach(([name, ore, amount], i) => {
    const bx = x + 8 + i * 28;
    fill(ctx, bx, y + 48, 24, 38, TIMBER_INK);
    outline(ctx, bx, y + 48, 24, 38);
    hline(ctx, bx + 1, y + 50, 22, TIMBER_D);
    if (name === "copper" || amount) {
      fill(ctx, bx + 3, y + 66, 8, 9, ore);
      fill(ctx, bx + 12, y + 62, 8, 11, ore);
      fill(ctx, bx + 5, y + 67, 1, 1, CREAM);
      fill(ctx, bx + 14, y + 64, 1, 1, CREAM);
      if (name === "copper") {
        fill(ctx, bx + 4, y + 54, 6, 5, COPPER);
        fill(ctx, bx + 13, y + 54, 6, 5, COPPER);
      }
    }
    fill(ctx, bx + 2, y + 78, 20, 4, TIMBER_D);
  });
  door(ctx, x + 90, y + 56, 14, 42);
  fill(ctx, x + 52, y + 30, 3, 8, IRON_D);
  fill(ctx, x + 48, y + 38, 11, 8, IRON);
  outline(ctx, x + 48, y + 38, 11, 8);
  fill(ctx, x + 51, y + 40, 5, 4, WINDOW);
  lightPool(ctx, x + 54, y + 50, 20, 14, [255, 176, 88], 54);
  crate(ctx, x + 4, 214, 16, 10);
  sack(ctx, x + 24, 212, COPPER);
}

function drawCart(ctx, ox, game) {
  const x = ox + (68 - SPAWN_OX);
  const y = 200;
  const load = game?.bank || {};
  shadow(ctx, x + 2, y + 28, 54, 4);
  fill(ctx, x + 6, y + 8, 46, 16, TIMBER);
  outline(ctx, x + 6, y + 8, 46, 16);
  hline(ctx, x + 7, y + 9, 44, TIMBER_L);
  vline(ctx, x + 20, y + 9, 14, TIMBER_D);
  vline(ctx, x + 36, y + 9, 14, TIMBER_D);
  fill(ctx, x + 1, y + 12, 6, 4, TIMBER_D);
  fill(ctx, x + 8, y + 10, 1, 1, IRON_D);
  fill(ctx, x + 48, y + 10, 1, 1, IRON_D);
  for (const wx of [x + 12, x + 40]) {
    fill(ctx, wx, y + 22, 12, 12, TIMBER_D);
    outline(ctx, wx, y + 22, 12, 12);
    fill(ctx, wx + 4, y + 26, 4, 4, IRON);
    fill(ctx, wx + 5, y + 27, 1, 1, IRON_L);
    hline(ctx, wx + 1, y + 27, 10, IRON_D);
  }
  const mound = (ore, px, color) => {
    const n = Math.min(8, load[ore] || 0);
    if (!n) return;
    fill(ctx, px, y + 4 - Math.min(3, n), 10, 6 + Math.min(3, n), color);
    fill(ctx, px + 2, y + 5 - Math.min(3, n), 3, 2, CREAM);
  };
  mound("copper", x + 12, COPPER);
  mound("silver", x + 24, SILVER);
  mound("gold", x + 36, GOLD);
  if (!load.copper && !load.silver && !load.gold) fill(ctx, x + 16, y + 11, 22, 3, TIMBER_D);
}

function drawFire(ctx, ox) {
  const x = ox + (174 - SPAWN_OX);
  const y = 216;
  shadow(ctx, x - 2, y + 16, 30, 3);
  for (const [dx, dy] of [[0, 8], [8, 12], [18, 11], [24, 7]]) {
    fill(ctx, x + dx, y + dy, 8, 6, STONE);
    outline(ctx, x + dx, y + dy, 8, 6);
    fill(ctx, x + dx + 2, y + dy + 1, 1, 1, STONE_L);
  }
  fill(ctx, x + 8, y + 10, 14, 4, TIMBER_D);
  fill(ctx, x + 12, y + 2, 8, 10, FIRE);
  fill(ctx, x + 14, y - 4, 5, 8, FIRE_H);
  fill(ctx, x + 15, y - 8, 3, 6, FIRE_C);
  fill(ctx, x + 10, y + 4, 3, 6, FIRE);
  fill(ctx, x + 20, y + 5, 3, 5, FIRE_H);
  lightPool(ctx, x + 16, y + 6, 46, 30, [255, 148, 58], 78);
}

function drawHoist(ctx, ox, developed, bank) {
  const shift = ox - SPAWN_OX;
  const apexX = 242 + shift;
  const apexY = developed ? 62 : 70;
  const leftFoot = 212 + shift;
  const rightFoot = 272 + shift;
  const footY = 218;
  shadow(ctx, 204 + shift, 226, 78, 5);
  line(ctx, leftFoot - 3, footY, apexX - 10, apexY + 12, INK, 3);
  line(ctx, leftFoot - 1, footY, apexX - 8, apexY + 12, TIMBER, 9);
  line(ctx, leftFoot + 1, footY, apexX - 6, apexY + 12, TIMBER_L, 2);
  line(ctx, rightFoot - 7, footY, apexX + 8, apexY + 12, INK, 3);
  line(ctx, rightFoot - 8, footY, apexX + 1, apexY + 12, TIMBER, 9);
  line(ctx, rightFoot - 6, footY, apexX + 3, apexY + 12, TIMBER_D, 2);
  fill(ctx, leftFoot - 1, footY - 4, 10, 5, IRON_D);
  fill(ctx, rightFoot - 8, footY - 4, 10, 5, IRON_D);
  for (const t of [0.32, 0.55, 0.76]) {
    const y = Math.round(apexY + 18 + t * (footY - apexY - 18));
    const lx = Math.round(leftFoot + 4 + (apexX - 6 - leftFoot) * (1 - t));
    const rx = Math.round(rightFoot - 4 + (apexX + 4 - rightFoot) * (1 - t));
    fill(ctx, lx, y, Math.max(6, rx - lx), 4, TIMBER_D);
    hline(ctx, lx, y, Math.max(6, rx - lx), TIMBER);
    fill(ctx, lx, y, 4, 4, IRON);
    fill(ctx, rx - 3, y, 4, 4, IRON);
    line(ctx, lx + 2, y + 3, rx - 2, y + 12, TIMBER_D, 2);
    line(ctx, rx - 2, y + 3, lx + 2, y + 12, TIMBER, 1);
  }
  fill(ctx, apexX - 20, apexY + 10, 40, 8, TIMBER_L);
  outline(ctx, apexX - 20, apexY + 10, 40, 8);
  fill(ctx, apexX - 18, apexY + 12, 4, 4, IRON);
  fill(ctx, apexX + 14, apexY + 12, 4, 4, IRON);
  const r = developed ? 14 : 12;
  const cx = apexX;
  const cy = apexY + 7;
  for (let y = -r - 1; y <= r + 1; y += 1) {
    for (let x = -r - 1; x <= r + 1; x += 1) {
      const d = x * x + y * y;
      if (d <= (r + 1) * (r + 1)) fill(ctx, cx + x, cy + y, 1, 1, INK);
      if (d <= r * r) fill(ctx, cx + x, cy + y, 1, 1, d > (r - 3) * (r - 3) ? IRON : IRON_D);
      if (d <= 6) fill(ctx, cx + x, cy + y, 1, 1, IRON_L);
    }
  }
  for (let ang = 0; ang < 360; ang += 45) {
    const rad = (ang * Math.PI) / 180;
    line(ctx, cx, cy, cx + Math.round(Math.cos(rad) * (r - 2)), cy + Math.round(Math.sin(rad) * (r - 2)), IRON_L, 1);
  }
  fill(ctx, cx, cy, 1, 1, INK);
  vline(ctx, cx, cy + r, 168, IRON);
  vline(ctx, cx + 1, cy + r, 168, IRON_D);
  const by = developed ? 176 : 184;
  fill(ctx, cx - 8, by, 16, 12, IRON_D);
  outline(ctx, cx - 8, by, 16, 12);
  fill(ctx, cx - 6, by + 2, 12, 8, IRON);
  hline(ctx, cx - 6, by + 3, 12, IRON_L);
  fill(ctx, cx - 2, by - 3, 4, 3, IRON_D);
  if (bank?.copper) {
    fill(ctx, cx - 5, by + 4, 10, 4, COPPER);
    fill(ctx, cx - 3, by + 5, 1, 1, COPPER_L);
  }
  fill(ctx, 204 + shift, 216, 76, 9, STONE);
  outline(ctx, 204 + shift, 216, 76, 9);
  hline(ctx, 205 + shift, 217, 74, STONE_L);
  for (let bx = 210; bx < 274; bx += 10) fill(ctx, bx + shift, 220, 1, 1, IRON_D);
}

function drawHearth(ctx, ox) {
  const x = ox + (320 - SPAWN_OX);
  const y = 172;
  shadow(ctx, x - 8, y + 52, 94, 4);
  stoneBase(ctx, x - 10, y + 38, 94, 14);
  fill(ctx, x, y, 72, 42, STONE);
  outline(ctx, x, y, 72, 42);
  for (let yy = y + 4; yy < y + 40; yy += 6) {
    const offset = Math.floor((yy - y) / 6) % 2 === 0 ? 0 : 5;
    for (let xx = x + 3 + offset; xx < x + 68; xx += 10) {
      hline(ctx, xx, yy, 8, STONE_D);
      fill(ctx, xx + 1, yy - 1, 1, 1, STONE_L);
    }
  }
  fill(ctx, x + 18, y + 14, 28, 18, IRON_D);
  outline(ctx, x + 18, y + 14, 28, 18);
  fill(ctx, x + 22, y + 18, 20, 10, "#30201a");
  fill(ctx, x + 54, y - 30, 14, 34, STONE);
  outline(ctx, x + 54, y - 30, 14, 34);
  fill(ctx, x + 52, y - 34, 18, 5, STONE_D);
  fill(ctx, x + 76, y + 30, 20, 6, IRON);
  outline(ctx, x + 76, y + 30, 20, 6);
  fill(ctx, x + 80, y + 24, 12, 6, IRON_L);
  fill(ctx, x + 83, y + 36, 6, 8, IRON_D);
  fill(ctx, x + 78, y + 20, 3, 8, TIMBER);
  crate(ctx, ox + (402 - SPAWN_OX), 208, 16, 14);
}

function drawSmelter(ctx, ox, game) {
  const x = ox + (312 - SPAWN_OX);
  const y = 122;
  const queued = game?.smelterQueue?.length || 0;
  const bars = game?.bank || {};
  shadow(ctx, x - 8, y + 98, 102, 5);
  stoneBase(ctx, x - 10, y + 82, 98, 16);
  fill(ctx, x, y, 80, 84, STONE);
  outline(ctx, x, y, 80, 84);
  for (let yy = y + 5; yy < y + 80; yy += 7) {
    const offset = Math.floor((yy - y) / 7) % 2 === 0 ? 0 : 6;
    for (let xx = x + 3 + offset; xx < x + 74; xx += 11) {
      hline(ctx, xx, yy, 9, STONE_D);
      fill(ctx, xx + 2, yy - 1, 1, 1, STONE_L);
    }
  }
  for (const [px, py] of [[x + 6, y + 6], [x + 70, y + 6], [x + 6, y + 74], [x + 70, y + 74]]) fill(ctx, px, py, 3, 3, IRON);
  fill(ctx, x + 14, y + 26, 46, 34, IRON_D);
  outline(ctx, x + 14, y + 26, 46, 34);
  fill(ctx, x + 18, y + 30, 38, 26, TIMBER_INK);
  fill(ctx, x + 22, y + 34, 30, 18, queued ? "#fff1b8" : FIRE);
  fill(ctx, x + 28, y + 38, 18, 10, FIRE_H);
  fill(ctx, x + 34, y + 42, 8, 5, FIRE_C);
  fill(ctx, x + 16, y + 28, 4, 30, IRON);
  fill(ctx, x + 54, y + 28, 4, 30, IRON);
  lightPool(ctx, x + 38, y + 48, 52, 36, [255, 138, 48], 86);
  fill(ctx, x + 52, y - 84, 18, 86, STONE);
  outline(ctx, x + 52, y - 84, 18, 86);
  for (let yy = y - 78; yy < y - 4; yy += 8) hline(ctx, x + 53, yy, 16, STONE_D);
  fill(ctx, x + 50, y - 90, 22, 8, STONE_D);
  outline(ctx, x + 50, y - 90, 22, 8);
  if (queued) {
    fill(ctx, x + 60, y - 96, 2, 2, "rgba(128, 120, 112, 0.67)");
    fill(ctx, x + 64, y - 104, 2, 2, "rgba(146, 138, 128, 0.51)");
  }
  fill(ctx, x + 8, y + 66, 50, 10, TIMBER_INK);
  fill(ctx, x + 10, y + 68, 12, 6, bars.copperBar ? CREAM : "#2a2018");
  fill(ctx, x + 26, y + 68, 12, 6, bars.silverBar ? SILVER : "#2a2018");
  fill(ctx, x + 42, y + 68, 12, 6, bars.goldBar ? GOLD : "#2a2018");
  fill(ctx, x + 86, y + 60, 30, 6, TIMBER);
  outline(ctx, x + 86, y + 60, 30, 6);
  fill(ctx, x + 88, y + 66, 4, 16, TIMBER_D);
  fill(ctx, x + 110, y + 66, 4, 16, TIMBER_D);
  fill(ctx, x + 92, y + 52, 16, 4, IRON);
  fill(ctx, x + 99, y + 46, 3, 10, TIMBER_L);
  fill(ctx, x + 90, y + 48, 8, 3, IRON_L);
  crate(ctx, ox + (402 - SPAWN_OX), 210, 16, 12, bars.copper ? COPPER : null);
}

function drawSurvey(ctx, ox, game) {
  const x = ox + (398 - SPAWN_OX);
  const y = 86;
  const maps = ownedMaps(game);
  shadow(ctx, x + 2, y + 56, 42, 3);
  fill(ctx, x + 8, y + 40, 5, 18, TIMBER_D);
  fill(ctx, x + 34, y + 40, 5, 18, TIMBER_D);
  fill(ctx, x, y, 48, 42, TIMBER);
  outline(ctx, x, y, 48, 42);
  fill(ctx, x + 3, y + 3, 42, 36, CREAM);
  hline(ctx, x + 1, y + 1, 46, TIMBER_L);
  hline(ctx, x + 8, y + 16, 30, TIMBER);
  hline(ctx, x + 8, y + 23, 30, TIMBER);
  hline(ctx, x + 8, y + 30, 20, TIMBER);
  fill(ctx, x + 12, y + 18, 1, 1, TIMBER_D);
  const chip = (id) => (id === "chamber" ? "#243044" : id === "works" ? "#a33b2b" : id === "under" ? "#8a9bb0" : "#3d5a34");
  maps.forEach((map, index) => fill(ctx, x + 8 + index * 10, y + 6, 8, 6, chip(map.id)));
  if (game?.lamp === "founder" || game?.cutSeen || game?.readWorked || game?.readWorks || game?.readNotch) {
    fill(ctx, x + 8, y + 32, 8, 4, game?.readWorked ? "#1c1611" : "#d9d0bc");
    fill(ctx, x + 20, y + 32, 8, 4, game?.readWorks ? "#1c1611" : "#d9d0bc");
    fill(ctx, x + 32, y + 32, 8, 4, game?.readNotch ? "#1c1611" : "#d9d0bc");
  }
}

function drawSignal(ctx, ox, game) {
  const x = ox + (452 - SPAWN_OX);
  const y = 14;
  const built = game?.signalPost === true;
  const h = built ? 82 : 68;
  shadow(ctx, x + 1, y + h + 10, 18, 3);
  fill(ctx, x + 5, y + 6, 10, h, TIMBER);
  outline(ctx, x + 5, y + 6, 10, h);
  vline(ctx, x + 6, y + 7, h - 2, TIMBER_L);
  vline(ctx, x + 13, y + 7, h - 2, TIMBER_D);
  fill(ctx, x + 1, y, 18, 6, STONE_D);
  outline(ctx, x + 1, y, 18, 6);
  fill(ctx, x - 6, y + 18, 32, 7, TIMBER_L);
  outline(ctx, x - 6, y + 18, 32, 7);
  vline(ctx, x + 9, y + 8, h - 4, IRON_D);
  fill(ctx, x + 15, y + 8, 4, built ? 78 : 62, built ? "#8d8d93" : "#5a5a60");
  fill(ctx, x + 4, y + 36, 12, 3, IRON);
  if (built) {
    fill(ctx, x - 1, y + 10, 12, 12, STONE);
    outline(ctx, x - 1, y + 10, 12, 12);
    fill(ctx, x + 13, y + 12, 12, 7, SILVER);
    fill(ctx, x + 3, y + 14, 4, 4, COLORS.relic);
    lightPool(ctx, x + 10, y + 16, 14, 10, [180, 200, 220], 40);
    return;
  }
  const banked = game?.bank?.gold || 0;
  const filled = Math.round(16 * Math.max(0, Math.min(1, banked / SIGNAL_GOLD)));
  fill(ctx, x + 2, y + h - 2, 14, 4, TIMBER_D);
  if (filled > 0) fill(ctx, x + 2, y + h - 2, filled, 4, COLORS.gold);
}

function drawArchive(ctx, ox, game, sprites, paintCoin) {
  const x = ox + (424 - SPAWN_OX);
  const y = 148;
  const built = game?.archive === true;
  const found = hasUnknownMaterial(game);
  shadow(ctx, x, y + 40, 30, 3);
  stoneBase(ctx, x, y + 32, 30, 8);
  fill(ctx, x + 2, y + 12, 7, 22, "#7d7468");
  fill(ctx, x + 21, y + 12, 7, 22, "#7d7468");
  if (built) {
    fill(ctx, x + 2, y + 8, 26, 26, "#7d7468");
    outline(ctx, x + 2, y + 8, 26, 26);
    hline(ctx, x + 3, y + 9, 24, STONE_L);
    fill(ctx, x, y + 4, 30, 5, TIMBER);
    outline(ctx, x, y + 4, 30, 5);
    fill(ctx, x + 11, y + 14, 8, 18, TIMBER_INK);
    if (game?.doorPhase && game.doorPhase !== "closed") {
      fill(ctx, x + 13, y + 18, 4, 4, "#100e12");
      return;
    }
    if (typeof paintCoin === "function") paintCoin(ctx, sprites, x + 7, y + 14, 16);
    lightPool(ctx, x + 15, y + 22, 12, 10, [232, 196, 96], 36);
    return;
  }
  fill(ctx, x + 4, y + 8, 8, 5, STONE_L);
  fill(ctx, x + 16, y + 10, 8, 4, STONE);
  fill(ctx, x + 8, y + 16, 14, 16, STONE_D);
  outline(ctx, x + 8, y + 16, 14, 16);
  if (found) fill(ctx, x + 8, y + 36, 14, 4, "#c8bba6");
}

function drawRack(ctx, ox, game) {
  const x = ox + (292 - SPAWN_OX);
  const y = 168;
  const pick = currentPick(game);
  shadow(ctx, x, y + 42, 24, 3);
  fill(ctx, x + 2, y, 4, 42, TIMBER_D);
  fill(ctx, x + 17, y, 4, 42, TIMBER_D);
  fill(ctx, x, y + 8, 22, 3, TIMBER);
  fill(ctx, x, y + 22, 22, 3, TIMBER);
  const head = pick === "gold" ? "#f3e2a0" : pick === "silver" ? COLORS.silver : pick === "copper" ? "#e39a6a" : IRON_L;
  fill(ctx, x + 4, y + 10, 12, 2, head);
  fill(ctx, x + 6, y + 24, 10, 2, pick === "silver" || pick === "gold" ? SILVER : IRON);
  fill(ctx, x + 5, y + 11, 1, 1, TIMBER_L);
}

function drawLamp(ctx, ox, game) {
  const x = ox + (198 - SPAWN_OX);
  const y = 196;
  const founder = game?.lamp === "founder";
  const copper = game?.lamp === "copper";
  fill(ctx, x + 6, y, 3, 16, TIMBER_D);
  fill(ctx, x, y + 14, 16, 13, founder ? "#c5d4de" : copper ? COPPER : IRON);
  outline(ctx, x, y + 14, 16, 13);
  fill(ctx, x + 4, y + 17, 8, 6, copper || founder ? "#fff1b8" : WINDOW);
  fill(ctx, x + 5, y + 18, 1, 1, WINDOW_H);
  if (founder) fill(ctx, x + 6, y + 15, 3, 3, COLORS.relic);
  lightPool(ctx, x + 8, y + 22, 20, 14, [255, 186, 96], 56);
  if (game?.boundSack) {
    fill(ctx, ox + (86 - SPAWN_OX), 188, 16, 18, "#6b4428");
    fill(ctx, ox + (90 - SPAWN_OX), 184, 10, 6, COPPER);
  }
}

function drawPlot(ctx, ox, game) {
  const x = ox + (348 - SPAWN_OX);
  const y = 188;
  fill(ctx, x, y + 28, 40, 6, TIMBER_D);
  if (currentPick(game) === "silver" || currentPick(game) === "gold") {
    fill(ctx, x + 4, y + 10, 4, 20, TIMBER_D);
    fill(ctx, x + 30, y + 10, 4, 20, TIMBER_D);
    fill(ctx, x + 2, y + 6, 36, 6, TIMBER);
    fill(ctx, x + 22, y + 2, 12, 4, COLORS.silver);
    return;
  }
  fill(ctx, x + 2, y + 4, 3, 26, "#c4a574");
  fill(ctx, x + 35, y + 4, 3, 26, "#c4a574");
  fill(ctx, x + 5, y + 8, 30, 2, CREAM);
  fill(ctx, x + 5, y + 18, 30, 2, CREAM);
  const banked = game?.bank?.silver || 0;
  const filled = Math.round(32 * Math.max(0, Math.min(1, banked / BENCH_SILVER)));
  fill(ctx, x + 4, y + 24, 32, 4, "#2a1d14");
  if (filled > 0) fill(ctx, x + 4, y + 24, filled, 4, COLORS.silver);
}

function drawWorksMarks(ctx, ox, game) {
  if (!game?.founderPick && !game?.plate && game?.worksPhase !== "open") return;
  const x = ox + (300 - SPAWN_OX);
  const y = 214;
  fill(ctx, x, y, 18, 16, "#2a241c");
  if (game?.founderPick) {
    fill(ctx, x + 3, y + 3, 12, 3, "#f4ead4");
    fill(ctx, x + 12, y + 2, 3, 5, COLORS.relic);
  }
  if (game?.plate || game?.worksPhase === "open") fill(ctx, x + 4, y + 9, 10, 5, "#cbbfa6");
}

function drawSideYards(ctx, ox) {
  fill(ctx, ox - 760, 168, 470, 4, TIMBER);
  fill(ctx, ox - 760, 198, 470, 3, TIMBER_D);
  for (let i = 0; i < 8; i += 1) fill(ctx, ox - 760 + i * 64, 150, 6, 70, TIMBER_D);
  fill(ctx, ox + 520, 168, 360, 4, TIMBER);
  for (let i = 0; i < 6; i += 1) fill(ctx, ox + 520 + i * 70, 150, 6, 70, TIMBER_D);
}

function campArt(sprites, name) {
  const image = sprites?.[name];
  return spriteReady(image) ? image : null;
}

function blitBottom(ctx, image, cx, bottom) {
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  if (!w || !h) return;
  ctx.drawImage(image, Math.round(cx - w / 2), Math.round(bottom - h), w, h);
}

function drawOwnerCamp(ctx, sprites, ox, game, paintCoin) {
  const lodge = campArt(sprites, game?.storehouse || game?.smelter ? "camp_lodge_dev" : "camp_lodge_new");
  const store = campArt(sprites, game?.storehouse ? "camp_store_built" : "camp_store_unbuilt");
  const hoist = campArt(sprites, game?.storehouse || game?.smelter ? "camp_hoist_dev" : "camp_hoist_new");
  const hearth = campArt(sprites, game?.smelter ? "camp_smelter_built" : "camp_hearth_cold");
  if (!lodge || !store || !hoist || !hearth) return false;
  const at = (x) => ox + (x - SPAWN_OX);
  blitBottom(ctx, hoist, at(242), 220);
  blitBottom(ctx, store, at(-24), 218);
  const crates = campArt(sprites, "camp_crates");
  const barrels = campArt(sprites, "camp_barrels");
  const timber = campArt(sprites, "camp_timber");
  if (crates) blitBottom(ctx, crates, at(-78), 228);
  if (barrels) blitBottom(ctx, barrels, at(18), 228);
  if (timber) blitBottom(ctx, timber, at(-50), 232);
  if (game?.storehouse) {
    const oreBlue = campArt(sprites, "camp_ore_blue");
    const oreGold = campArt(sprites, "camp_ore_gold");
    if (oreBlue) blitBottom(ctx, oreBlue, at(-62), 234);
    if (oreGold) blitBottom(ctx, oreGold, at(8), 234);
  }
  blitBottom(ctx, lodge, at(108), 216);
  const fire = campArt(sprites, "camp_campfire");
  const lantern = campArt(sprites, "camp_lantern");
  const cart = campArt(sprites, "camp_cart");
  const rack = campArt(sprites, "camp_rack");
  const rope = campArt(sprites, "camp_rope_bucket");
  if (fire) blitBottom(ctx, fire, at(168), 232);
  if (lantern) blitBottom(ctx, lantern, at(196), 228);
  if (cart) blitBottom(ctx, cart, at(28), 232);
  if (rack) blitBottom(ctx, rack, at(318), 214);
  if (rope) blitBottom(ctx, rope, at(348), 228);
  blitBottom(ctx, hearth, at(380), 218);
  const bench = campArt(sprites, "camp_bench");
  if (bench) blitBottom(ctx, bench, at(430), 226);
  const workshop = campArt(sprites, game?.pickaxeBench ? "camp_workshop_dev" : "camp_workshop_basic");
  if (workshop) blitBottom(ctx, workshop, at(500), 220);
  const survey = campArt(sprites, "camp_survey");
  if (survey) blitBottom(ctx, survey, at(590), 214);
  const archiveBuilt = game?.archive === true;
  const archive = campArt(sprites, archiveBuilt ? (campArt(sprites, "camp_archive_niche") ? "camp_archive_niche" : "camp_archive_built") : "camp_archive_unbuilt");
  if (archive) blitBottom(ctx, archive, at(668), 210);
  const coinUsed = game?.doorPhase && game.doorPhase !== "closed";
  if (archiveBuilt && archive && !coinUsed && typeof paintCoin === "function") {
    const w = archive.naturalWidth || archive.width || 58;
    const h = archive.naturalHeight || archive.height || 58;
    const left = Math.round(at(668) - w / 2);
    const top = 210 - h;
    lightPool(ctx, left + 24, top + 29, 12, 10, [232, 196, 96], 40);
    paintCoin(ctx, sprites, left + 16, top + 21, 16);
  }
  const signal = campArt(sprites, game?.signalPost ? "camp_signal_built" : "camp_signal_unbuilt");
  if (signal) blitBottom(ctx, signal, at(736), 168);
  return true;
}

export function drawSurfaceCamp(ctx, sprites, colOrigin, viewWidth, game, paintCoin) {
  const ox = (WING - colOrigin) * SPRITE;
  const developed = game?.storehouse === true || game?.smelter === true;
  drawSky(ctx, viewWidth);
  drawMountains(ctx, viewWidth);
  drawPines(ctx, viewWidth);
  drawGround(ctx, ox, viewWidth);
  drawSideYards(ctx, ox);
  if (drawOwnerCamp(ctx, sprites, ox, game, paintCoin)) {
    drawPlot(ctx, ox, game);
    drawWorksMarks(ctx, ox, game);
    return;
  }
  drawSignal(ctx, ox, game);
  drawSurvey(ctx, ox, game);
  drawArchive(ctx, ox, game, sprites, paintCoin);
  if (game?.storehouse) drawStorehouse(ctx, ox, game);
  else drawStoreUnbuilt(ctx, ox);
  if (game?.smelter) drawSmelter(ctx, ox, game);
  else drawHearth(ctx, ox);
  drawLodge(ctx, ox, developed);
  drawCart(ctx, ox, game);
  drawFire(ctx, ox);
  drawRack(ctx, ox, game);
  drawLamp(ctx, ox, game);
  drawPlot(ctx, ox, game);
  drawWorksMarks(ctx, ox, game);
  drawHoist(ctx, ox, developed, game?.bank);
}

export function drawSurfaceCollar(ctx, tileX) {
  const left = tileX - 14;
  shadow(ctx, left - 2, 252, 64, 3);
  for (let y = 248; y < 258; y += 1) {
    for (let x = left; x < left + 60; x += 1) {
      const n = hash2(x, y, 17);
      fill(ctx, x, y, 1, 1, n % 5 === 0 ? STONE_L : n % 2 ? STONE : STONE_D);
    }
  }
  outline(ctx, left, 248, 60, 10);
  for (const px of [tileX - 10, tileX + 36]) {
    fill(ctx, px, 220, 8, 38, TIMBER);
    outline(ctx, px, 220, 8, 38);
    vline(ctx, px + 1, 221, 36, TIMBER_L);
    vline(ctx, px + 6, 221, 36, TIMBER_D);
    fill(ctx, px - 1, 220, 10, 4, IRON);
    fill(ctx, px - 1, 248, 10, 3, IRON_D);
  }
  fill(ctx, left, 216, 60, 8, TIMBER_L);
  outline(ctx, left, 216, 60, 8);
  hline(ctx, left + 1, 217, 58, TIMBER);
  fill(ctx, tileX - 6, 228, 44, 5, TIMBER);
  outline(ctx, tileX - 6, 228, 44, 5);
  fill(ctx, tileX + 2, 256, 28, 20, SHAFT);
  fill(ctx, tileX + 6, 258, 20, 16, "#030305");
  vline(ctx, tileX + 16, 248, 28, IRON);
  vline(ctx, tileX + 17, 248, 28, IRON_D);
  hline(ctx, tileX + 2, 256, 28, STONE_L);
  vline(ctx, tileX + 10, 258, 16, TIMBER);
  vline(ctx, tileX + 20, 258, 16, TIMBER);
  hline(ctx, tileX + 10, 261, 11, TIMBER_L);
  hline(ctx, tileX + 10, 266, 11, TIMBER_L);
  hline(ctx, tileX + 10, 271, 11, TIMBER_L);
}

export function drawShaftLadder(ctx, x, y, row) {
  for (let yy = 2; yy < 30; yy += 1) {
    fill(ctx, x + 5, y + yy, 1, 1, TIMBER_D);
    fill(ctx, x + 6, y + yy, 1, 1, LADDER_RAIL);
    fill(ctx, x + 7, y + yy, 1, 1, TIMBER_L);
    fill(ctx, x + 24, y + yy, 1, 1, TIMBER_D);
    fill(ctx, x + 25, y + yy, 1, 1, LADDER_RAIL);
    fill(ctx, x + 26, y + yy, 1, 1, TIMBER_L);
    fill(ctx, x + 4, y + yy, 1, 1, INK);
    fill(ctx, x + 27, y + yy, 1, 1, INK);
  }
  for (const rung of [7, 15, 23]) {
    fill(ctx, x + 8, y + rung, 16, 1, IRON_D);
    fill(ctx, x + 8, y + rung + 1, 16, 1, LADDER_RUNG);
    fill(ctx, x + 9, y + rung, 1, 1, IRON_L);
    fill(ctx, x + 16, y + rung, 1, 1, IRON_L);
    fill(ctx, x + 8, y + rung + 2, 16, 1, "#140e0a");
  }
  for (const band of [3, 28]) {
    fill(ctx, x + 4, y + band, 24, 1, IRON_D);
    fill(ctx, x + 6, y + band, 1, 1, IRON_L);
    fill(ctx, x + 25, y + band, 1, 1, IRON_L);
  }
  if (row % 4 === 0) {
    for (let yy = 0; yy < 6; yy += 1) {
      fill(ctx, x + 2, y + yy, 28, 1, yy === 1 ? TIMBER_L : yy < 4 ? TIMBER : TIMBER_D);
      fill(ctx, x + 2, y + yy, 1, 1, INK);
      fill(ctx, x + 29, y + yy, 1, 1, INK);
    }
    fill(ctx, x + 8, y + 2, 1, 1, IRON);
    fill(ctx, x + 23, y + 2, 1, 1, IRON);
  }
}
