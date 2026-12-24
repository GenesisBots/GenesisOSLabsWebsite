/**
 * GTown Empire v1.0.1-beta-candidate.
 * Operating numbers for the car wash match the sprint ledger example.
 * Garage and warehouse buy prices stay at the short-session prices.
 * Catalog buy prices are kept beside them for the report.
 */
export const TITLE = "GTown Empire";
export const VERSION = "1.0.1-beta-candidate";
export const BUILD_LABEL = "Beta";
export const SAVE_KEY = "gos_gtown_empire_v1";
export const SCHEMA = 1;

export const START_CASH = 25000;
export const START_DAY = 1;
export const START_INFLUENCE = 20;
export const RIVAL_INFLUENCE = 30;
export const CITY_TAX_RATE = 0.08;

export const DISTRICTS = [
  {
    id: "westheights",
    name: "West Heights",
    playable: false,
    x: 4, y: 6, w: 26, h: 24,
    theme: "Houses above the port",
    identity: "Quiet money. People who can see the harbor and prefer not to be seen.",
    businesses: "A grocer and rented rooms. Not for sale.",
    role: "Residential cover. Later, a place influence hides.",
    risk: "Low",
    influencePotential: "Slow. The street notices a new name.",
    growth: "Small. One future lot.",
    story: "A family that already thinks the hill is spoken for.",
    missions: "A later introduction. No scene yet.",
    description: "Houses above the port. The door is locked.",
    seal: "House",
    motto: "The hill does not come down.",
    character: "Quiet roofs above the water. No crowd.",
    landmark: "Lookout Terrace",
    memory: "Lookout Terrace",
    places: ["Lookout Terrace"],
    silhouette: "roofs",
  },
  {
    id: "downtown",
    name: "Downtown",
    playable: false,
    x: 34, y: 6, w: 30, h: 24,
    theme: "Civic stone",
    identity: "Licenses, older offices, and a city that writes things down.",
    businesses: "A license hall and a quiet hotel. Not for sale.",
    role: "Paper and permission. The expansion permit points here.",
    risk: "Civic",
    influencePotential: "High, once a later volume opens the door.",
    growth: "The next district after Market, still sealed.",
    story: "Someone at the hall already has your wash on a list.",
    missions: "A permit errand, later. Text only when it arrives.",
    description: "Licenses and older stone. Locked.",
    seal: "Hall",
    motto: "The city writes it down.",
    character: "One stone hall. The door stays shut.",
    landmark: "City Hall",
    memory: "City Hall",
    places: ["City Hall"],
    silhouette: "hall",
  },
  {
    id: "southport",
    name: "Southport",
    playable: false,
    x: 68, y: 6, w: 28, h: 24,
    theme: "Visitor shore",
    identity: "Bright streets and people who leave on Sunday. No casino.",
    businesses: "Rooms and a cafe. Not for sale. No casino.",
    role: "Cash that arrives with visitors and leaves with them.",
    risk: "Bright",
    influencePotential: "Wide and shallow.",
    growth: "A later shore lot. Not for sale.",
    story: "A promoter wants a sign. The city has not said yes.",
    missions: "None yet. No floor, no tables, no scene.",
    description: "The visitor shore. Locked. No casino.",
    seal: "Shore",
    motto: "Visitors by day. Cargo by night.",
    character: "A bright shore, a cafe, and a shipping desk.",
    landmark: "Harbor Light",
    memory: "Harbor Light",
    places: ["Harbor Light", "Shipping Office"],
    silhouette: "shore",
  },
  {
    id: "industrial",
    name: "Industrial Zone",
    playable: false,
    x: 4, y: 36, w: 26, h: 40,
    theme: "Yards and night shifts",
    identity: "Sheds, parts, and a gate that sticks.",
    businesses: "A parts shed and a yard. Not for sale.",
    role: "Supply. What the Market sells has to come from somewhere.",
    risk: "Steady",
    influencePotential: "Strong if you ever own the yard. Not for sale.",
    growth: "One sealed lot beside the Market.",
    story: "A supply argument is waiting for a later day.",
    missions: "A later supply errand. No drive across town.",
    description: "Sheds and a sticking gate. Shown, not playable.",
    seal: "Gate",
    motto: "The gate sticks.",
    character: "Two sheds and one gate. The Market feels it.",
    landmark: "Manufacturing Yard",
    memory: "Manufacturing Yard",
    places: ["Manufacturing Yard", "The Sticking Gate"],
    silhouette: "sheds",
  },
  {
    id: "market",
    name: "Market District",
    playable: true,
    x: 34, y: 36, w: 30, h: 48,
    theme: "Awnings and a working street",
    identity: "The block you can actually take. Wash, garage, warehouse.",
    businesses: "Car Wash, Repair Garage, Warehouse.",
    role: "Starter territory. Cash, influence, and the first reputation.",
    risk: "Low",
    riskLevel: 2,
    influencePotential: "The only district that moves. 0 to 100.",
    growth: "Three lots. The hold deepens as the percent climbs.",
    story: "You are not buying a wash. You are taking the street it sits on.",
    missions: "Desk choices only. The theft is the first one.",
    description: "The only street you can buy. Own the block, not just the bay.",
    seal: "Awning",
    motto: "The street that pays.",
    character: "Awnings, three named lots, and a hall that keeps the paper.",
    landmark: "Big Joe's Car Wash",
    memory: "Big Joe's Car Wash",
    places: [
      "Big Joe's Car Wash",
      "Market Street Garage",
      "South Market Warehouse",
      "Old Market Plaza",
      "City Records Office",
      "Market Hall",
    ],
    silhouette: "awnings",
  },
  {
    id: "oldharbor",
    name: "Old Harbor",
    playable: false,
    x: 68, y: 36, w: 28, h: 40,
    theme: "Piers and a shared dock",
    identity: "The channel is already spoken for. Two names watch it.",
    businesses: "Piers and a chandlery. The warehouse for sale is still on the Market.",
    role: "Rival ground. The city is not empty.",
    risk: "Hot",
    influencePotential: "Theirs, for now. Dock Syndicate and the Union.",
    growth: "Sealed. A later volume can open one pier.",
    story: "They know the Market is new money.",
    missions: "No fight. Their presence is the pressure.",
    description: "Piers and a channel. Locked. Someone is already there.",
    seal: "Pier",
    motto: "The channel is spoken for.",
    character: "Piers, a watch, and a union door.",
    landmark: "Dock 14",
    memory: "Dock 14",
    places: ["Dock 14", "Union Hall"],
    silhouette: "piers",
  },
];

export const DISTRICT = DISTRICTS.find((d) => d.id === "market");

export const PINS = {
  carwash: { x: 22, y: 58, mark: "W", short: "Joe's", place: "Big Joe's Car Wash" },
  garage: { x: 50, y: 36, mark: "G", short: "Garage", place: "Market Street Garage" },
  warehouse: { x: 76, y: 62, mark: "H", short: "South", place: "South Market Warehouse" },
};

export function placeName(id) {
  return PINS[id]?.place || BUSINESSES[id]?.name || id;
}

export const FACTIONS = [
  {
    id: "heights",
    name: "West Heights Group",
    district: "westheights",
    influence: 28,
    threat: "Low",
    presence: "Holds the hill",
    activity: "Quiet houses. They notice a new name on the Market.",
    actions: ["Watched the Market from the houses.", "Did not come down the hill."],
    crest: "house",
    colors: "Ink and hill lilac",
    motto: "The view is already spoken for.",
    tagline: "Holds the hill.",
    summary: "Quiet houses at Lookout Terrace. They notice a new name on the Market and stay where they are.",
  },
  {
    id: "dock",
    name: "Dock Syndicate",
    district: "oldharbor",
    influence: 46,
    threat: "Medium",
    presence: "Holds the channel",
    activity: "Watching the channel. They have not crossed into the Market.",
    actions: ["Kept a watch on the harbor edge.", "Asked who owns the wash."],
    crest: "anchor",
    colors: "Ink and harbor blue",
    motto: "What the water knows, it keeps.",
    tagline: "Holds the channel.",
    summary: "A watch at Dock 14. They ask who owns the wash. They have not crossed into the Market.",
  },
  {
    id: "union",
    name: "Old Harbor Union",
    district: "oldharbor",
    influence: 34,
    threat: "Low",
    presence: "Holds the crews",
    activity: "The crews on the dock. A presence, not a fight.",
    actions: ["Stayed on the dock.", "Left the Market lots alone."],
    crest: "bars",
    colors: "Ink and crew teal",
    motto: "The crews stay on the dock.",
    tagline: "Holds the crews.",
    summary: "Union Hall keeps the crews. They want the paper. They leave the Market lots alone.",
  },
];

export const POLICIES = [
  {
    id: "growth",
    name: "Growth Focus",
    pros: "Higher revenue. Influence climbs faster.",
    cons: "Threat clocks run shorter. The harbor pays more attention.",
    revenueRate: 0.04,
    expense: 0,
  },
  {
    id: "community",
    name: "Community Focus",
    pros: "Standing climbs faster. Threat clocks run longer.",
    cons: "Base revenue is lower.",
    revenueRate: -0.04,
    expense: 0,
  },
  {
    id: "security",
    name: "Security Focus",
    pros: "Theft takes half. Threat clocks run longer.",
    cons: "80 GC a day. The Market does not gain influence.",
    revenueRate: 0,
    expense: 80,
  },
  {
    id: "business",
    name: "Business Focus",
    pros: "Upgrades cost 25% less. Discounts stay useful.",
    cons: "Owned days do not add standing.",
    revenueRate: 0,
    expense: 0,
  },
];

export function policyById(id) {
  return POLICIES.find((policy) => policy.id === id) || null;
}

export const PLANS = {
  downtown: {
    entry: 80000,
    revenue: "Offices. A later open might clear about 2000 GC a day.",
    risks: "Civic paper. A refused permit costs standing.",
    rivals: "No crew. The hall is the pressure.",
    advantage: "The expansion permit points here.",
    need: "District Control on the Market. The door stays locked.",
    intel: "Your wash is already on a list. The hall writes things down.",
  },
  oldharbor: {
    entry: 70000,
    revenue: "Pier fees. High, and already spoken for.",
    risks: "Two factions on one dock.",
    rivals: "Dock Syndicate 46%. Old Harbor Union 34%.",
    advantage: "The water is where the warehouse story points.",
    need: "District Operator, and a reading of both factions.",
    intel: "Shared dock. Syndicate pressure is medium. The Union is a presence.",
  },
  industrial: {
    entry: 48000,
    revenue: "Parts and yards. It feeds the Market.",
    risks: "A short supply becomes a Market problem.",
    rivals: "No faction lives here. The yard still sets the price.",
    advantage: "Supply for the wash and the garage.",
    need: "A full Market, then a supply reading.",
    intel: "The gate sticks. A shortage here shows up on the wash.",
  },
  southport: {
    entry: 52000,
    revenue: "Visitor cash. A later open might clear about 1600 GC a day.",
    risks: "The crowd leaves. Shipping talk is loud.",
    rivals: "Dock Syndicate watches the shore from Old Harbor.",
    advantage: "Cash arrives with visitors.",
    need: "Established Presence, then a later volume.",
    intel: "High shipping revenue. High smuggling risk. Dock Syndicate active along the shore.",
  },
  westheights: {
    entry: 44000,
    revenue: "Quiet rents. Lower than the Market, steadier.",
    risks: "The hill notices new names.",
    rivals: "West Heights Group, 28%, a strong local hold.",
    advantage: "A place a hold can sit without a crowd.",
    need: "Respected standing, and a quiet direction.",
    intel: "High wealth. Strong competitor influence. They are not loud.",
  },
};

export const TIERS = [
  { id: "weak", name: "Weak Presence", min: 0, max: 33, band: "low", revenueRate: 0, expenseCut: 0, benefit: "Basic ownership. The street knows the wash is yours." },
  { id: "established", name: "Established Presence", min: 34, max: 66, band: "mid", revenueRate: 0.05, expenseCut: 0, benefit: "Revenue +5% on base take. City tax stays on the base." },
  { id: "operator", name: "District Operator", min: 67, max: 89, band: "high", revenueRate: 0.05, expenseCut: 0.1, benefit: "Revenue +5%. Operating expenses −10%." },
  { id: "control", name: "District Control", min: 90, max: 100, band: "max", revenueRate: 0.05, expenseCut: 0.1, benefit: "The rates hold. You can file an expansion permit. The other districts stay locked." },
];

export function influenceTier(value) {
  return TIERS.find((tier) => value >= tier.min && value <= tier.max) || TIERS[0];
}

export function influenceBand(value) {
  return influenceTier(value).band;
}

export const RANKS = [
  { name: "Trusted", min: 0 },
  { name: "Respected", min: 8 },
  { name: "Feared", min: 25 },
  { name: "Influential", min: 50 },
  { name: "Kingmaker", min: 75 },
];

export function reputationRank(value) {
  let name = RANKS[0].name;
  for (const rank of RANKS) if (value >= rank.min) name = rank.name;
  return name;
}

export const DISTRICT_AGENDAS = {
  oldharbor: {
    goal: "More influence on the channel",
    mood: "Tense",
    activity: "The piers are counting who holds the water.",
  },
  downtown: {
    goal: "Investment in civic paper",
    mood: "Stable",
    activity: "The hall is looking for a name worth writing down.",
  },
  southport: {
    goal: "More shipping on the visitor shore",
    mood: "Optimistic",
    activity: "Cargo talk is getting louder than the cafe.",
  },
  industrial: {
    goal: "Expansion pressure on the yards",
    mood: "Stable",
    activity: "The sheds want another backer.",
  },
  westheights: {
    goal: "Prestige on the hill",
    mood: "Prospering",
    activity: "The houses are pricing the view again.",
  },
  market: {
    goal: "A filed Market Charter",
    mood: "Stable",
    activity: "The block is waiting for a name.",
  },
};

export const RIVAL_AMBITIONS = {
  dock: {
    goal: "More influence",
    direction: "Hold the channel, then keep an eye on the Market.",
    headline: "Dock Syndicate Gains Influence",
  },
  heights: {
    goal: "More property",
    direction: "Keep the hill spoken for.",
    headline: "West Heights Property Demand Increasing",
  },
  union: {
    goal: "More attention",
    direction: "Put the crews in the paper.",
    headline: "Old Harbor Union Seeks Attention",
  },
};

export const PRESSURES = [
  { id: "dock-expansion", name: "Dock Expansion", focus: "oldharbor", headline: "Dock Syndicate Gains Influence", line: "The channel wants more of the day." },
  { id: "political-shift", name: "Political Shift", focus: "downtown", headline: "Downtown Asks for Investment", line: "The hall is deciding who gets heard." },
  { id: "labor-movement", name: "Labor Movement", focus: "oldharbor", headline: "Labor Movement on the Dock", line: "The crews want the dock talked about." },
  { id: "property-demand", name: "Property Demand", focus: "westheights", headline: "West Heights Property Demand Increasing", line: "The hill is pricing the view again." },
  { id: "economic-growth", name: "Economic Growth", focus: "industrial", headline: "Industrial Zone Seeking Investors", line: "The yards are asking who will fund the next shed." },
];

export const MOODS = ["Optimistic", "Prospering", "Stable", "Tense", "Struggling"];

export const PERSONALITIES = {
  market: "Small business hub. Awnings, cash, and a street that talks.",
  downtown: "Corporate wealth. Paper, licenses, and quiet money.",
  oldharbor: "Shipping and crime. The channel already has names on it.",
  southport: "Trade and smuggling. Visitors by day. Cargo talk by night.",
  industrial: "Manufacturing. Yards, parts, and a gate that sticks.",
  westheights: "Luxury and influence. Houses that prefer not to be seen.",
};

export const HEADLINES = [
  "Dock Syndicate Activity Rising",
  "Market District Property Values Up",
  "Warehouse Demand Increasing",
  "Union Activity Reported",
  "Tourism Growth Continues",
];

export function cityHeadline(state) {
  if (state?.city?.paper) return state.city.paper;
  const offers = state?.offers || [];
  if (offers.some((offer) => offer.id === "dock-strike" || offer.id === "shipping-delay")) return "Dock Syndicate Activity Rising";
  if (offers.some((offer) => offer.id === "union-activity")) return "Union Activity Reported";
  if (offers.some((offer) => offer.id === "tourism-surge" || offer.id === "festival-weekend")) return "Tourism Growth Continues";
  if (state?.policy === "growth") return "Market District Property Values Up";
  return HEADLINES[(state?.day || 1) % HEADLINES.length];
}

export const BUSINESSES = {
  carwash: {
    id: "biztype:gtownempire.carwash",
    name: "Car Wash",
    cost: 18000,
    catalogCost: 18000,
    revenue: 900,
    expenses: 250,
    upgradeCost: 4000,
    upgradedRevenue: 1100,
  },
  garage: {
    id: "biztype:gtownempire.garage",
    name: "Repair Garage",
    cost: 12000,
    catalogCost: 40000,
    revenue: 2200,
    expenses: 700,
    upgradeCost: 10000,
    upgradedRevenue: 2600,
  },
  warehouse: {
    id: "biztype:gtownempire.warehouse",
    name: "Warehouse",
    cost: 14000,
    catalogCost: 55000,
    revenue: 1400,
    expenses: 600,
    upgradeCost: 12000,
    upgradedRevenue: 1700,
  },
};

export const BUSINESS_ORDER = ["carwash", "garage", "warehouse"];

export const MANAGER = {
  role: "manager",
  hireCost: 1000,
  wage: 100,
  bonusByLevel: { 1: 100, 2: 250, 3: 400 },
  trainCost: { 1: 2000, 2: 3000 },
};

export function cityTax(revenue) {
  return Math.round(revenue * CITY_TAX_RATE);
}

export function businessRevenue(def, level) {
  return level >= 2 ? def.upgradedRevenue : def.revenue;
}
