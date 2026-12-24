import { COLORS, SPRITE, spriteReady } from "./assets.js";
import { ANCIENT_PACK } from "./discoveries.js";
import { MINE_COLS, MINE_ROWS as CHAMBER_MINE_ROWS, REGION_COLS, REGION_ROWS, UNDER_COLS, UNDER_ROWS, WORKS_COLS, WORKS_ROWS } from "./region.js";
import { BENCH_SILVER, SIGNAL_GOLD, currentLamp, currentPick, hasUnknownMaterial, isMineVisible, isVisible, ownedMaps, speechText } from "./sim.js?v=gcoin-option2-20261223";
import { BLOCK_HP } from "./world.js";
import { COLS, START_COL, WING } from "./world.js";
import { drawShaftLadder, drawSurfaceCamp, drawSurfaceCollar } from "./camp-v21.js?v=branded-gcoin-camp-20261224";

const VIEW_ROWS = 17;
const CAMP_ROWS = 8;
export const SURFACE_ROWS = CAMP_ROWS + 3;
export const MINE_ROWS = 11;
export const VIEW_COLS = 15;

export function viewOrigin(game, viewRows = VIEW_ROWS) {
  const rows = game.world.length;
  const span = Math.max(1, Math.min(viewRows, rows));
  const anchor = Math.max(0, Math.min(span - 1, Math.floor((span - 1) * 0.42)));
  const maxOrigin = Math.max(0, rows - span);
  return Math.max(0, Math.min(maxOrigin, game.player.row - anchor));
}

export function viewColumn(game, viewCols = VIEW_COLS) {
  const span = Math.max(1, Math.min(viewCols, COLS));
  const anchor = Math.floor((span - 1) / 2);
  const maxOrigin = Math.max(0, COLS - span);
  return Math.max(0, Math.min(maxOrigin, game.player.col - anchor));
}

function viewRowCount(ctx) {
  const height = ctx.canvas?.height;
  if (!height || height < SPRITE) return VIEW_ROWS;
  return Math.max(8, Math.floor(height / SPRITE));
}

function grain(col, row, n) {
  let h = (col + 3) * 374761393 + (row + 5) * 668265263 + (n + 7) * 1442695041;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return h >>> 0;
}

function washBand(ctx, x, y, col, row) {
  if (row <= 0) return;
  if (row <= 32) {
    ctx.fillStyle = "rgba(214, 146, 78, 0.24)";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    speck(ctx, "#f0c090", x, y, col, row, 9, 3);
    return;
  }
  if (row <= 64) {
    ctx.fillStyle = "rgba(12, 6, 4, 0.45)";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    speck(ctx, "#2a1810", x, y, col, row, 6, 4);
    return;
  }
  if (row <= 88) {
    ctx.fillStyle = "rgba(168, 188, 208, 0.42)";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    speck(ctx, "#d5e2ee", x, y, col, row, 4, 2);
    speck(ctx, "#7f96aa", x, y, col, row, 8, 3);
    return;
  }
  if (row <= 120) {
    ctx.fillStyle = "#d9d0bc";
    ctx.fillRect(x + 1, y + 7, 30, 2);
    ctx.fillRect(x + 15, y + 1, 2, 30);
    ctx.fillStyle = "#6a5a40";
    ctx.fillRect(x + 1, y + 18, 22, 2);
    return;
  }
  if (row < 144) {
    ctx.fillStyle = "rgba(4, 3, 6, 0.52)";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    if ((col * 3 + row) % 7 === 0) {
      ctx.fillStyle = "#c4a15a";
      ctx.fillRect(x + 4, y + 12, 16, 2);
      ctx.fillRect(x + 18, y + 6, 2, 12);
    }
    return;
  }
  ctx.fillStyle = "#4a5568";
  ctx.fillRect(x, y, SPRITE, 6);
  ctx.fillRect(x, y + 26, SPRITE, 6);
  ctx.fillStyle = "#9a8f78";
  ctx.fillRect(x + 2, y + 8, SPRITE - 4, 3);
}

function speck(ctx, color, x, y, col, row, n, size) {
  const roll = grain(col, row, n);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2 + (roll % 26), y + 2 + ((roll >>> 8) % 26), size, size);
}

function paintTile(ctx, kind, x, y, col, row) {
  if (kind === "hidden") {
    ctx.fillStyle = COLORS.hidden;
    ctx.fillRect(x, y, SPRITE, SPRITE);
    speck(ctx, "#14110e", x, y, col, row, 1, 2);
    speck(ctx, "#14110e", x, y, col, row, 2, 2);
    speck(ctx, "#1c1814", x, y, col, row, 3, 1);
    return;
  }
  if (kind === "empty") {
    ctx.fillStyle = "#3d2d22";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = COLORS.empty;
    ctx.fillRect(x + 4, y + 3, 24, 26);
    ctx.fillStyle = "#2a1d14";
    ctx.fillRect(x + 1, y, 3, SPRITE);
    ctx.fillRect(x + 28, y, 3, SPRITE);
    ctx.fillStyle = "#8a6a4e";
    ctx.fillRect(x + 6, y + 28, 20, 2);
    return;
  }
  if (kind === "surface") {
    ctx.fillStyle = COLORS.surface;
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#56783c";
    ctx.fillRect(x, y + 24, SPRITE, 8);
    speck(ctx, "#d7e2a4", x, y, col, row, 1, 2);
    speck(ctx, "#3d5a28", x, y, col, row, 2, 2);
    return;
  }
  if (kind === "dirt") {
    ctx.fillStyle = COLORS.dirt;
    ctx.fillRect(x, y, SPRITE, SPRITE);
    speck(ctx, "#5c3a20", x, y, col, row, 1, 3);
    speck(ctx, "#5c3a20", x, y, col, row, 2, 2);
    speck(ctx, "#b98358", x, y, col, row, 3, 2);
    speck(ctx, "#3e2616", x, y, col, row, 4, 2);
    speck(ctx, "#c49268", x, y, col, row, 5, 1);
    return;
  }
  if (kind === "stone") {
    ctx.fillStyle = COLORS.stone;
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#6e6e74";
    ctx.fillRect(x + 2, y + 8 + (grain(col, row, 1) % 8), 28, 2);
    ctx.fillRect(x + 4, y + 18 + (grain(col, row, 2) % 6), 22, 2);
    speck(ctx, "#c5c5cb", x, y, col, row, 3, 3);
    speck(ctx, "#5a5a60", x, y, col, row, 4, 3);
    return;
  }
  if (kind === "copper") {
    ctx.fillStyle = COLORS.copper;
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#8a3e1e";
    ctx.fillRect(x + 4, y + 6, 10, 3);
    ctx.fillRect(x + 16, y + 18, 12, 3);
    speck(ctx, "#f0a06a", x, y, col, row, 2, 3);
    speck(ctx, "#6a2e14", x, y, col, row, 3, 2);
    return;
  }
  if (kind === "silver") {
    ctx.fillStyle = COLORS.silver;
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#f7fbff";
    ctx.fillRect(x + 6, y + 5, 14, 2);
    ctx.fillRect(x + 10, y + 16, 16, 2);
    speck(ctx, "#8e98a4", x, y, col, row, 2, 3);
    speck(ctx, "#ffffff", x, y, col, row, 4, 2);
    return;
  }
  if (kind === "ancient") {
    ctx.fillStyle = "#24180f";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#3a2a1c";
    ctx.fillRect(x + 2, y + 6, 28, 4);
    ctx.fillRect(x + 6, y + 16, 20, 3);
    ctx.fillStyle = "#cbbfa6";
    ctx.fillRect(x + 8, y + 8, 10, 2);
    ctx.fillStyle = "#d56bff";
    ctx.fillRect(x + 18, y + 18, 3, 3);
    return;
  }
  if (kind === "seam") {
    ctx.fillStyle = "#2a241c";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#4a3b28";
    ctx.fillRect(x + 4, y + 8, 24, 4);
    ctx.fillRect(x + 8, y + 18, 16, 3);
    ctx.fillStyle = "#e6c36a";
    ctx.fillRect(x + 6, y + 10, 6, 2);
    ctx.fillRect(x + 18, y + 20, 5, 2);
    return;
  }
  if (kind === "door") {
    paintDoor(ctx, x, y, "closed");
    return;
  }
  if (kind === "gold") {
    ctx.fillStyle = "#a8843a";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(x + 2, y + 2, 28, 28);
    ctx.fillStyle = "#fff1b8";
    ctx.fillRect(x + 7, y + 7, 6, 5);
    ctx.fillRect(x + 18, y + 16, 7, 5);
    speck(ctx, "#8a6420", x, y, col, row, 3, 2);
    return;
  }
  ctx.fillStyle = COLORS[kind] || COLORS.empty;
  ctx.fillRect(x, y, SPRITE, SPRITE);
}

function paintProp(ctx, sprites, name, x, y, w, h, fallback) {
  const image = sprites?.[name];
  if (spriteReady(image)) ctx.drawImage(image, x, y, w, h);
  else fallback();
}

const INK = "#1a120c";

function mass(ctx, x, y, w, h, mid, light, dark) {
  ctx.fillStyle = INK;
  ctx.fillRect(x, y, w, h);
  if (w < 5 || h < 5) return;
  ctx.fillStyle = mid;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = light;
  ctx.fillRect(x + 1, y + 1, Math.max(1, w - 3), 2);
  ctx.fillRect(x + 1, y + 1, 2, Math.max(1, h - 3));
  ctx.fillStyle = dark;
  ctx.fillRect(x + 1, y + h - 3, w - 2, 2);
  ctx.fillRect(x + w - 3, y + 1, 2, h - 2);
}

function drawForgePad(ctx, ox) {
  const x = ox + 250;
  const y = 168;
  mass(ctx, x - 16, y + 34, 112, 22, "#2c2824", "#4a4038", "#1a120c");
  mass(ctx, x + 6, y - 2, 114, 44, "#5c5348", "#8a8680", "#2a241c");
  mass(ctx, x + 26, y + 8, 52, 24, "#1a120e", "#3a342c", "#1a120c");
  ctx.fillStyle = "#3a2820";
  ctx.fillRect(x + 36, y + 16, 32, 8);
  mass(ctx, x + 76, y - 50, 24, 56, "#4a4038", "#8a8680", "#2a241c");
  ctx.fillStyle = "#2a241c";
  ctx.fillRect(x + 82, y - 46, 12, 8);
}

function drawSmelter(ctx, ox, game) {
  const x = ox + 246;
  const y = 128;
  const queued = game?.smelterQueue?.length || 0;
  mass(ctx, x - 10, y + 74, 100, 20, "#3a342c", "#5c5348", "#1a120c");
  if (queued) {
    ctx.fillStyle = "#6a3018";
    ctx.fillRect(x - 6, y + 92, 96, 10);
    ctx.fillStyle = "#a34820";
    ctx.fillRect(x + 4, y + 94, 72, 6);
    ctx.fillStyle = "#e25822";
    ctx.fillRect(x + 16, y + 96, 48, 3);
    ctx.fillStyle = "#f4c542";
    ctx.fillRect(x + 28, y + 97, 22, 2);
  }
  mass(ctx, x, y, 96, 72, "#4a4038", "#8a8680", "#2a241c");
  ctx.fillStyle = "#2a241c";
  ctx.fillRect(x + 6, y + 26, 84, 2);
  ctx.fillRect(x + 6, y + 50, 84, 2);
  ctx.fillStyle = "#8a8680";
  ctx.fillRect(x + 8, y + 8, 3, 3);
  ctx.fillRect(x + 84, y + 8, 3, 3);
  ctx.fillRect(x + 8, y + 58, 3, 3);
  ctx.fillRect(x + 84, y + 58, 3, 3);
  ctx.fillStyle = "#6a3030";
  ctx.fillRect(x + 14, y + 30, 2, 16);
  ctx.fillRect(x + 72, y + 32, 2, 12);
  ctx.fillStyle = queued ? "#e25822" : "#5a2820";
  ctx.fillRect(x + 16, y + 34, 2, 8);
  mass(ctx, x + 16, y + 16, 52, 38, "#1a120e", "#3a342c", "#1a120c");
  ctx.fillStyle = queued ? "#fff1b8" : "#e25822";
  ctx.fillRect(x + 24, y + 24, 36, 22);
  ctx.fillStyle = queued ? "#fff6d2" : "#f4c542";
  ctx.fillRect(x + 32, y + 30, 20, 12);
  if (queued) {
    ctx.fillStyle = "#e25822";
    ctx.fillRect(x + 26, y + 38, 8, 5);
    ctx.fillRect(x + 46, y + 26, 8, 5);
  }
  mass(ctx, x + 60, y - 94, 26, 104, "#4a4038", "#8a8680", "#2a241c");
  ctx.fillStyle = INK;
  ctx.fillRect(x + 60, y - 70, 26, 4);
  ctx.fillRect(x + 60, y - 40, 26, 4);
  mass(ctx, x + 58, y - 102, 30, 12, "#2a241c", "#5c5348", "#1a120c");
  ctx.fillStyle = "#1a120c";
  ctx.fillRect(x + 66, y - 88, 14, 6);
  if (queued) {
    ctx.fillStyle = "#8a8680";
    ctx.fillRect(x + 70, y - 114, 6, 12);
    ctx.fillRect(x + 78, y - 124, 5, 12);
    ctx.fillStyle = "#fff1b8";
    ctx.fillRect(x + 72, y - 108, 3, 4);
  }
  const recipe = x - 36;
  const lump = (ly) => {
    mass(ctx, recipe - 1, ly - 1, 14, 14, COLORS.copper, "#e39a6a", "#8a3e1e");
  };
  lump(y + 6);
  lump(y + 20);
  lump(y + 34);
  ctx.fillStyle = "#6a5034";
  ctx.fillRect(recipe + 4, y + 48, 4, 8);
  mass(ctx, recipe - 3, y + 55, 18, 14, "#f4ead4", "#fff6d2", "#a89880");
  mass(ctx, x + 4, y + 48, 58, 16, "#2a2018", "#3a342c", "#1a120c");
  const bars = game?.bank || {};
  const ingot = (n, px) => {
    ctx.fillStyle = n ? "#f4ead4" : "#2a2018";
    ctx.fillRect(px, y + 52, 14, 8);
    if (n) {
      ctx.fillStyle = "#fff6d2";
      ctx.fillRect(px + 1, y + 53, 6, 2);
    }
  };
  ingot(bars.copperBar, x + 6);
  ingot(bars.silverBar, x + 26);
  ingot(bars.goldBar, x + 46);
}

function drawStorehouse(ctx, ox, game) {
  const x = ox - 250;
  const y = 96;
  const w = 250;
  const bank = game?.bank || {};
  ctx.fillStyle = "#2a1c14";
  ctx.fillRect(x + 10, y + 138, w - 8, 8);
  mass(ctx, x, y + 122, w, 20, "#3a2416", "#5c3a22", "#1a120c");
  mass(ctx, x + 2, y + 40, w - 4, 86, "#a56b32", "#c48a52", "#6b4320");
  ctx.fillStyle = "#6b4320";
  ctx.fillRect(x + 6, y + 58, w - 12, 3);
  ctx.fillRect(x + 6, y + 76, w - 12, 3);
  ctx.fillRect(x + 6, y + 94, w - 12, 3);
  ctx.fillRect(x + 6, y + 112, w - 12, 3);
  ctx.fillStyle = "#3a2416";
  ctx.fillRect(x + 20, y + 44, 6, 78);
  ctx.fillRect(x + 78, y + 44, 6, 78);
  ctx.fillRect(x + 136, y + 44, 6, 78);
  ctx.fillRect(x + 190, y + 44, 6, 78);
  ctx.fillStyle = "#c48a52";
  ctx.fillRect(x + 20, y + 44, 2, 78);
  ctx.fillRect(x + 78, y + 44, 2, 78);
  mass(ctx, x - 2, y + 24, w + 4, 18, "#8a3e1e", "#a56b32", "#3a2416");
  mass(ctx, x - 6, y, w + 12, 28, COLORS.copper, "#e39a6a", "#8a3e1e");
  ctx.fillStyle = "#f0a06a";
  ctx.fillRect(x + w - 78, y + 6, 36, 5);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = "#3a2416";
    ctx.fillRect(x + 8 + i * 30, y + 40, 6, 8);
  }
  const bay = (bx, ore, color) => {
    mass(ctx, bx, y + 64, 42, 50, "#2a2018", "#3a2416", "#1a120c");
    ctx.fillStyle = "#1a120c";
    ctx.fillRect(bx + 4, y + 102, 34, 4);
    if (bank[ore]) {
      mass(ctx, bx + 6, y + 76, 14, 14, color, "#f4ead4", "#1a120c");
      mass(ctx, bx + 20, y + 84, 14, 14, color, "#f4ead4", "#1a120c");
    }
  };
  bay(x + 24, "copper", COLORS.copper);
  bay(x + 84, "silver", "#d5dbe3");
  bay(x + 142, "gold", "#c4a15a");
  ctx.fillStyle = COLORS.copper;
  ctx.fillRect(x + 8, y + 44, 12, 8);
  ctx.fillRect(x + 48, y + 44, 12, 8);
  const door = x + w - 40;
  mass(ctx, door - 4, y + 66, 36, 70, "#3a2416", "#5c3a22", "#1a120c");
  ctx.fillStyle = "#8a5a32";
  ctx.fillRect(door + 4, y + 96, 16, 28);
  ctx.fillStyle = "#c4a574";
  ctx.fillRect(door + 6, y + 88, 10, 8);
  ctx.fillStyle = INK;
  ctx.fillRect(door + 16, y + 108, 3, 4);
  mass(ctx, door - 22, y + 98, 16, 24, "#c4a574", "#e6d2a2", "#6b4320");
  ctx.fillStyle = "#6b4320";
  ctx.fillRect(door - 20, y + 106, 12, 3);
}

function drawHeldGear(ctx, ox, game) {
  const pick = currentPick(game);
  const head = pick === "gold" ? "#f3e2a0" : pick === "silver" ? COLORS.silver : pick === "copper" ? "#e39a6a" : COLORS.pickaxe;
  const rack = ox + 196;
  ctx.fillStyle = "#4a3020";
  ctx.fillRect(rack + 22, 128, 5, 36);
  ctx.fillStyle = head;
  ctx.fillRect(rack + 4, 122, 32, 10);
  const founder = game?.lamp === "founder";
  const copper = game?.lamp === "copper";
  const lampX = ox + 118;
  if (founder) {
    ctx.fillStyle = "rgba(170, 198, 214, 0.28)";
    ctx.fillRect(ox + 100, 176, 140, 64);
  } else if (copper) {
    ctx.fillStyle = "rgba(255, 200, 110, 0.22)";
    ctx.fillRect(ox + 110, 188, 100, 40);
  }
  ctx.fillStyle = "#3a2416";
  ctx.fillRect(lampX + 12, 168, 4, 22);
  ctx.fillStyle = founder ? "#c5d4de" : copper ? "#e39a6a" : "#8d8d93";
  ctx.fillRect(lampX, founder ? 176 : 184, founder ? 28 : 20, founder ? 26 : 18);
  ctx.fillStyle = founder ? "#f4ead4" : copper ? "#fff1b8" : "#f4c542";
  ctx.fillRect(lampX + 6, founder ? 182 : 188, founder ? 16 : 10, 8);
  if (founder) {
    ctx.fillStyle = "#d56bff";
    ctx.fillRect(lampX + 10, 178, 5, 5);
  }
  ctx.fillStyle = "#1a120e";
  ctx.fillRect(lampX + 4, 186, 2, 16);
  ctx.fillRect(lampX + 18, 186, 2, 16);
  if (game?.boundSack) {
    ctx.fillStyle = "#6b4428";
    ctx.fillRect(ox - 28, 176, 28, 32);
    ctx.fillStyle = "#c46a3a";
    ctx.fillRect(ox - 22, 168, 16, 10);
    ctx.fillStyle = "#3a2416";
    ctx.fillRect(ox - 24, 186, 20, 3);
    ctx.fillStyle = "#e8c36a";
    ctx.fillRect(ox - 18, 194, 8, 6);
  }
}

function drawWorksYard(ctx, ox, game) {
  if (!game?.founderPick && !game?.plate && game?.worksPhase !== "open") return;
  const x = ox + 210;
  const y = 196;
  ctx.fillStyle = "#2a241c";
  ctx.fillRect(x, y, 28, 36);
  if (game?.founderPick) {
    ctx.fillStyle = "#f4ead4";
    ctx.fillRect(x + 4, y + 8, 18, 5);
    ctx.fillStyle = "#d56bff";
    ctx.fillRect(x + 18, y + 6, 4, 8);
  }
  if (game?.plate || game?.worksPhase === "open") {
    ctx.fillStyle = "#cbbfa6";
    ctx.fillRect(x + 6, y + 20, 14, 10);
  }
}

function drawSurveyBoard(ctx, ox, game) {
  const x = ox + 16;
  const y = 4;
  const maps = ownedMaps(game);
  ctx.fillStyle = "#3a2416";
  ctx.fillRect(x + 8, y + 78, 6, 34);
  ctx.fillRect(x + 108, y + 78, 6, 34);
  ctx.fillStyle = "#3a2416";
  ctx.fillRect(x, y, 124, 80);
  ctx.fillStyle = "#cbbfa6";
  ctx.fillRect(x + 6, y + 6, 112, 68);
  ctx.fillStyle = "#6a5034";
  ctx.fillRect(x + 16, y + 28, 3, game?.lidCut ? 34 : 20);
  ctx.fillRect(x + 16, y + 34, 78, 2);
  ctx.fillRect(x + 16, y + 46, 78, 2);
  ctx.fillRect(x + 16, y + 58, 48, 2);
  const chip = (id) => (id === "chamber" ? "#243044" : id === "works" ? "#a33b2b" : id === "under" ? "#8a9bb0" : "#3d5a34");
  maps.forEach((map, index) => {
    ctx.fillStyle = chip(map.id);
    ctx.fillRect(x + 28 + index * 22, y + 12, 16, 12);
  });
  const tracking = game?.lamp === "founder" || game?.cutSeen || game?.readWorked || game?.readWorks || game?.readNotch;
  if (tracking) {
    const tick = (on, dx) => {
      ctx.fillStyle = on ? "#1c1611" : "#d9d0bc";
      ctx.fillRect(x + dx, y + 58, 26, 8);
    };
    tick(game?.readWorked, 12);
    tick(game?.readWorks, 46);
    tick(game?.readNotch, 80);
  }
  if (game?.cutSeen) {
    ctx.fillStyle = "#d7ecff";
    ctx.fillRect(x + 24, y + 40, 72, 6);
    ctx.fillStyle = "#1c1611";
    ctx.fillRect(x + 24, y + 42, 72, 2);
  }
  if (game?.lamp === "founder") {
    ctx.fillStyle = "#5c5348";
    ctx.fillRect(x + 10, y + 86, 24, 5);
    ctx.fillRect(x + 18, y + 74, 5, 18);
  }
  if (game?.cutSeen) {
    ctx.fillStyle = "#8a9bb0";
    ctx.fillRect(x + 48, y + 90, 4, 20);
    ctx.fillRect(x + 48, y + 90, 18, 4);
  }
}

function drawWestYard(ctx, ox) {
  ctx.fillStyle = "#3a2416";
  for (let i = 0; i < 8; i += 1) ctx.fillRect(ox - 760 + i * 64, 150, 6, 70);
  ctx.fillStyle = "#6b4320";
  ctx.fillRect(ox - 760, 162, 470, 6);
  ctx.fillRect(ox - 760, 198, 470, 4);
  for (let i = 0; i < 4; i += 1) {
    const x = ox - 720 + i * 100;
    ctx.fillStyle = "#2a2018";
    ctx.fillRect(x, 172, 64, 52);
    ctx.fillStyle = "#5c3a22";
    ctx.fillRect(x, 168, 64, 8);
    ctx.fillStyle = "#6b4320";
    ctx.fillRect(x + 6, 184, 52, 6);
    ctx.fillRect(x + 6, 200, 52, 6);
  }
  ctx.fillStyle = "#a56b32";
  ctx.fillRect(ox - 680, 214, 36, 28);
  ctx.fillRect(ox - 630, 206, 30, 36);
  ctx.fillRect(ox - 500, 210, 34, 30);
  ctx.fillRect(ox - 450, 200, 28, 40);
  ctx.fillRect(ox - 390, 214, 32, 26);
  ctx.fillStyle = "#4a3020";
  ctx.fillRect(ox - 560, 176, 70, 18);
  ctx.fillRect(ox - 548, 160, 46, 18);
  ctx.fillRect(ox - 536, 148, 22, 14);
}

function drawEastYard(ctx, ox) {
  ctx.fillStyle = "#3a2416";
  for (let i = 0; i < 6; i += 1) ctx.fillRect(ox + 440 + i * 80, 150, 6, 70);
  ctx.fillStyle = "#6b4320";
  ctx.fillRect(ox + 440, 162, 420, 6);
  ctx.fillStyle = "#5c5348";
  ctx.fillRect(ox + 470, 176, 70, 48);
  ctx.fillRect(ox + 560, 180, 64, 44);
  ctx.fillRect(ox + 700, 184, 80, 40);
  ctx.fillStyle = "#2a241c";
  ctx.fillRect(ox + 486, 188, 38, 22);
  ctx.fillRect(ox + 574, 192, 36, 18);
  ctx.fillRect(ox + 716, 196, 48, 16);
  ctx.fillStyle = "#8d8d93";
  ctx.fillRect(ox + 650, 150, 10, 78);
  ctx.fillRect(ox + 628, 168, 54, 8);
  ctx.fillStyle = "#4a4038";
  ctx.fillRect(ox + 800, 190, 60, 28);
  ctx.fillRect(ox + 812, 174, 36, 18);
}

function drawCamp(ctx, sprites, colOrigin, viewWidth, game) {
  drawSurfaceCamp(ctx, sprites, colOrigin, viewWidth, game, paintGcoin);
}

function drawArchive(ctx, ox, game, sprites) {
  const x = ox + 352;
  const y = 14;
  const built = game?.archive === true;
  const found = hasUnknownMaterial(game);
  ctx.fillStyle = "#2a241c";
  ctx.fillRect(x, y + 62, 60, 8);
  ctx.fillStyle = "#7d7468";
  ctx.fillRect(x + 2, y + 24, 12, 38);
  ctx.fillRect(x + 46, y + 26, 12, 36);
  if (built) {
    ctx.fillStyle = "#7d7468";
    ctx.fillRect(x + 2, y + 18, 56, 44);
    ctx.fillStyle = "#6b4320";
    ctx.fillRect(x, y + 12, 60, 6);
    ctx.fillStyle = "#2c333c";
    ctx.fillRect(x + 22, y + 28, 16, 34);
    if (game?.doorPhase && game.doorPhase !== "closed") {
      ctx.fillStyle = "#100e12";
      ctx.fillRect(x + 26, y + 36, 8, 8);
      return;
    }
    paintGcoin(ctx, sprites, x + 22, y + 30, 16);
    return;
  }
  ctx.fillStyle = "#7d7468";
  ctx.fillRect(x + 4, y + 16, 16, 8);
  ctx.fillRect(x + 40, y + 18, 14, 6);
  ctx.fillStyle = "#2c333c";
  ctx.fillRect(x + 18, y + 30, 22, 32);
  ctx.fillStyle = "#e7d7b8";
  ctx.fillRect(x + 14, y + 42, 30, 3);
  if (found) {
    ctx.fillStyle = "#c8bba6";
    ctx.fillRect(x + 8, y + 64, 20, 4);
  }
}

function drawHeadframe(ctx, ox) {
  mass(ctx, ox + 140, 206, 96, 10, "#4a4036", "#8a8680", "#1a120c");
  ctx.fillStyle = INK;
  ctx.fillRect(ox + 162, 196, 44, 18);
  ctx.fillStyle = "#07080c";
  ctx.fillRect(ox + 166, 198, 36, 14);
  ctx.fillStyle = "#3a2416";
  ctx.fillRect(ox + 170, 202, 28, 3);
  ctx.fillRect(ox + 170, 208, 28, 2);
  mass(ctx, ox + 144, 156, 12, 56, "#3a2416", "#6b4320", "#2a1810");
  mass(ctx, ox + 212, 156, 12, 56, "#3a2416", "#6b4320", "#2a1810");
  mass(ctx, ox + 144, 146, 80, 12, "#5c3a22", "#8a6244", "#2a1810");
  for (let i = 0; i < 8; i += 1) {
    const y0 = 148 - i * 16;
    mass(ctx, ox + 146 + i * 4, y0, 10, 18, "#3a2416", "#6b4320", "#2a1810");
    mass(ctx, ox + 212 - i * 4, y0, 10, 18, "#3a2416", "#6b4320", "#2a1810");
  }
}

function drawNightSky(ctx, ox, viewWidth) {
  ctx.fillStyle = "#1b2433";
  ctx.fillRect(0, 0, viewWidth, 142);
  ctx.fillStyle = "#141c28";
  ctx.fillRect(0, 0, viewWidth, 28);
  ctx.fillStyle = "#243044";
  ctx.fillRect(12, 18, 64, 14);
  ctx.fillRect(210, 8, 40, 10);
  ctx.fillRect(360, 26, 78, 12);
  ctx.fillStyle = "#1a2836";
  ctx.fillRect(96, 46, 110, 8);
  ctx.fillRect(280, 58, 70, 8);
  ctx.fillStyle = "#4e3b46";
  ctx.fillRect(0, 116, viewWidth, 14);
  ctx.fillStyle = "#6a4038";
  ctx.fillRect(0, 126, viewWidth, 8);
  ctx.fillStyle = "#d4894a";
  ctx.fillRect(0, 132, viewWidth, 10);
  ctx.fillStyle = "#e0a060";
  ctx.fillRect(0, 132, viewWidth, 2);
  const stars = [
    [ox - 620, 14, 2, "#f4ead4"],
    [ox - 480, 36, 1, "#8a9bb0"],
    [ox - 340, 12, 2, "#f4ead4"],
    [ox - 180, 28, 1, "#c8b8a0"],
    [ox - 40, 16, 2, "#f4ead4"],
    [ox + 24, 40, 1, "#f4ead4"],
    [ox + 150, 14, 2, "#f4ead4"],
    [ox + 214, 12, 1, "#f4ead4"],
    [ox + 250, 20, 2, "#c8b8a0"],
    [ox + 320, 10, 1, "#f4ead4"],
    [ox + 400, 30, 2, "#8a9bb0"],
    [ox + 490, 14, 1, "#f4ead4"],
    [ox + 600, 22, 2, "#f4ead4"],
    [ox + 760, 12, 1, "#f4ead4"],
    [ox + 900, 34, 2, "#f4ead4"],
  ];
  for (const [sx, sy, size, color] of stars) {
    ctx.fillStyle = color;
    ctx.fillRect(sx, sy, size, size);
  }
  ctx.fillStyle = "#f4e2a8";
  ctx.fillRect(ox + 168, 8, 16, 16);
  ctx.fillStyle = "#fff6d2";
  ctx.fillRect(ox + 170, 10, 7, 7);
  ctx.fillStyle = "#e0c888";
  ctx.fillRect(ox + 176, 16, 4, 4);
}

function drawTent(ctx, tentX) {
  ctx.fillStyle = "#2a1c14";
  ctx.fillRect(tentX + 8, 206, 84, 6);
  ctx.fillStyle = INK;
  ctx.fillRect(tentX + 46, 68, 4, 22);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(tentX + 50, 70, 14, 8);
  ctx.fillStyle = "#fff6d2";
  ctx.fillRect(tentX + 50, 70, 5, 3);
  const roofs = [
    [tentX + 38, 84, 22, 8],
    [tentX + 26, 92, 46, 8],
    [tentX + 16, 100, 66, 8],
    [tentX + 6, 108, 86, 10],
  ];
  for (const [rx, ry, rw, rh] of roofs) mass(ctx, rx, ry, rw, rh, "#8d2e28", "#c45a48", "#5c1c18");
  mass(ctx, tentX + 8, 116, 80, 90, "#e6d2a2", "#f4ead4", "#c4b48a");
  ctx.fillStyle = "#c4b48a";
  ctx.fillRect(tentX + 46, 120, 2, 80);
  mass(ctx, tentX + 32, 148, 30, 58, "#3a2416", "#6b4320", "#1a120c");
  ctx.fillStyle = INK;
  ctx.fillRect(tentX + 44, 172, 4, 5);
  ctx.fillStyle = INK;
  ctx.fillRect(tentX + 4, 198, 4, 10);
  ctx.fillRect(tentX + 88, 198, 4, 10);
}

function drawFire(ctx, ox) {
  const x = ox + 50;
  ctx.fillStyle = "#6a3018";
  ctx.fillRect(x - 4, 234, 52, 8);
  ctx.fillStyle = "#a34820";
  ctx.fillRect(x + 8, 236, 28, 4);
  const stone = (dx, dy) => mass(ctx, x + dx, 220 + dy, 12, 10, "#8d8d93", "#c8c8cc", "#5a5a60");
  stone(0, 8);
  stone(10, 14);
  stone(28, 12);
  stone(38, 6);
  mass(ctx, x + 8, 222, 28, 8, "#6b3a22", "#8a5030", "#3a2416");
  ctx.fillStyle = "#e25822";
  ctx.fillRect(x + 14, 220, 6, 4);
  ctx.fillRect(x + 24, 222, 5, 3);
  mass(ctx, x + 14, 186, 16, 36, "#e25822", "#f4c542", "#8a3018");
  ctx.fillStyle = "#f4c542";
  ctx.fillRect(x + 18, 198, 8, 14);
  ctx.fillStyle = "#fff1b8";
  ctx.fillRect(x + 20, 206, 4, 8);
}

function drawCart(ctx, cartX, game) {
  ctx.fillStyle = "#2a1c14";
  ctx.fillRect(cartX + 8, 226, 76, 6);
  mass(ctx, cartX + 6, 182, 80, 42, "#6e4b32", "#8a6244", "#4a3224");
  ctx.fillStyle = "#4a3224";
  ctx.fillRect(cartX + 28, 188, 2, 26);
  ctx.fillRect(cartX + 52, 188, 2, 26);
  mass(ctx, cartX, 196, 14, 6, "#5c3a22", "#8a6244", "#3a2416");
  const wheel = (wx) => {
    mass(ctx, wx, 212, 18, 18, "#3a2416", "#5c3a22", "#1a120c");
    ctx.fillStyle = "#8d8d93";
    ctx.fillRect(wx + 6, 218, 6, 6);
    ctx.fillStyle = "#c8c8cc";
    ctx.fillRect(wx + 7, 219, 2, 2);
  };
  wheel(cartX + 12);
  wheel(cartX + 58);
  const load = game?.bank || {};
  const mound = (ore, px) => {
    const n = Math.min(16, load[ore] || 0);
    const color = ore === "silver" ? "#d5dbe3" : ore === "gold" ? "#c4a15a" : COLORS.copper;
    ctx.fillStyle = n ? color : "#2a2018";
    ctx.fillRect(px, n ? 198 - n : 190, 14, n || 8);
    if (n) {
      ctx.fillStyle = "#f4ead4";
      ctx.fillRect(px + 2, (198 - n) + 2, 4, 3);
    }
  };
  mound("copper", cartX + 16);
  mound("silver", cartX + 34);
  mound("gold", cartX + 52);
}

function drawSignal(ctx, ox, game) {
  const x = ox + 186;
  const y = 8;
  const built = game?.signalPost === true;
  const postH = built ? 86 : 70;
  mass(ctx, x + 8, y + 4, 18, postH + 8, "#3a2416", "#6b4320", "#2a1810");
  mass(ctx, x + 4, y, 26, 8, "#2a241c", "#5c5348", "#1a120c");
  mass(ctx, x - 6, y + 22, 46, 14, "#5c3a22", "#8a6244", "#2a1810");
  ctx.fillStyle = "#07161c";
  ctx.fillRect(x + 14, y + 6, 6, postH);
  ctx.fillStyle = built ? "#8d8d93" : "#5a5a60";
  ctx.fillRect(x + 15, y + 8, 4, built ? 82 : 66);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 2, y + 18, 30, 3);
  ctx.fillRect(x + 6, y + 30, 22, 3);
  if (built) {
    mass(ctx, x, y + 8, 16, 16, "#2a241c", "#5c5348", "#1a120c");
    ctx.fillStyle = "#d5dbe3";
    ctx.fillRect(x + 20, y + 10, 14, 8);
    ctx.fillStyle = "#07161c";
    ctx.fillRect(x + 24, y + 12, 6, 4);
    ctx.fillStyle = COLORS.relic;
    ctx.fillRect(x + 4, y + 14, 5, 5);
    ctx.fillStyle = "#f4ead4";
    ctx.fillRect(x + 10, y + 14, 4, 4);
    ctx.fillStyle = "#2a241c";
    ctx.fillRect(x + 6, y + 70, 22, 16);
    ctx.fillStyle = COLORS.relic;
    ctx.fillRect(x + 10, y + 74, 8, 4);
    ctx.fillStyle = "#8d8d93";
    ctx.fillRect(x + 3, y + 19, 28, 1);
    return;
  }
  ctx.fillStyle = "#3a342c";
  ctx.fillRect(x + 12, y + 2, 6, 3);
  const banked = game?.bank?.gold || 0;
  const filled = Math.round(22 * Math.max(0, Math.min(1, banked / SIGNAL_GOLD)));
  ctx.fillStyle = "#2a1d14";
  ctx.fillRect(x + 6, y + 68, 22, 6);
  if (filled > 0) {
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(x + 6, y + 68, filled, 6);
  }
}

function drawPlot(ctx, ox, game) {
  const x = ox + 356;
  const y = 92;
  ctx.fillStyle = "#3a2416";
  ctx.fillRect(x, y + 58, 52, 8);
  if (currentPick(game) === "silver" || currentPick(game) === "gold") {
    ctx.fillStyle = "#5c3a22";
    ctx.fillRect(x + 6, y + 34, 4, 26);
    ctx.fillRect(x + 42, y + 34, 4, 26);
    ctx.fillStyle = "#a56b32";
    ctx.fillRect(x + 2, y + 28, 48, 8);
    ctx.fillStyle = "#6b4320";
    ctx.fillRect(x + 12, y + 22, 24, 3);
    ctx.fillStyle = COLORS.silver;
    ctx.fillRect(x + 28, y + 14, 14, 5);
    ctx.fillStyle = "#8d8d93";
    ctx.fillRect(x + 36, y + 10, 4, 14);
    return;
  }
  ctx.fillStyle = "#c4a574";
  ctx.fillRect(x + 2, y + 16, 3, 46);
  ctx.fillRect(x + 47, y + 16, 3, 46);
  ctx.fillStyle = "#e6d2a2";
  ctx.fillRect(x + 5, y + 22, 42, 2);
  ctx.fillRect(x + 5, y + 40, 42, 2);
  const banked = game?.bank?.silver || 0;
  const filled = Math.round(44 * Math.max(0, Math.min(1, banked / BENCH_SILVER)));
  ctx.fillStyle = "#2a1d14";
  ctx.fillRect(x + 4, y + 50, 44, 8);
  if (filled > 0) {
    ctx.fillStyle = COLORS.silver;
    ctx.fillRect(x + 4, y + 50, filled, 8);
  }
}

const PICK_HEAD = {
  starter: COLORS.pickaxe,
  copper: "#e39a6a",
  silver: COLORS.silver,
  gold: "#f3e2a0",
  founder: "#f4ead4",
};

function drawPickaxe(ctx, sprites, px, py, facing, pick) {
  const image = sprites?.pickaxe;
  const flip = facing === "left";
  const head = PICK_HEAD[pick] || PICK_HEAD.starter;
  if (spriteReady(image)) {
    ctx.drawImage(image, flip ? px - 8 : px + 20, py + 8, 20, 20);
    return;
  }
  const paint = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(flip ? px + (32 - x - w) : px + x, py + y, w, h);
  };
  paint(21, 16, 15, 7, "#07161c");
  paint(30, 14, 6, 11, "#07161c");
  paint(24, 19, 6, 12, "#07161c");
  paint(22, 17, 13, 5, head);
  paint(31, 15, 4, 9, COLORS.stone);
  paint(25, 20, 4, 10, "#6b4320");
  if (pick === "founder") paint(24, 18, 4, 3, "#d56bff");
}

function drawPlayer(ctx, px, py, facing) {
  ctx.fillStyle = "#07161c";
  ctx.fillRect(px + 5, py + 2, 22, 28);
  ctx.fillStyle = COLORS.miner;
  ctx.fillRect(px + 7, py + 4, 18, 24);
  ctx.fillStyle = "#f4ead4";
  ctx.fillRect(px + 10, py + 7, 12, 7);
  ctx.fillStyle = "#102830";
  ctx.fillRect(px + 12, py + 9, 3, 3);
  ctx.fillRect(px + 17, py + 9, 3, 3);
  ctx.fillStyle = "#5c3a22";
  ctx.fillRect(px + 12, py + 16, 8, 3);
  ctx.fillStyle = "#6b4320";
  ctx.fillRect(px + 6, py + 18, 4, 5);
  ctx.fillRect(px + 22, py + 18, 4, 5);
  ctx.fillStyle = "#3a2416";
  ctx.fillRect(px + 8, py + 26, 6, 4);
  ctx.fillRect(px + 18, py + 26, 6, 4);
  const mark = {
    left: [px + 1, py + 12, 7, 8],
    right: [px + 24, py + 12, 7, 8],
    up: [px + 12, py + 0, 8, 7],
    down: [px + 12, py + 25, 8, 7],
  }[facing] || [px + 12, py + 25, 8, 7];
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(mark[0], mark[1], mark[2], mark[3]);
}

function paintGcoin(ctx, sprites, x, y, size) {
  const small = size <= 16 && spriteReady(sprites?.gcoin_branded_16) ? sprites.gcoin_branded_16 : null;
  const branded = spriteReady(sprites?.gcoin_branded) ? sprites.gcoin_branded : null;
  const fallback = spriteReady(sprites?.gcoin) ? sprites.gcoin : null;
  const image = small || branded || fallback;
  if (image) {
    ctx.drawImage(image, x, y, size, size);
    return;
  }
  const mid = (size - 1) / 2;
  const outer = size * 0.46;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const dx = px - mid;
      const dy = py - mid;
      const r = Math.hypot(dx, dy);
      if (r > outer) continue;
      const lit = dx + dy < -size * 0.08;
      const shade = dx + dy > size * 0.12;
      if (r > outer - size * 0.08) ctx.fillStyle = "#2a1a08";
      else if (r > size * 0.36) ctx.fillStyle = lit ? "#f4d678" : shade ? "#7a4e12" : "#c48a24";
      else if (r > size * 0.30) ctx.fillStyle = shade ? "#5c3a0c" : "#8a5c16";
      else ctx.fillStyle = lit ? "#0a2a5c" : shade ? "#04102a" : "#061c44";
      ctx.fillRect(x + px, y + py, 1, 1);
    }
  }
  stampOfficialG(ctx, x, y, size);
  const mark = Math.max(1, Math.round(size / 8));
  ctx.fillStyle = "#fff4c4";
  ctx.fillRect(x + Math.round(size * 0.28), y + Math.round(size * 0.26), mark, mark);
}

const OFFICIAL_G = [
  '000000000000000000001100000000000000000000',
  '000000000000000000111111000000000000000000',
  '000000000000000011111111110000000000000000',
  '000000000000000111111111111000000000000000',
  '000000000000011111111111111110000000000000',
  '000000000001111111110011111111100000000000',
  '000000000111111111000000111111111000000000',
  '000000001111111100000000001111111100000000',
  '000000111111111000000000000111111111000000',
  '000011111111100000000000000001111111110000',
  '001111111110000000001100000000011111111100',
  '011111111000000000111111000000000111111110',
  '111111110000000001111111110000000011111111',
  '111111000000000111111111111000000000111111',
  '111100000000011111111111111110000000001111',
  '111100000001111111111111111111100000001111',
  '111100000011111111100001111111111000001111',
  '111100000111111110000000011111111100001111',
  '111100000111111100000000000000000000000000',
  '111100000111110000000000000000000000000000',
  '111100000111100000000000000000000000000000',
  '111100000111100000111111111111111111111111',
  '111100000111100001111111111111111111111111',
  '111100000111100001111111111111111111111111',
  '111100000111100001111111111111111111111111',
  '111100000111100000111111111111111111111111',
  '111100000111100000000000000000000000001111',
  '111100000111100000000000000000000000001111',
  '111100000111111000000000000111111000001111',
  '111100000111111100000000001111111000001111',
  '111100000111111111000000111111111000001111',
  '111100000001111111110011111111100000001111',
  '111100000000111111111111111111000000001111',
  '111111000000001111111111111100000000111111',
  '111111110000000011111111110000000001111111',
  '011111111000000000111111000000000111111110',
  '001111111110000000011110000000011111111100',
  '000011111111100000000000000001111111110000',
  '000000111111110000000000000011111111000000',
  '000000001111111100000000001111111100000000',
  '000000000111111111000000111111111000000000',
  '000000000001111111110011111111100000000000',
  '000000000000011111111111111110000000000000',
  '000000000000000111111111111000000000000000',
  '000000000000000011111111110000000000000000',
  '000000000000000000111111000000000000000000',
  '000000000000000000001100000000000000000000'
];

function stampOfficialG(ctx, x, y, size) {
  const mh = OFFICIAL_G.length;
  const mw = OFFICIAL_G[0].length;
  const destH = Math.max(8, Math.round(size * 0.52));
  const destW = Math.max(7, Math.round(destH * mw / mh));
  const x0 = Math.round((size - destW) / 2);
  const y0 = Math.round((size - destH) / 2);
  const ink = (px, py) => {
    if (px < 0 || py < 0 || px >= destW || py >= destH) return false;
    const sx = Math.min(mw - 1, Math.floor(px * mw / destW));
    const sy = Math.min(mh - 1, Math.floor(py * mh / destH));
    return OFFICIAL_G[sy][sx] === "1";
  };
  for (let py = 0; py < destH; py += 1) {
    for (let px = 0; px < destW; px += 1) {
      if (!ink(px, py)) continue;
      const lip = !ink(px - 1, py) || !ink(px, py - 1);
      ctx.fillStyle = lip ? "#0168c1" : "#0138a3";
      ctx.fillRect(x + x0 + px, y + y0 + py, 1, 1);
    }
  }
}

function paintDoor(ctx, x, y, phase, sprites) {
  ctx.fillStyle = "#1c2430";
  ctx.fillRect(x, y, SPRITE, SPRITE);
  ctx.fillStyle = "#3a4454";
  ctx.fillRect(x + 2, y + 2, 28, 28);
  if (phase === "opening" || phase === "open") {
    const gap = phase === "open" ? 16 : 8;
    const side = (28 - gap) / 2;
    ctx.fillStyle = phase === "open" ? "#121826" : "#d7ecff";
    ctx.fillRect(x + 2 + side, y + 6, gap, 22);
    ctx.fillStyle = "#3a4454";
    ctx.fillRect(x + 2, y + 2, side, 28);
    ctx.fillRect(x + 30 - side, y + 2, side, 28);
    ctx.fillStyle = "#9a8f78";
    ctx.fillRect(x + 4, y + 2, 24, 4);
    ctx.fillStyle = COLORS.relic;
    ctx.fillRect(x + 6, y + 8, 4, 2);
    ctx.fillRect(x + 22, y + 8, 4, 2);
    if (phase === "opening") {
      ctx.fillStyle = "#f4ead4";
      ctx.fillRect(x + 14, y + 4, 4, 2);
    }
    return;
  }
  ctx.fillStyle = "#1c2430";
  ctx.fillRect(x + 2, y + 10, 28, 2);
  ctx.fillRect(x + 2, y + 20, 28, 2);
  ctx.fillRect(x + 15, y + 2, 2, 28);
  ctx.fillStyle = "#9a8f78";
  ctx.fillRect(x + 4, y + 4, 24, 4);
  ctx.fillStyle = "#cbbfa6";
  ctx.fillRect(x + 8, y + 14, 16, 14);
  ctx.fillStyle = "#3a4454";
  ctx.fillRect(x + 8, y + 14, 3, 3);
  ctx.fillRect(x + 21, y + 14, 3, 3);
  ctx.fillRect(x + 8, y + 25, 3, 3);
  ctx.fillRect(x + 21, y + 25, 3, 3);
  if (phase === "fit") {
    paintGcoin(ctx, sprites, x + 8, y + 14, 16);
    return;
  }
  ctx.fillStyle = "#100e12";
  ctx.fillRect(x + 12, y + 18, 8, 8);
  ctx.fillStyle = "#3a4454";
  ctx.fillRect(x + 12, y + 18, 2, 2);
  ctx.fillRect(x + 18, y + 18, 2, 2);
  ctx.fillRect(x + 12, y + 24, 2, 2);
  ctx.fillRect(x + 18, y + 24, 2, 2);
  ctx.fillStyle = COLORS.relic;
  ctx.fillRect(x + 6, y + 12, 4, 2);
  ctx.fillRect(x + 22, y + 12, 4, 2);
  ctx.fillRect(x + 14, y + 28, 4, 2);
}

function minerHeadroom(sprites) {
  return spriteReady(sprites?.miner_holding_clean_48) || spriteReady(sprites?.miner_holding_48) || spriteReady(sprites?.miner_empty_48) ? SPRITE / 2 : 0;
}

function drawMiner(ctx, sprites, px, py, facing, pick) {
  const tier = pick === "founder" || pick === "gold" || pick === "silver" || pick === "copper" ? pick : "starter";
  const hold = sprites?.miner_holding_clean_48 || sprites?.miner_holding_48 || sprites?.[`miner_hold_${tier}`];
  const body = sprites?.miner_empty_48;
  const pickArt = sprites?.[`pickaxe_${tier}`];
  if (spriteReady(hold) || (spriteReady(body) && spriteReady(pickArt))) {
    const image = spriteReady(hold) ? hold : body;
    const w = image.naturalWidth || image.width;
    const h = image.naturalHeight || image.height;
    let mx = Math.round(px + (SPRITE - Math.min(w, 40)) / 2);
    let my = Math.round(py + SPRITE - h);
    const canvasW = ctx.canvas?.width || 0;
    const canvasH = ctx.canvas?.height || 0;
    if (canvasW && w <= canvasW) mx = Math.max(0, Math.min(mx, canvasW - w));
    if (canvasH && h <= canvasH) my = Math.max(0, Math.min(my, canvasH - h));
    const flip = facing === "left";
    const paintPick = (ox, oy) => {
      if (!spriteReady(pickArt)) return;
      const pw = Math.max(14, Math.round((pickArt.naturalWidth || pickArt.width) * 0.55));
      const ph = Math.max(16, Math.round((pickArt.naturalHeight || pickArt.height) * 0.55));
      // The raw pickaxe sprite faces the opposite way from the holding pose.
      // Flip only the overlay so the handle meets the hand and the head sits by the shoulder.
      if (typeof ctx.save === "function" && typeof ctx.translate === "function" && typeof ctx.scale === "function" && typeof ctx.restore === "function") {
        ctx.save();
        ctx.translate(ox + pw, oy);
        ctx.scale(-1, 1);
        ctx.drawImage(pickArt, 0, 0, pw, ph);
        ctx.restore();
        return;
      }
      ctx.drawImage(pickArt, ox, oy, pw, ph);
    };
    if (flip && typeof ctx.save === "function") {
      ctx.save();
      ctx.translate(mx + w, my);
      ctx.scale(-1, 1);
      ctx.drawImage(image, 0, 0, w, h);
      paintPick(24, 16);
      ctx.restore();
    } else {
      ctx.drawImage(image, mx, my, w, h);
      paintPick(mx + 24, my + 16);
    }
    return;
  }
  const miner = sprites?.miner;
  if (spriteReady(miner)) ctx.drawImage(miner, px, py, SPRITE, SPRITE);
  else {
    drawPlayer(ctx, px, py, facing);
    drawPickaxe(ctx, sprites, px, py, facing, pick);
  }
}

function paintWear(ctx, x, y, cell) {
  const full = BLOCK_HP[cell?.kind];
  if (!full || full < 2 || cell.hp >= full) return;
  const cracks = Math.max(1, Math.round(((full - cell.hp) / full) * 3));
  ctx.fillStyle = "rgba(20,17,14,0.55)";
  for (let i = 0; i < cracks; i += 1) ctx.fillRect(x + 4, y + 8 + i * 8, 24 - i * 4, 3);
}

function regionOrigin(index, span, limit, centered) {
  const size = Math.max(1, Math.min(span, limit));
  const anchor = centered ? Math.floor((size - 1) / 2) : Math.max(0, Math.min(size - 1, Math.floor((size - 1) * 0.42)));
  return Math.max(0, Math.min(Math.max(0, limit - size), index - anchor));
}

function paintRegionCell(ctx, region, col, row, x, y, game) {
  const kind = region[row][col].kind;
  const above = region[row - 1]?.[col]?.kind;
  if (kind === "wall") {
    ctx.fillStyle = "#121826";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#1c2430";
    ctx.fillRect(x + 4, y + 6, 24, 6);
    ctx.fillRect(x + 2, y + 18, 28, 4);
    return;
  }
  if (kind === "arrival") {
    ctx.fillStyle = "#243044";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#3a4a62";
    ctx.fillRect(x + 4, y + 26, 24, 3);
    return;
  }
  if (kind === "cavern" || kind === "symbol" || kind === "signal") {
    ctx.fillStyle = "#1a2740";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#243656";
    ctx.fillRect(x + 6, y + 8, 20, 16);
    if (kind === "symbol") {
      ctx.fillStyle = "#f3e6c8";
      ctx.fillRect(x + 8, y + 8, 16, 16);
      ctx.fillStyle = "#1a2740";
      ctx.fillRect(x + 8, y + 8, 3, 3);
      ctx.fillRect(x + 21, y + 8, 3, 3);
      ctx.fillRect(x + 8, y + 21, 3, 3);
      ctx.fillRect(x + 21, y + 21, 3, 3);
      ctx.fillStyle = "#100e12";
      ctx.fillRect(x + 13, y + 13, 6, 6);
      ctx.fillStyle = COLORS.relic;
      ctx.fillRect(x + 13, y + 10, 6, 2);
    }
    if (kind === "signal") {
      ctx.fillStyle = COLORS.relic;
      ctx.fillRect(x + 14, y + 6, 4, 16);
      ctx.fillRect(x + 8, y + 10, 16, 3);
      ctx.fillStyle = "#f4ead4";
      ctx.fillRect(x + 15, y + 8, 2, 4);
    }
    return;
  }
  if (kind === "street") {
    ctx.fillStyle = "#3a342c";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#5c5348";
    ctx.fillRect(x, y + 15, SPRITE, 2);
    ctx.fillStyle = "#2a241c";
    ctx.fillRect(x + ((col * 5) % 18), y + 22, 8, 3);
    if (row === 13 && col === 27) {
      ctx.fillStyle = "#6e4b32";
      ctx.fillRect(x + 4, y + 18, 22, 8);
      ctx.fillStyle = "#1a1612";
      ctx.fillRect(x + 6, y + 24, 6, 5);
      ctx.fillRect(x + 18, y + 24, 6, 5);
    }
    return;
  }
  if (kind === "rubble") {
    ctx.fillStyle = "#1a2740";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#5c5348";
    ctx.fillRect(x + 4, y + 10, 24, 16);
    ctx.fillStyle = "#cbbfa6";
    ctx.fillRect(x + 8, y + 16, 14, 3);
    if ((region[row]?.[col]?.hp || 2) < 2) {
      ctx.fillStyle = "rgba(20,17,14,0.55)";
      ctx.fillRect(x + 6, y + 14, 18, 3);
    }
    return;
  }
  if (kind === "crystal") {
    ctx.fillStyle = "#163040";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#7ee0ff";
    ctx.fillRect(x + 12, y + 4, 8, 22);
    ctx.fillRect(x + 6, y + 12, 20, 6);
    ctx.fillStyle = COLORS.relic;
    ctx.fillRect(x + 14, y + 8, 4, 8);
    return;
  }
  if (kind === "ruin") {
    ctx.fillStyle = "#1a2740";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#7d7468";
    ctx.fillRect(x + 10, y + 4, 12, 24);
    ctx.fillStyle = "#cbbfa6";
    ctx.fillRect(x + 8, y + 4, 16, 4);
    ctx.fillStyle = "#1a2740";
    ctx.fillRect(x + 18, y + 8, 6, 6);
    return;
  }
  if (kind === "store" || kind === "forge" || kind === "hall" || kind === "structure") {
    ctx.fillStyle = "#2a3140";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = kind === "forge" ? "#3a4454" : "#4a5568";
    ctx.fillRect(x + 2, y + 8, 28, 22);
    if (above !== kind) {
      ctx.fillStyle = kind === "hall" ? "#7d7468" : "#8a7a62";
      ctx.fillRect(x, y + 4, SPRITE, 6);
    }
    ctx.fillStyle = "#100e12";
    ctx.fillRect(x + 12, y + 16, 8, 14);
    if (kind === "forge") {
      ctx.fillStyle = "#2a241c";
      ctx.fillRect(x + 6, y + 18, 8, 8);
      ctx.fillStyle = "#f3e6c8";
      ctx.fillRect(x + 20, y + 12, 6, 8);
      ctx.fillStyle = "#7d7468";
      ctx.fillRect(x + 21, y + 14, 4, 1);
    }
    if (kind === "hall") {
      ctx.fillStyle = "#7d7468";
      ctx.fillRect(x + 4, y + 12, 6, 14);
      ctx.fillRect(x + 22, y + 12, 6, 14);
    }
    if (kind === "store") {
      ctx.fillStyle = "#6b4320";
      ctx.fillRect(x + 4, y + 20, 6, 6);
      ctx.fillRect(x + 22, y + 20, 6, 6);
    }
    if (kind === "structure") {
      ctx.fillStyle = "#1a2740";
      ctx.fillRect(x + 18, y + 8, 12, 10);
      ctx.fillStyle = "#5c5348";
      ctx.fillRect(x + 20, y + 6, 8, 3);
    }
    return;
  }
  if (kind === "gate") {
    const phase = game?.worksPhase || "shut";
    ctx.fillStyle = "#121826";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = phase === "open" ? "#140e0a" : "#100e12";
    ctx.fillRect(x + 4, y + 8, 24, 22);
    ctx.fillStyle = "#9a8f78";
    ctx.fillRect(x + 2, y + 4, 28, 5);
    if (phase === "seating" || phase === "answering" || phase === "open") {
      ctx.fillStyle = "#d7d2c8";
      ctx.fillRect(x + 8, y + 5, 16, 3);
    }
    if (phase === "answering") {
      ctx.fillStyle = "#f3e2a0";
      ctx.fillRect(x + 8, y + 16, 6, 8);
      ctx.fillRect(x + 18, y + 16, 6, 8);
    } else if (phase !== "open") {
      ctx.fillStyle = "#5c5348";
      ctx.fillRect(x + 4, y + 14, 24, 4);
      ctx.fillRect(x + 6, y + 18, 10, 8);
    }
    ctx.fillStyle = "#7ee0ff";
    ctx.fillRect(x + 18, y + 18, phase === "open" ? 4 : 6, phase === "open" ? 12 : 8);
    return;
  }
  if (kind === "exit") {
    ctx.fillStyle = "#121826";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#100e12";
    ctx.fillRect(x + 8, y + 4, 16, 24);
    ctx.fillStyle = "#9a8f78";
    ctx.fillRect(x + 6, y + 2, 20, 4);
    return;
  }
  ctx.fillStyle = "#121826";
  ctx.fillRect(x, y, SPRITE, SPRITE);
}

function drawRegion(ctx, game, sprites) {
  const width = VIEW_COLS * SPRITE;
  const height = viewRowCount(ctx) * SPRITE;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#121826";
  ctx.fillRect(0, 0, width, height);
  const region = game.region;
  const spot = game.chamber;
  if (!region || !spot) {
    drawSpeech(ctx, 48, height - 120, speechText(game), width);
    return;
  }
  const headroom = minerHeadroom(sprites);
  const viewRows = Math.max(1, Math.floor(height / SPRITE) - (headroom ? 1 : 0));
  const rowOrigin = regionOrigin(spot.row, viewRows, REGION_ROWS, false);
  const colOrigin = regionOrigin(spot.col, VIEW_COLS, REGION_COLS, true);
  for (let index = 0; index < viewRows; index += 1) {
    const row = rowOrigin + index;
    if (row >= REGION_ROWS) break;
    for (let col = colOrigin; col < colOrigin + VIEW_COLS && col < REGION_COLS; col += 1) {
      paintRegionCell(ctx, region, col, row, (col - colOrigin) * SPRITE, headroom + index * SPRITE, game);
    }
  }
  const camp = game.camp;
  if (camp?.region === "chamber") {
    const cx = (camp.col - colOrigin) * SPRITE;
    const cy = headroom + (camp.row - rowOrigin) * SPRITE;
    if (camp.col >= colOrigin && camp.col < colOrigin + VIEW_COLS && camp.row >= rowOrigin && camp.row < rowOrigin + viewRows) {
      ctx.strokeStyle = COLORS.camp;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 2, cy + 2, SPRITE - 4, SPRITE - 4);
    }
  }
  const px = (spot.col - colOrigin) * SPRITE;
  const py = headroom + (spot.row - rowOrigin) * SPRITE;
  drawMiner(ctx, sprites, px, py, spot.facing || "up", currentPick(game));
  drawSpeech(ctx, px, py, speechText(game), width);
}

function paintWorksCell(ctx, works, col, row, x, y, game) {
  const cell = works[row][col];
  const kind = cell.kind;
  if (kind === "wall") {
    ctx.fillStyle = "#140e0a";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#2a2118";
    ctx.fillRect(x + 2, y + 4, 28, 4);
    ctx.fillRect(x + 4, y + 16, 24, 3);
    ctx.fillStyle = "#4a3b28";
    ctx.fillRect(x + 8, y + 8, 12, 2);
    return;
  }
  if (kind === "floor" || kind === "scorch" || kind === "exit") {
    ctx.fillStyle = "#1c140e";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#3a2a1c";
    ctx.fillRect(x + 2, y + 22, 28, 4);
    if (kind === "scorch") {
      ctx.fillStyle = "#2a140c";
      ctx.fillRect(x + 8, y + 10, 16, 8);
      ctx.fillStyle = "#6a3018";
      ctx.fillRect(x + 12, y + 12, 8, 3);
    }
    return;
  }
  if (kind === "collapse") {
    ctx.fillStyle = "#2a2118";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#4a3b28";
    ctx.fillRect(x + 2, y + 4, 28, 6);
    ctx.fillRect(x + 4, y + 14, 24, 5);
    ctx.fillRect(x + 2, y + 22, 26, 6);
    const cracks = cell.hp <= 4 ? 3 : cell.hp <= 8 ? 2 : 1;
    ctx.fillStyle = "rgba(12,8,6,0.7)";
    for (let i = 0; i < cracks; i += 1) ctx.fillRect(x + 6, y + 8 + i * 6, 18, 2);
    return;
  }
  if (kind === "seal") {
    ctx.fillStyle = "#101820";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#7ee0ff";
    ctx.fillRect(x + 14, y + 2, 4, 28);
    ctx.fillRect(x + 6, y + 12, 20, 4);
    ctx.fillStyle = "#d56bff";
    ctx.fillRect(x + 14, y + 12, 4, 4);
    return;
  }
  if (kind === "breach" || kind === "dark") {
    ctx.fillStyle = "#07080c";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#7ee0ff";
    ctx.fillRect(x + 14, y + (kind === "dark" ? 24 : 18), 3, 3);
    return;
  }
  if (kind === "cradle") {
    ctx.fillStyle = "#2a2118";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#4a3b28";
    ctx.fillRect(x + 4, y + 18, 24, 8);
    if (game?.founderPick) {
      ctx.fillStyle = "#1a120c";
      ctx.fillRect(x + 8, y + 20, 16, 3);
      return;
    }
    ctx.fillStyle = "#1a120c";
    ctx.fillRect(x + 10, y + 12, 14, 4);
    ctx.fillStyle = "#f4ead4";
    ctx.fillRect(x + 6, y + 8, 8, 8);
    ctx.fillStyle = "#d56bff";
    ctx.fillRect(x + 8, y + 10, 3, 3);
    return;
  }
  if (kind === "machine") {
    ctx.fillStyle = "#1a120c";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#3a342c";
    ctx.fillRect(x + 2, y + 6, 28, 22);
    ctx.fillStyle = "#0c0a08";
    ctx.fillRect(x + 6, y + 12, 20, 10);
    ctx.fillStyle = "#5c5348";
    ctx.fillRect(x + 4, y + 4, 24, 4);
    return;
  }
  if (kind === "ember") {
    ctx.fillStyle = "#1c140e";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#3a342c";
    ctx.fillRect(x + 12, y + 8, 8, 16);
    ctx.fillStyle = "#f4ead4";
    ctx.fillRect(x + 14, y + 6, 4, 4);
    return;
  }
  ctx.fillStyle = "#1c140e";
  ctx.fillRect(x, y, SPRITE, SPRITE);
  ctx.fillStyle = "#5c5348";
  if (kind === "chain") ctx.fillRect(x + 14, y + 4, 4, 22);
  else if (kind === "haft") {
    ctx.fillStyle = "#f4ead4";
    ctx.fillRect(x + 8, y + 10, 8, 6);
  } else if (kind === "cart") ctx.fillRect(x + 4, y + 16, 24, 6);
  else if (kind === "tools") {
    ctx.fillRect(x + 6, y + 8, 3, 16);
    ctx.fillRect(x + 14, y + 8, 3, 16);
    ctx.fillRect(x + 22, y + 10, 3, 8);
  } else if (kind === "mark" || kind === "score") {
    ctx.fillStyle = "#cbbfa6";
    ctx.fillRect(x + 8, y + 14, 16, 2);
    ctx.fillRect(x + 14, y + 8, 2, 12);
  }
}

function paintUnderCell(ctx, kind, x, y) {
  if (kind === "ashfloor" || kind === "stair") {
    ctx.fillStyle = "#1a1e24";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#2c343c";
    ctx.fillRect(x + 2, y + 14, 28, 2);
    ctx.fillStyle = "#8a8478";
    ctx.fillRect(x + 6, y + 6, 4, 2);
    if (kind === "stair") {
      ctx.fillStyle = "#9a8f78";
      ctx.fillRect(x + 4, y + 22, 24, 4);
    }
    return;
  }
  if (kind === "ash") {
    ctx.fillStyle = "#232830";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#3a4450";
    ctx.fillRect(x + 4, y + 8, 24, 3);
    ctx.fillRect(x + 8, y + 18, 16, 3);
    ctx.fillStyle = "#8a8478";
    ctx.fillRect(x + 14, y + 4, 2, 8);
    return;
  }
  if (kind === "light") {
    ctx.fillStyle = "#12161c";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#d7ecff";
    ctx.fillRect(x + 12, y + 10, 8, 10);
    ctx.fillStyle = "#7ee0ff";
    ctx.fillRect(x + 14, y + 13, 4, 4);
    return;
  }
  if (kind === "rest") {
    ctx.fillStyle = "#1a1e24";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#3a4450";
    ctx.fillRect(x + 8, y + 16, 16, 8);
    ctx.fillStyle = "#c5d4de";
    ctx.fillRect(x + 12, y + 8, 8, 10);
    ctx.fillStyle = "#d56bff";
    ctx.fillRect(x + 14, y + 10, 3, 3);
    return;
  }
  if (kind === "notch") {
    ctx.fillStyle = "#1c2228";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#c5d4de";
    ctx.fillRect(x + 8, y + 8, 2, 16);
    ctx.fillRect(x + 14, y + 12, 2, 12);
    ctx.fillRect(x + 20, y + 6, 2, 18);
    return;
  }
  if (kind === "cut") {
    ctx.fillStyle = "#07080c";
    ctx.fillRect(x, y, SPRITE, SPRITE);
    ctx.fillStyle = "#d7ecff";
    ctx.fillRect(x, y + 26, SPRITE, 4);
    ctx.fillStyle = "#7ee0ff";
    ctx.fillRect(x + 8, y + 8, 2, 12);
    ctx.fillRect(x + 16, y + 4, 2, 16);
    ctx.fillRect(x + 24, y + 10, 2, 10);
    return;
  }
  ctx.fillStyle = "#10141a";
  ctx.fillRect(x, y, SPRITE, SPRITE);
  ctx.fillStyle = "#2a3138";
  ctx.fillRect(x + 2, y + 10, 28, 2);
}

function drawUnder(ctx, game, sprites) {
  const width = VIEW_COLS * SPRITE;
  const height = viewRowCount(ctx) * SPRITE;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0c1014";
  ctx.fillRect(0, 0, width, height);
  const under = game.under;
  const spot = game.underSpot;
  if (!under || !spot) {
    drawSpeech(ctx, 48, height - 120, speechText(game), width);
    return;
  }
  const headroom = minerHeadroom(sprites);
  const viewRows = Math.max(1, Math.floor(height / SPRITE) - (headroom ? 1 : 0));
  const rowOrigin = regionOrigin(spot.row, viewRows, UNDER_ROWS, false);
  const colOrigin = regionOrigin(spot.col, VIEW_COLS, UNDER_COLS, true);
  for (let index = 0; index < viewRows; index += 1) {
    const row = rowOrigin + index;
    if (row >= UNDER_ROWS) break;
    for (let col = colOrigin; col < colOrigin + VIEW_COLS && col < UNDER_COLS; col += 1) {
      const cell = under[row]?.[col];
      paintUnderCell(ctx, cell?.kind || "ashwall", (col - colOrigin) * SPRITE, headroom + index * SPRITE);
    }
  }
  const px = (spot.col - colOrigin) * SPRITE;
  const py = headroom + (spot.row - rowOrigin) * SPRITE;
  const pick = game.founderPick ? "founder" : currentPick(game);
  drawMiner(ctx, sprites, px, py, spot.facing || "up", pick);
  drawSpeech(ctx, px, py, speechText(game), width);
}

function drawWorks(ctx, game, sprites) {
  const width = VIEW_COLS * SPRITE;
  const height = viewRowCount(ctx) * SPRITE;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#140e0a";
  ctx.fillRect(0, 0, width, height);
  const works = game.works;
  const spot = game.worksSpot;
  if (!works || !spot) {
    drawSpeech(ctx, 48, height - 120, speechText(game), width);
    return;
  }
  const headroom = minerHeadroom(sprites);
  const viewRows = Math.max(1, Math.floor(height / SPRITE) - (headroom ? 1 : 0));
  const rowOrigin = regionOrigin(spot.row, viewRows, WORKS_ROWS, false);
  const colOrigin = regionOrigin(spot.col, VIEW_COLS, WORKS_COLS, true);
  for (let index = 0; index < viewRows; index += 1) {
    const row = rowOrigin + index;
    if (row >= WORKS_ROWS) break;
    for (let col = colOrigin; col < colOrigin + VIEW_COLS && col < WORKS_COLS; col += 1) {
      paintWorksCell(ctx, works, col, row, (col - colOrigin) * SPRITE, headroom + index * SPRITE, game);
    }
  }
  const px = (spot.col - colOrigin) * SPRITE;
  const py = headroom + (spot.row - rowOrigin) * SPRITE;
  const pick = game.founderPick ? "founder" : currentPick(game);
  drawMiner(ctx, sprites, px, py, spot.facing || "up", pick);
  drawSpeech(ctx, px, py, speechText(game), width);
}

function paintMineFloor(ctx, x, y) {
  ctx.fillStyle = "#1a2740";
  ctx.fillRect(x, y, SPRITE, SPRITE);
  ctx.fillStyle = "#243656";
  ctx.fillRect(x + 6, y + 8, 20, 16);
  ctx.fillStyle = "#2a241c";
  ctx.fillRect(x + 4, y + 26, 24, 3);
}

function drawMine(ctx, game, sprites) {
  const width = VIEW_COLS * SPRITE;
  const height = viewRowCount(ctx) * SPRITE;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = COLORS.hidden;
  ctx.fillRect(0, 0, width, height);
  const mine = game.mine;
  const spot = game.mineSpot;
  if (!mine || !spot) {
    drawSpeech(ctx, 48, height - 120, speechText(game), width);
    return;
  }
  const headroom = minerHeadroom(sprites);
  const viewRows = Math.max(1, Math.floor(height / SPRITE) - (headroom ? 1 : 0));
  const rowOrigin = regionOrigin(spot.row, viewRows, CHAMBER_MINE_ROWS, false);
  const colOrigin = regionOrigin(spot.col, VIEW_COLS, MINE_COLS, true);
  for (let index = 0; index < viewRows; index += 1) {
    const row = rowOrigin + index;
    if (row >= CHAMBER_MINE_ROWS) break;
    for (let col = colOrigin; col < colOrigin + VIEW_COLS && col < MINE_COLS; col += 1) {
      const x = (col - colOrigin) * SPRITE;
      const y = headroom + index * SPRITE;
      if (!isMineVisible(game, col, row)) {
        paintTile(ctx, "hidden", x, y, col, row);
        continue;
      }
      const cell = mine[row][col];
      if (!cell) {
        paintTile(ctx, "empty", x, y, col, row);
        continue;
      }
      if (cell.kind === "floor") {
        paintMineFloor(ctx, x, y);
        continue;
      }
      const image = sprites?.[cell.kind];
      if (spriteReady(image)) ctx.drawImage(image, x, y, SPRITE, SPRITE);
      else paintTile(ctx, cell.kind, x, y, col, row);
      paintWear(ctx, x, y, cell);
    }
  }
  const camp = game.camp;
  if (camp?.region === "mine") {
    const cx = (camp.col - colOrigin) * SPRITE;
    const cy = headroom + (camp.row - rowOrigin) * SPRITE;
    if (camp.col >= colOrigin && camp.col < colOrigin + VIEW_COLS && camp.row >= rowOrigin && camp.row < rowOrigin + viewRows) {
      ctx.strokeStyle = COLORS.camp;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx + 2, cy + 2, SPRITE - 4, SPRITE - 4);
    }
  }
  const px = (spot.col - colOrigin) * SPRITE;
  const py = headroom + (spot.row - rowOrigin) * SPRITE;
  drawMiner(ctx, sprites, px, py, spot.facing || "left", currentPick(game));
  drawSpeech(ctx, px, py, speechText(game), width);
}

export function draw(ctx, game, sprites) {
  if (game?.inUnder) {
    drawUnder(ctx, game, sprites);
    return;
  }
  if (game?.inWorks) {
    drawWorks(ctx, game, sprites);
    return;
  }
  if (game?.inMine) {
    drawMine(ctx, game, sprites);
    return;
  }
  if (game?.inRoom) {
    drawRegion(ctx, game, sprites);
    return;
  }
  const viewRows = viewRowCount(ctx);
  const atSurface = game.player.row === 0;
  const campRows = atSurface && viewRows >= CAMP_ROWS + 3 ? CAMP_ROWS : 0;
  const headroom = campRows ? 0 : minerHeadroom(sprites);
  const worldRows = Math.max(1, viewRows - campRows - (headroom ? 1 : 0));
  const origin = atSurface ? 0 : viewOrigin(game, worldRows);
  const colOrigin = viewColumn(game);
  const viewWidth = VIEW_COLS * SPRITE;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = COLORS.hidden;
  ctx.fillRect(0, 0, viewWidth, viewRows * SPRITE);
  if (campRows) drawCamp(ctx, sprites, colOrigin, viewWidth, game);
  for (let index = 0; index < worldRows; index += 1) {
    const row = origin + index;
    if (row >= game.world.length) break;
    for (let col = colOrigin; col < colOrigin + VIEW_COLS && col < COLS; col += 1) {
      const x = (col - colOrigin) * SPRITE;
      const y = headroom + (campRows + index) * SPRITE;
      if (!isVisible(game, col, row)) {
        paintTile(ctx, "hidden", x, y, col, row);
        continue;
      }
      const cell = game.world[row][col];
      const kind = cell ? cell.kind : "empty";
      if (kind === "door") paintDoor(ctx, x, y, game.doorPhase || "closed", sprites);
      else {
        const image = sprites?.[kind];
        if (spriteReady(image)) ctx.drawImage(image, x, y, SPRITE, SPRITE);
        else paintTile(ctx, kind, x, y, col, row);
      }
      if (!atSurface && row > 0 && col === START_COL && kind === "empty") drawShaftLadder(ctx, x, y, row);
      if (kind === "dirt" || kind === "stone" || kind === "empty") washBand(ctx, x, y, col, row);
      if (cell) paintWear(ctx, x, y, cell);
      if (currentLamp(game) === "founder" && row >= 89 && (kind === "stone" || kind === "dirt" || kind === "empty") && (col + row) % 5 === 0) {
        ctx.fillStyle = "#d7ecff";
        ctx.fillRect(x + 8, y + 14, 2, 10);
        ctx.fillRect(x + 18, y + 8, 2, 8);
      }
      if (cell?.relic) {
        if (cell.relic === ANCIENT_PACK && spriteReady(sprites?.mining_pack)) {
          ctx.drawImage(sprites.mining_pack, x, y, SPRITE, SPRITE);
        } else {
          ctx.fillStyle = COLORS.relic;
          ctx.fillRect(x + 7, y + 7, 18, 18);
          ctx.strokeStyle = "#f4ead4";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 7, y + 7, 18, 18);
        }
      }
      const camp = game.deepCamp;
      if (camp && camp.col === col && camp.row === row) {
        ctx.strokeStyle = COLORS.camp;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, SPRITE - 4, SPRITE - 4);
      }
      const active = game.camp;
      if (active?.region === "claim" && active.col === col && active.row === row && (!camp || camp.col !== col || camp.row !== row)) {
        ctx.strokeStyle = "#f4ead4";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 4, y + 4, SPRITE - 8, SPRITE - 8);
      }
    }
  }
  if (campRows && atSurface && START_COL >= colOrigin && START_COL < colOrigin + VIEW_COLS && isVisible(game, START_COL, 0)) {
    drawSurfaceCollar(ctx, (START_COL - colOrigin) * SPRITE);
  }
  const px = (game.player.col - colOrigin) * SPRITE;
  const py = headroom + (campRows + game.player.row - origin) * SPRITE;
  drawMiner(ctx, sprites, px, py, game.player.facing, currentPick(game));
  drawSpeech(ctx, px, py, speechText(game), viewWidth);
}

function drawSpeech(ctx, px, py, text, viewWidth) {
  if (!text || typeof ctx.fillText !== "function") return;
  ctx.font = "12px Palatino, Georgia, serif";
  const measured = typeof ctx.measureText === "function" ? ctx.measureText(text).width : text.length * 8;
  const width = Math.ceil(Math.max(64, measured + 16));
  const height = 18;
  let x = Math.round(px + SPRITE / 2 - width / 2);
  let y = py - height - 8;
  const tailDown = y < 4;
  if (tailDown) y = py + SPRITE + 4;
  x = Math.max(2, Math.min(x, viewWidth - width - 2));
  ctx.fillStyle = "#f6edd8";
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = "#1c1611";
  ctx.fillRect(x + 2, y + 2, width - 4, height - 4);
  ctx.fillStyle = "#f6edd8";
  ctx.fillRect(px + 14, tailDown ? y - 4 : y + height, 4, 4);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + width / 2, y + height / 2 + 1);
}
