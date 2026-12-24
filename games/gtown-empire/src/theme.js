export const THEME_KEY = "gos_gtown_empire_theme";

export const THEMES = [
  {
    id: "genesis",
    name: "GenesisOS Labs",
    line: "Deep navy, glass panels, and gold. The house look.",
  },
  {
    id: "ledger",
    name: "Classic Ledger",
    line: "Warm paper, brass, and ink. The record room.",
  },
  {
    id: "night",
    name: "Night Office",
    line: "Charcoal, lamp gold, and high contrast. The late desk.",
  },
  {
    id: "harbor",
    name: "Harbor Blue",
    line: "Harbor blue, steel, and muted gold. The waterfront.",
  },
];

const IDS = new Set(THEMES.map((theme) => theme.id));

export function currentTheme() {
  try {
    const id = localStorage.getItem(THEME_KEY);
    if (IDS.has(id)) return id;
  } catch { /* private mode keeps the default */ }
  return "genesis";
}

export function applyTheme(id) {
  const next = IDS.has(id) ? id : "genesis";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME_KEY, next); } catch { /* the paint still changes */ }
  return next;
}

export function bootTheme() {
  document.documentElement.dataset.theme = currentTheme();
}
