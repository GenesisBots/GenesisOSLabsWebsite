/** Discovery catalog. Ores, depth milestones, relics, and future artifacts. */

export const ANCIENT_PACK = "ancient-mining-pack";
export const FIRST_GCOIN = "first-gcoin";

export const ORE_RANK = [
  { id: "gold", name: "Gold", notice: "Gold discovered. Gold outranks silver." },
  { id: "silver", name: "Silver", notice: "Silver discovered. Silver outranks copper." },
  { id: "copper", name: "Copper", notice: "Copper discovered. Copper is the common ore." },
];

export const MILESTONES = [
  { id: "deep-camp", depth: 8, notice: "Deep Camp Available" },
  { id: "next-shaft", depth: 16, notice: "" },
  { id: "worked-mark", depth: 48, notice: "A worked mark. Someone cut this stone before you." },
  { id: "signal-mark", depth: 72, notice: "The mark repeats. It points down, toward a signal." },
  { id: "ancient-signal", depth: 96, notice: "Ancient Signal Detected" },
  { id: "unknown-material", depth: 144, notice: "Unknown Material Detected" },
];

export const RELICS = [
  {
    id: ANCIENT_PACK,
    name: "Ancient Mining Pack",
    kind: "relic",
    unique: true,
    band: 8,
    lines: ["Ancient Mining Pack Discovered", "Capacity Increased +10%"],
  },
];

export const ARTIFACTS = [
  {
    id: FIRST_GCOIN,
    name: "First GCoin",
    kind: "artifact",
    unique: true,
  },
];

export function buriedEntries() {
  return [...RELICS, ...ARTIFACTS].filter((entry) => Number.isInteger(entry.band));
}

export function catalogEntry(id) {
  return [...RELICS, ...ARTIFACTS].find((entry) => entry.id === id) || null;
}

export function oreDiscoveryNotice(id) {
  return ORE_RANK.find((ore) => ore.id === id)?.notice || "";
}

export function findsText(game) {
  const names = ORE_RANK.filter((ore) => game.discoveries.ores[ore.id]).map((ore) => ore.name);
  if (!names.length) return "";
  return `Discovered ${names.join(", ")}.`;
}
