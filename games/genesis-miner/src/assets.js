/** One sprite size for every image. Missing files use COLORS. Filenames in SLOT_FILES are frozen. */

export const SPRITE = 32;

export const SLOT_FILES = [
  "miner.png",
  "pickaxe.png",
  "backpack.png",
  "tent.png",
  "campfire.png",
  "ore_cart.png",
  "crate.png",
  "tool_rack.png",
  "surface.png",
  "dirt.png",
  "stone.png",
  "copper.png",
  "silver.png",
  "gold.png",
];

export const FILES = SLOT_FILES.map((file) => file.slice(0, -4));

/** Camp plates and the dug-shaft cell. Not gameplay slots. Missing files keep the drawn fallback. */
const SCENERY = ["camp_sky", "camp_ground", "shed", "empty", "gcoin", "gcoin_branded", "gcoin_branded_16", "mining_pack", "camp_archive_niche"];

/** Variable-size owner camp, miner, and pickaxe art. Frozen 32×32 slots stay unchanged. */
export const CAMP_ART = [
  "camp_lodge_new",
  "camp_lodge_dev",
  "camp_store_unbuilt",
  "camp_store_built",
  "camp_hoist_new",
  "camp_hoist_dev",
  "camp_hearth_cold",
  "camp_smelter_built",
  "camp_workshop_basic",
  "camp_workshop_dev",
  "camp_survey",
  "camp_archive_unbuilt",
  "camp_archive_built",
  "camp_signal_unbuilt",
  "camp_signal_built",
  "camp_cart",
  "camp_campfire",
  "camp_lantern",
  "camp_crates",
  "camp_barrels",
  "camp_ore_blue",
  "camp_ore_gold",
  "camp_rack",
  "camp_rope_bucket",
  "camp_timber",
  "camp_bench",
  "miner_empty_48",
  "miner_holding_48",
  "miner_holding_clean_48",
  "miner_hold_starter",
  "miner_hold_copper",
  "miner_hold_silver",
  "miner_hold_gold",
  "miner_hold_founder",
  "pickaxe_starter",
  "pickaxe_copper",
  "pickaxe_silver",
  "pickaxe_gold",
  "pickaxe_founder",
];

export const COLORS = {
  miner: "#3ee0ff",
  pickaxe: "#d5dbe3",
  backpack: "#8a5a32",
  tent: "#e6d2a2",
  campfire: "#e25822",
  ore_cart: "#6e4b32",
  crate: "#a56b32",
  tool_rack: "#5c3a22",
  surface: "#6a8f4e",
  dirt: "#8a5a32",
  stone: "#8d8d93",
  copper: "#c46a3a",
  silver: "#d5dbe3",
  gold: "#e8c36a",
  relic: "#d56bff",
  empty: "#6b5340",
  camp: "#3ddc97",
  hidden: "#070605",
};

export function loadSprites(base = "./Art/Sprites/") {
  const sprites = {};
  if (typeof Image === "undefined") return sprites;
  const root = base.endsWith("/") ? base : `${base}/`;
  for (const name of [...FILES, ...SCENERY, ...CAMP_ART]) {
    const image = new Image();
    image.src = `${root}${name}.png`;
    sprites[name] = image;
  }
  return sprites;
}

export function spriteReady(image) {
  return Boolean(image && image.complete && image.naturalWidth > 0);
}
