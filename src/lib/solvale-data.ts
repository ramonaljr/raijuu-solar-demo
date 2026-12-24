export const BRAND = {
  name: "Solvale Solar",
  shortName: "Solvale",
  tagline: "Architectural solar and whole-home storage.",
  subheadline:
    "Precision rooftop arrays and silent basalt-finished battery storage engineered for homes and commercial campuses.",
  description:
    "Solvale Solar is a fictional residential and commercial solar + storage installer. Concept Demo by Raijuu AI & Ramon Vallejera Jr.",
  disclosure: "Concept Demo by Raijuu AI & Ramon Vallejera Jr.",
  disclosureShort: "Concept Demo",
  creditLabel: "Raijuu AI",
  creditUrl: "https://raijuu.vercel.app/demos",
  bookingUrl: "https://raijuu.vercel.app/book",
  phone: "(512) 555-0194",
  email: "hello@solvale-demo.example",
  serviceArea: "Austin, Hill Country & Central Texas",
  license: "TECL #DEMO-48219 · NABCEP PVIP Certified",
  hours: "Mon–Sat · 8:00 AM – 6:00 PM CT",
  foundedYear: 2018,
  stats: [
    { label: "Systems Installed", value: "640+", detail: "Residential & commercial arrays" },
    { label: "Avg. Bill Offset", value: "91%", detail: "Across battery-paired homes" },
    { label: "Installed Capacity", value: "9.4 MW", detail: "Active rooftop generation" },
    { label: "Warranty Coverage", value: "25 yrs", detail: "Panel, inverter & workmanship" },
  ],
} as const;

export const BASE_PATH = "/solar-demo";

export const MEDIA = {
  HERO_POSTER: `${BASE_PATH}/media/hero-poster.webp`,
  HERO_VIDEO: `${BASE_PATH}/media/hero-scrub.mp4`,
  BATTERY_IMAGE: `${BASE_PATH}/media/battery-unit.webp`,
  COMMERCIAL_IMAGE: `${BASE_PATH}/media/commercial-array.webp`,
  EVENING_IMAGE: `${BASE_PATH}/media/evening-home.webp`,
  STOCK_AERIAL_VIDEO: `${BASE_PATH}/media/stock-solar-aerial.mp4`,
  STOCK_AERIAL_SCRUB_VIDEO: `${BASE_PATH}/media/stock-solar-aerial-scrub.mp4`,
  STOCK_AERIAL_POSTER: `${BASE_PATH}/media/stock-aerial-poster.webp`,
  STOCK_PANELS_VIDEO: `${BASE_PATH}/media/stock-solar-panels.mp4`,
  STOCK_PANELS_POSTER: `${BASE_PATH}/media/stock-panels-poster.webp`,
  INSTALLER_ROOF: `${BASE_PATH}/media/stock-installer-roof.webp`,
  ROOF_ROWS: `${BASE_PATH}/media/stock-roof-rows.webp`,
  COMMERCIAL_GLASS: `${BASE_PATH}/media/stock-commercial-glass.webp`,
  MODERN_SOLAR_HOME: `${BASE_PATH}/media/stock-modern-solar-home.webp`,
  EV_HOME: `${BASE_PATH}/media/stock-ev-home.webp`,
  EV_CABLE: `${BASE_PATH}/media/stock-ev-cable.webp`,
  AVATAR_1: `${BASE_PATH}/media/avatar-1.webp`,
  AVATAR_2: `${BASE_PATH}/media/avatar-2.webp`,
  AVATAR_3: `${BASE_PATH}/media/avatar-3.webp`,
} as const;

export type MediaAssetPath = (typeof MEDIA)[keyof typeof MEDIA];

export type EnergyPhase = "dawn" | "day" | "dusk" | "night";

export interface EnergyHourPoint {
  hour: number;
  label: string;
  solarKw: number;
  homeKw: number;
  batteryPct: number;
  /** Positive = charging battery, negative = discharging battery to home */
  batteryFlowKw: number;
  /** Positive = exporting surplus to grid, negative = importing from grid */
  gridKw: number;
  phase: EnergyPhase;
  caption: string;
}

/**
 * Representative 24-hour flow for a 9.6 kW frameless array paired with 15 kWh LFP storage.
 * Energy balance at each hour satisfies: solarKw - homeKw ≈ batteryFlowKw + gridKw.
 */
export const ENERGY_PROFILE: EnergyHourPoint[] = [
  { hour: 0, label: "12 AM", solarKw: 0.0, homeKw: 0.9, batteryPct: 48, batteryFlowKw: -0.9, gridKw: 0.0, phase: "night", caption: "Quiet overnight load runs directly from stored reserve." },
  { hour: 1, label: "1 AM", solarKw: 0.0, homeKw: 0.8, batteryPct: 43, batteryFlowKw: -0.8, gridKw: 0.0, phase: "night", caption: "Zero grid draw while refrigerator and HVAC standby stay silent." },
  { hour: 2, label: "2 AM", solarKw: 0.0, homeKw: 0.7, batteryPct: 38, batteryFlowKw: -0.7, gridKw: 0.0, phase: "night", caption: "Base home load stays under 1 kW on island-ready reserve." },
  { hour: 3, label: "3 AM", solarKw: 0.0, homeKw: 0.7, batteryPct: 34, batteryFlowKw: -0.7, gridKw: 0.0, phase: "night", caption: "Low-rate window keeps outage buffer protected above 25%." },
  { hour: 4, label: "4 AM", solarKw: 0.0, homeKw: 0.8, batteryPct: 29, batteryFlowKw: -0.8, gridKw: 0.0, phase: "night", caption: "Pre-dawn reserve holds steady ahead of first roof irradiance." },
  { hour: 5, label: "5 AM", solarKw: 0.0, homeKw: 1.0, batteryPct: 25, batteryFlowKw: -0.4, gridKw: -0.6, phase: "night", caption: "Reserve floor engaged; minimal off-peak utility top-up covers delta." },
  { hour: 6, label: "6 AM", solarKw: 0.5, homeKw: 1.5, batteryPct: 25, batteryFlowKw: -0.2, gridKw: -0.8, phase: "dawn", caption: "First light wakes the microinverters across the south plane." },
  { hour: 7, label: "7 AM", solarKw: 1.9, homeKw: 2.1, batteryPct: 25, batteryFlowKw: 0.0, gridKw: -0.2, phase: "dawn", caption: "Morning kitchen load offset almost immediately by rooftop sun." },
  { hour: 8, label: "8 AM", solarKw: 3.6, homeKw: 1.8, batteryPct: 37, batteryFlowKw: 1.8, gridKw: 0.0, phase: "dawn", caption: "Crossover hour: solar exceeds demand and begins refilling storage." },
  { hour: 9, label: "9 AM", solarKw: 5.4, homeKw: 1.6, batteryPct: 58, batteryFlowKw: 3.2, gridKw: 0.6, phase: "day", caption: "Steady morning climb channels surplus into the basalt battery stack." },
  { hour: 10, label: "10 AM", solarKw: 6.9, homeKw: 1.9, batteryPct: 78, batteryFlowKw: 3.0, gridKw: 2.0, phase: "day", caption: "High-angle sun covers cooling load while accelerating charge rate." },
  { hour: 11, label: "11 AM", solarKw: 7.9, homeKw: 2.2, batteryPct: 92, batteryFlowKw: 2.1, gridKw: 3.6, phase: "day", caption: "Array approaches peak output; battery nears full daytime buffer." },
  { hour: 12, label: "12 PM", solarKw: 8.4, homeKw: 2.4, batteryPct: 100, batteryFlowKw: 1.2, gridKw: 4.8, phase: "day", caption: "Solar noon tops off storage to 100% and exports clean surplus." },
  { hour: 13, label: "1 PM", solarKw: 8.3, homeKw: 2.7, batteryPct: 100, batteryFlowKw: 0.0, gridKw: 5.6, phase: "day", caption: "Peak export credits accumulate during midday utility buyback hours." },
  { hour: 14, label: "2 PM", solarKw: 7.6, homeKw: 2.9, batteryPct: 100, batteryFlowKw: 0.0, gridKw: 4.7, phase: "day", caption: "Air conditioning peaks smoothly on direct rooftop generation." },
  { hour: 15, label: "3 PM", solarKw: 6.4, homeKw: 2.8, batteryPct: 100, batteryFlowKw: 0.0, gridKw: 3.6, phase: "day", caption: "West-facing edge string sustains output through late afternoon heat." },
  { hour: 16, label: "4 PM", solarKw: 4.8, homeKw: 2.6, batteryPct: 100, batteryFlowKw: 0.0, gridKw: 2.2, phase: "day", caption: "Still fully self-powered with healthy net metering export." },
  { hour: 17, label: "5 PM", solarKw: 3.1, homeKw: 3.4, batteryPct: 98, batteryFlowKw: -0.3, gridKw: 0.0, phase: "dusk", caption: "Peak tariff begins; battery seamlessly shaves the evening ramp." },
  { hour: 18, label: "6 PM", solarKw: 1.4, homeKw: 3.9, batteryPct: 81, batteryFlowKw: -2.5, gridKw: 0.0, phase: "dusk", caption: "Dinner and cooling stay insulated from expensive peak grid rates." },
  { hour: 19, label: "7 PM", solarKw: 0.3, homeKw: 3.5, batteryPct: 62, batteryFlowKw: -3.2, gridKw: 0.0, phase: "dusk", caption: "Golden hour settles into twilight with zero utility import." },
  { hour: 20, label: "8 PM", solarKw: 0.0, homeKw: 2.4, batteryPct: 58, batteryFlowKw: -2.4, gridKw: 0.0, phase: "dusk", caption: "Evening lighting and home comfort run quietly off stored daylight." },
  { hour: 21, label: "9 PM", solarKw: 0.0, homeKw: 1.6, batteryPct: 56, batteryFlowKw: -1.6, gridKw: 0.0, phase: "dusk", caption: "Grid remains on standby while the home stays fully independent." },
  { hour: 22, label: "10 PM", solarKw: 0.0, homeKw: 1.2, batteryPct: 53, batteryFlowKw: -1.2, gridKw: 0.0, phase: "night", caption: "Demand winds down for the night with balanced battery discharge." },
  { hour: 23, label: "11 PM", solarKw: 0.0, homeKw: 1.0, batteryPct: 50, batteryFlowKw: -1.0, gridKw: 0.0, phase: "night", caption: "Half-reserve remains ready for overnight comfort or outage transfer." },
];

export type PropertyType = "residential" | "commercial";
export type RoofShade = "full-sun" | "partial-shade" | "shaded";

export const SOLAR_CALCULATOR_CONFIG = {
  minMonthlyBillUsd: 120,
  maxMonthlyBillUsd: 1200,
  defaultMonthlyBillUsd: 340,
  stepMonthlyBillUsd: 20,
  utilityRatePerKwh: {
    residential: 0.24,
    commercial: 0.19,
  },
  annualKwhPerKw: {
    "full-sun": 1560,
    "partial-shade": 1340,
    shaded: 1120,
  },
  costPerWattUsd: {
    residential: 2.85,
    commercial: 2.35,
  },
  panelWattage: 400,
  batteryPackKwh: 15,
  batteryPackCostUsd: {
    residential: 12800,
    commercial: 11400,
  },
  annualUtilityEscalation: 0.035,
  co2KgPerKwh: 0.39,
  disclaimer:
    "Illustrative concept estimate assuming blended utility rates and roof sunlight. No tax credit is included, because the federal credit for home solar ended on December 31, 2025. A site visit sets the final price.",
} as const;

export interface SolarEstimateInput {
  monthlyBillUsd: number;
  propertyType?: PropertyType;
  roofShade?: RoofShade;
  includeBattery?: boolean;
}

export interface SolarEstimateResult {
  monthlyBillUsd: number;
  propertyType: PropertyType;
  roofShade: RoofShade;
  includeBattery: boolean;
  systemKw: number;
  panelCount: number;
  batteryKwh: number;
  annualUsageKwh: number;
  annualProductionKwh: number;
  offsetPct: number;
  estimatedGrossCostUsd: number;
  estimatedMonthlySavingsUsd: number;
  estimatedAnnualSavingsUsd: number;
  paybackYears: number;
  twentyFiveYearSavingsUsd: number;
  co2OffsetTonsPerYear: number;
}

export function estimateSolarSystem({
  monthlyBillUsd,
  propertyType = "residential",
  roofShade = "full-sun",
  includeBattery = true,
}: SolarEstimateInput): SolarEstimateResult {
  const clampedBill = Math.max(
    SOLAR_CALCULATOR_CONFIG.minMonthlyBillUsd,
    Math.min(SOLAR_CALCULATOR_CONFIG.maxMonthlyBillUsd * 5, monthlyBillUsd)
  );
  const rate = SOLAR_CALCULATOR_CONFIG.utilityRatePerKwh[propertyType];
  const yieldPerKw = SOLAR_CALCULATOR_CONFIG.annualKwhPerKw[roofShade];
  const costPerWatt = SOLAR_CALCULATOR_CONFIG.costPerWattUsd[propertyType];

  const annualUsageKwh = (clampedBill / rate) * 12;
  const targetOffset = includeBattery ? 0.94 : 0.86;
  const rawKw = (annualUsageKwh * targetOffset) / yieldPerKw;
  const panelCount = Math.max(
    propertyType === "commercial" ? 24 : 10,
    Math.round((rawKw * 1000) / SOLAR_CALCULATOR_CONFIG.panelWattage)
  );
  const systemKw = Number(
    ((panelCount * SOLAR_CALCULATOR_CONFIG.panelWattage) / 1000).toFixed(1)
  );
  const annualProductionKwh = Math.round(systemKw * yieldPerKw);
  const offsetPct = Math.min(
    99,
    Math.round((annualProductionKwh / annualUsageKwh) * 100)
  );

  const batteryCount = includeBattery
    ? Math.max(1, Math.min(propertyType === "commercial" ? 6 : 3, Math.ceil(systemKw / 11)))
    : 0;
  const batteryKwh = batteryCount * SOLAR_CALCULATOR_CONFIG.batteryPackKwh;

  const arrayCost = systemKw * 1000 * costPerWatt;
  const storageCost =
    batteryCount * SOLAR_CALCULATOR_CONFIG.batteryPackCostUsd[propertyType];
  const estimatedGrossCostUsd = Math.round(arrayCost + storageCost);

  const annualBillUsd = clampedBill * 12;
  const batteryArbitrageBonus = includeBattery ? 0.05 : 0;
  const effectiveSavingsFraction = Math.min(0.95, offsetPct / 100 + batteryArbitrageBonus);
  const estimatedAnnualSavingsUsd = Math.round(annualBillUsd * effectiveSavingsFraction);
  const estimatedMonthlySavingsUsd = Math.round(estimatedAnnualSavingsUsd / 12);

  const paybackYears = Number(
    (estimatedGrossCostUsd / Math.max(1, estimatedAnnualSavingsUsd)).toFixed(1)
  );

  let cumulativeSavings = 0;
  for (let year = 0; year < 25; year++) {
    cumulativeSavings +=
      estimatedAnnualSavingsUsd *
      Math.pow(1 + SOLAR_CALCULATOR_CONFIG.annualUtilityEscalation, year);
  }
  const twentyFiveYearSavingsUsd = Math.round(cumulativeSavings - estimatedGrossCostUsd);
  const co2OffsetTonsPerYear = Number(
    ((annualProductionKwh * SOLAR_CALCULATOR_CONFIG.co2KgPerKwh) / 1000).toFixed(1)
  );

  return {
    monthlyBillUsd: Math.round(clampedBill),
    propertyType,
    roofShade,
    includeBattery,
    systemKw,
    panelCount,
    batteryKwh,
    annualUsageKwh: Math.round(annualUsageKwh),
    annualProductionKwh,
    offsetPct,
    estimatedGrossCostUsd,
    estimatedMonthlySavingsUsd,
    estimatedAnnualSavingsUsd,
    paybackYears,
    twentyFiveYearSavingsUsd,
    co2OffsetTonsPerYear,
  };
}

export interface InstallationCase {
  id: string;
  title: string;
  category: PropertyType;
  location: string;
  completedYear: number;
  image: MediaAssetPath;
  imageAlt: string;
  gallery: { src: MediaAssetPath; alt: string }[];
  tags: string[];
  systemSize: string;
  panelCount: string;
  storage: string;
  annualSavings: string;
  offset: string;
  summary: string;
  highlights: string[];
}

export const INSTALLATIONS: InstallationCase[] = [
  {
    id: "barton-creek-limestone",
    title: "Barton Creek Ridge Residence",
    category: "residential",
    location: "Westlake, TX",
    completedYear: 2026,
    image: MEDIA.HERO_POSTER,
    imageAlt: "Modern limestone residence with flush matte-black roof solar array in warm afternoon light",
    gallery: [
      { src: MEDIA.HERO_POSTER, alt: "Modern limestone residence fitted with flush matte-black solar array" },
      { src: MEDIA.INSTALLER_ROOF, alt: "Technician mounting matte-black solar panel on pitched roof" },
      { src: MEDIA.BATTERY_IMAGE, alt: "Wall-mounted basalt home battery storage stack" },
    ],
    tags: ["Solar panels", "Battery storage", "EV Charger"],
    systemSize: "11.2 kW",
    panelCount: "28 Panels",
    storage: "30 kWh LFP",
    annualSavings: "$4,180 / yr",
    offset: "94% offset",
    summary:
      "Flush low-profile framing concealed beneath the fascia to preserve clean rooflines while backing up dual HVAC zones and two EV chargers.",
    highlights: [
      "28 × 400W all-black N-type panels",
      "Twin basalt wall-mounted storage units",
      "20 ms automatic outage transfer",
    ],
  },
  {
    id: "cedar-park-logistics",
    title: "Cedar Park Commerce Pavilion",
    category: "commercial",
    location: "Cedar Park, TX",
    completedYear: 2025,
    image: MEDIA.COMMERCIAL_IMAGE,
    imageAlt: "Aerial architectural view of commercial rooftop lined with geometric rows of matte-black solar panels",
    gallery: [
      { src: MEDIA.COMMERCIAL_IMAGE, alt: "Aerial view of commercial flat-roof solar array" },
      { src: MEDIA.ROOF_ROWS, alt: "Rows of high-efficiency commercial solar modules" },
      { src: MEDIA.COMMERCIAL_GLASS, alt: "Contemporary glass-fronted commercial building powered by solar" },
    ],
    tags: ["Commercial array", "Peak shaving", "Monitoring"],
    systemSize: "184 kW",
    panelCount: "460 Panels",
    storage: "120 kWh LFP",
    annualSavings: "$48,600 / yr",
    offset: "86% offset",
    summary:
      "Ballasted zero-penetration array spanning a flat-membrane studio and fulfillment wing, reducing summer demand charges by 41% in year one.",
    highlights: [
      "Zero roof penetrations on TPO membrane",
      "Automated peak-demand shaving schedule",
      "6.2-year projected net payback",
    ],
  },
  {
    id: "dripping-springs-pavilion",
    title: "Pedernales Dusk House & EV Canopy",
    category: "residential",
    location: "Dripping Springs, TX",
    completedYear: 2026,
    image: MEDIA.EV_HOME,
    imageAlt: "Modern home with wall-mounted EV charger and solar carport canopy",
    gallery: [
      { src: MEDIA.EV_HOME, alt: "Residential EV charger under solar canopy" },
      { src: MEDIA.EVENING_IMAGE, alt: "Limestone residence glowing warmly at twilight" },
      { src: MEDIA.EV_CABLE, alt: "Electric vehicle charging cable plugged in at home" },
    ],
    tags: ["Solar canopy", "Battery storage", "EV Charger"],
    systemSize: "9.6 kW",
    panelCount: "24 Panels",
    storage: "15 kWh LFP",
    annualSavings: "$3,540 / yr",
    offset: "92% offset",
    summary:
      "Designed for rural feeder reliability, this off-peak reserve system carried the home smoothly through three storm outages while charging a daily EV.",
    highlights: [
      "24 × matte-black frameless modules",
      "Integrated Level 2 solar-timed EV charger",
      "Live storm-watch pre-charging",
    ],
  },
];

export const PARTNER_LOGOS = [
  "ENPHASE",
  "QCELLS",
  "SPAN",
  "REC SOLAR",
  "FRONIUS",
  "CHARGEPOINT",
] as const;

export interface SpaceTab {
  id: string;
  label: string;
  headline: string;
  description: string;
  telemetryBadge: string;
  highlights: string[];
  statLabel: string;
  statValue: string;
  secondaryLabel: string;
  secondaryValue: string;
  mediaType: "image" | "video";
  mediaSrc: MediaAssetPath;
  posterSrc?: MediaAssetPath;
  mediaAlt: string;
}

export const SPACES_TABS: SpaceTab[] = [
  {
    id: "homes",
    label: "Residential",
    headline: "Built for quiet, bill-free homes.",
    description:
      "Flush matte-black arrays paired with silent wall-mounted batteries keep HVAC, lighting, and home offices running cleanly day and night.",
    telemetryBadge: "LIVE ARRAY · 9.6 kW Peak · 94% Self-Powered",
    highlights: ["Flush matte rails", "Whole-home LFP", "25-yr roof warranty"],
    statLabel: "Avg. Bill Offset",
    statValue: "91%",
    secondaryLabel: "On-Site Install",
    secondaryValue: "2 Days",
    mediaType: "video",
    mediaSrc: MEDIA.STOCK_PANELS_VIDEO,
    posterSrc: MEDIA.STOCK_PANELS_POSTER,
    mediaAlt: "Solar technicians installing panels on a sunny array",
  },
  {
    id: "commercial",
    label: "Commercial",
    headline: "Shave peak demand charges year-round.",
    description:
      "Zero-penetration flat-roof arrays engineered for warehouses, studios, clinics, and office parks seeking predictable 25-year power rates.",
    telemetryBadge: "COMMERCIAL · 184 kW Flat · -41% Demand",
    highlights: ["Ballasted TPO mount", "Automated peak shave", "MACRS depreciation"],
    statLabel: "Demand Cut",
    statValue: "41%",
    secondaryLabel: "Typical Payback",
    secondaryValue: "6.2 yrs",
    mediaType: "image",
    mediaSrc: MEDIA.COMMERCIAL_IMAGE,
    mediaAlt: "Aerial view of geometric commercial rooftop solar panels",
  },
  {
    id: "ev",
    label: "EV & Microgrids",
    headline: "Charge directly from your own roof.",
    description:
      "Smart Level 2 chargers sync directly with surplus midday solar generation so your EV fills up with clean electrons before sunset.",
    telemetryBadge: "EV SYNC · 11.5 kW Surplus · <20 ms Backup",
    highlights: ["48A load balancing", "Solar-surplus mode", "Storm-watch ready"],
    statLabel: "Charge Speed",
    statValue: "11.5 kW",
    secondaryLabel: "Outage Cutover",
    secondaryValue: "< 20 ms",
    mediaType: "image",
    mediaSrc: MEDIA.EV_HOME,
    mediaAlt: "Modern home with EV plugged into wall charger under solar canopy",
  },
];

export interface SolvanceService {
  id: string;
  title: string;
  description: string;
  specBadge: string;
  metricLabel: string;
  metricValue: string;
  bullets: string[];
  image: MediaAssetPath;
  imageAlt: string;
}

export const SERVICES_SOLVANCE: SolvanceService[] = [
  {
    id: "solar-install",
    title: "Solar system installation",
    description:
      "Custom-engineered rooftop and ground-mount arrays designed for maximum yield, clean rooflines, and decades of maintenance-free output.",
    specBadge: "22.8% N-Type TOPCon",
    metricLabel: "Degradation",
    metricValue: "0.25% / yr",
    bullets: [
      "Custom LiDAR shade & structural roof audit",
      "Tier-1 N-type matte-black photovoltaic panels",
      "HOA packets, PE stamps & utility permits handled",
      "Concealed conduit & flashed waterproof mounts",
      "Real-time panel-level production monitoring",
    ],
    image: MEDIA.INSTALLER_ROOF,
    imageAlt: "Solar technician securing a black rooftop solar module",
  },
  {
    id: "battery-storage",
    title: "Battery storage solutions",
    description:
      "Store surplus daytime power for evening peak tariffs and seamless whole-home backup the instant the grid goes down.",
    specBadge: "6,000-Cycle LFP Stack",
    metricLabel: "Transfer",
    metricValue: "< 20 ms",
    bullets: [
      "Cobalt-free LFP basalt-finished wall stacks",
      "15 kWh to 45 kWh modular home expansion",
      "Automatic sub-20 ms blackout transfer switch",
      "Storm-watch weather pre-charging included",
      "15-year capacity & hardware warranty",
    ],
    image: MEDIA.BATTERY_IMAGE,
    imageAlt: "Wall-mounted matte basalt battery storage unit in concrete garage",
  },
  {
    id: "ev-charging",
    title: "EV charger installation",
    description:
      "Solar-aware Level 2 charging integrated directly with your panel and battery so your vehicle charges from clean excess generation.",
    specBadge: "48A Dynamic Load Sync",
    metricLabel: "Max Output",
    metricValue: "11.5 kW",
    bullets: [
      "Up to 48A / 11.5 kW fast home charging",
      "Dynamic load balancing protects main breakers",
      "Solar-surplus scheduling via mobile app",
      "Weather-rated indoor or carport wall mounting",
      "Ready for single or dual-EV households",
    ],
    image: MEDIA.EV_HOME,
    imageAlt: "Electric car plugged into smart wall charger under solar canopy",
  },
];

export const WHY_CHOOSE_CARDS = [
  {
    id: "turnkey",
    number: "01",
    title: "Turnkey engineering",
    description:
      "From LiDAR consultation and PE-stamped permits to installation and fleet monitoring, one in-house team handles every step.",
  },
  {
    id: "financing",
    number: "02",
    title: "Transparent ROI & incentives",
    description:
      "Clear cash, commercial depreciation, and financing schedules with zero inflated dealer fees or surprise rate escalators.",
  },
  {
    id: "proven",
    number: "03",
    title: "Proven 25-year coverage",
    description:
      "640+ energized arrays backed by transferable panel, inverter, roof-penetration, and workmanship warranties.",
  },
] as const;

export interface InsightPost {
  id: string;
  category: string;
  readTime: string;
  date: string;
  title: string;
  excerpt: string;
  keyTakeaway: string;
  body: string[];
  author: string;
  authorAvatar: MediaAssetPath;
  image: MediaAssetPath;
  imageAlt: string;
}

export const INSIGHTS_POSTS: InsightPost[] = [
  {
    id: "solar-sizing-guide",
    category: "Solar Installation",
    readTime: "6 min read",
    date: "Dec 18, 2026",
    title: "The homeowner guide to sizing solar + battery storage",
    excerpt:
      "How to balance roof irradiance, summer HVAC peaks, and evening utility rates without overbuying panels or storage.",
    keyTakeaway:
      "Sizing for 90–96% annual offset plus a single 15 kWh LFP stack typically outperforms oversized arrays by shaving peak evening tariffs first.",
    body: [
      "Most residential quotes rely on square footage and a single summer electric bill. That shortcut routinely oversizes the rooftop array by 15% while leaving critical evening peak loads completely unprotected once the sun dips below the tree line.",
      "Our engineering process starts with 12 months of interval meter data overlaid on a LiDAR shade model of every south- and west-facing plane. By modeling seasonal HVAC cycles hour by hour, we match panel output directly to your real daytime baseline and feed surplus energy into cobalt-free LFP storage.",
      "For Central Texas homes spending $260 to $450 monthly, pairing a 9.6 kW to 11.2 kW matte-black array with 15–30 kWh of battery capacity hits the highest ROI sweet spot, cutting bills by over 90% while locking in automatic sub-20 ms blackout protection.",
    ],
    author: "Elena Ramirez",
    authorAvatar: MEDIA.AVATAR_2,
    image: MEDIA.ROOF_ROWS,
    imageAlt: "Rows of solar panels catching bright afternoon sunlight",
  },
  {
    id: "ev-charging-solar",
    category: "EV & Storage",
    readTime: "5 min read",
    date: "Dec 11, 2026",
    title: "Charging your EV directly from surplus rooftop sun",
    excerpt:
      "Why pairing smart Level 2 load balancing with a 15 kWh battery cuts home fuel costs to pennies per mile.",
    keyTakeaway:
      "Solar-surplus scheduling lets an 11.5 kW Level 2 charger throttle dynamically in real time so your car refills on zero-marginal-cost daylight.",
    body: [
      "Adding an electric vehicle increases typical annual household electricity consumption by 3,500 to 4,800 kWh. Without smart scheduling, plugging in at 6:30 PM pulls straight from the utility during the most expensive peak tariff window of the day.",
      "With dynamic load balancing integrated into your main inverter, your charger tracks live rooftop generation against household cooling loads. Every excess kilowatt flows straight into the battery bank and EV pack before exporting low-credit surplus back to the grid.",
      "Even better: smart load management monitors main breaker amperage continuously, allowing many 200A homes to add dual Level 2 chargers without paying thousands for a full utility service panel upgrade.",
    ],
    author: "Daniel Brooks",
    authorAvatar: MEDIA.AVATAR_1,
    image: MEDIA.EV_CABLE,
    imageAlt: "Close-up of electric vehicle charging cable plugged in",
  },
  {
    id: "incentives-explained",
    category: "Incentives",
    readTime: "4 min read",
    date: "Dec 04, 2026",
    title: "Net metering, demand charges & what still pays back",
    excerpt:
      "A plain-English look at utility buyback, demand charges, and payback now that the federal home solar credit has ended.",
    keyTakeaway:
      "Commercial operators can stack demand-charge shaving with accelerated depreciation schedules to compress typical payback windows under 6.5 years.",
    body: [
      "Utility bills for residential and commercial sites follow fundamentally different math. Homeowners pay primarily for total kilowatt-hours consumed, while commercial buildings are often penalized heavily for the single highest 15-minute demand spike each month.",
      "Pairing flat-roof ballasted arrays with automated battery dispatch flattens those midday cooling spikes before the meter logs them. Across our Austin commercial installations, demand-charge shaving alone accounts for 35% to 42% of first-year operating savings.",
      "Before signing any agreement, we provide side-by-side cash, financing, and commercial incentive ledgers with zero hidden dealer fees, so owners and CFOs can verify payback assumptions directly with their tax advisor.",
    ],
    author: "Marcus Chen",
    authorAvatar: MEDIA.AVATAR_3,
    image: MEDIA.COMMERCIAL_GLASS,
    imageAlt: "Modern glass commercial building with clean energy infrastructure",
  },
];

export interface HardwareSpec {
  id: string;
  label: string;
  title: string;
  value: string;
  detail: string;
  warranty: string;
}

export const HARDWARE_SPECS: HardwareSpec[] = [
  {
    id: "modules",
    label: "01 · Array",
    title: "N-Type Matte Modules",
    value: "22.6% Efficiency",
    detail:
      "Low-glare tempered glass with concealed edge clamps and zero visible gridlines across limestone, standing-seam, or TPO roofs.",
    warranty: "25-yr output",
  },
  {
    id: "storage",
    label: "02 · Storage",
    title: "Basalt LFP Battery Stack",
    value: "15 kWh – 45 kWh",
    detail:
      "Cobalt-free lithium iron phosphate chemistry rated for 6,000+ cycles, wall-mounted in brushed anodized aluminum with silent passive cooling.",
    warranty: "15-yr warranty",
  },
  {
    id: "switchgear",
    label: "03 · Backup",
    title: "Solid-State Transfer Switch",
    value: "< 20 ms Cutover",
    detail:
      "Seamless whole-home islanding that keeps routers, refrigeration, lighting, and variable-speed HVAC running without flicker during grid faults.",
    warranty: "15-yr warranty",
  },
  {
    id: "telemetry",
    label: "04 · Intelligence",
    title: "Automated Tariff Optimizer",
    value: "24/7 Dispatch",
    detail:
      "Weather-aware pre-charging before storms plus automatic evening discharge to bypass peak utility rates with zero manual tweaking.",
    warranty: "Included",
  },
];

export interface ProcessStep {
  step: string;
  duration: string;
  title: string;
  description: string;
  deliverable: string;
}

export const PROCESS_STEPS: ProcessStep[] = [
  {
    step: "01",
    duration: "Day 1–3",
    title: "LiDAR Shade & Utility Audit",
    description:
      "We model exact roof geometry, seasonal sun paths, and 12 months of interval meter usage before presenting a single number.",
    deliverable: "Custom layout + savings ledger",
  },
  {
    step: "02",
    duration: "Week 1–3",
    title: "Structural Engineering & Permits",
    description:
      "Licensed PE stamps, HOA architectural packets, city permits, and utility interconnection applications handled end-to-end.",
    deliverable: "Approved permit set",
  },
  {
    step: "03",
    duration: "2 Days On-Site",
    title: "Architectural Installation",
    description:
      "In-house crews run concealed attic conduit, flush-mount matte-black glass, and hang your battery unit with gallery-grade wall alignment.",
    deliverable: "Installed solar + storage system",
  },
  {
    step: "04",
    duration: "Week 4–6",
    title: "Commissioning & Live Telemetry",
    description:
      "Final utility PTO, blackout transfer test, app handover, and proactive 24/7 fleet monitoring backed by our 25-year workmanship guarantee.",
    deliverable: "Energized system + warranty pack",
  },
];

export interface HomeownerReview {
  id: string;
  quote: string;
  author: string;
  role: string;
  location: string;
  system: string;
  metric: string;
  billDelta: string;
  avatar: MediaAssetPath;
}

export const REVIEWS: HomeownerReview[] = [
  {
    id: "rev-1",
    quote:
      "Most bids felt like pushy brochures. Solvale showed exact roof seams, ran every conduit indoors, and our July electric bill dropped from $460 to $28.",
    author: "David & Claire Halvorsen",
    role: "Homeowners",
    location: "Westlake, TX",
    system: "11.2 kW + 30 kWh",
    metric: "94% bill drop",
    billDelta: "$460/mo → $28/mo",
    avatar: MEDIA.AVATAR_1,
  },
  {
    id: "rev-2",
    quote:
      "When ice knocked our neighborhood dark for nine hours, the lights didn't even blink. The wall unit looks like architectural millwork inside our garage.",
    author: "Nadia Benali",
    role: "Principal Architect",
    location: "Tarrytown, TX",
    system: "9.6 kW + 15 kWh",
    metric: "0 outage downtime",
    billDelta: "9 hr outage · 0 blink",
    avatar: MEDIA.AVATAR_2,
  },
  {
    id: "rev-3",
    quote:
      "Peak demand charges were quietly eroding our operating margin every summer. Their 184 kW flat-roof array paid for itself ahead of our CFO's forecast.",
    author: "Marcus Okafor",
    role: "VP Operations, Veridian Print",
    location: "Cedar Park, TX",
    system: "184 kW + 120 kWh",
    metric: "$48.6k saved / yr",
    billDelta: "-$48.6k/yr demand",
    avatar: MEDIA.AVATAR_3,
  },
  {
    id: "rev-4",
    quote:
      "From HOA approval to final inspection, every milestone hit on schedule with zero subcontractors I had to chase down.",
    author: "Hannah Lindholm",
    role: "Homeowner",
    location: "Dripping Springs, TX",
    system: "8.8 kW + 15 kWh",
    metric: "34 days to PTO",
    billDelta: "34 days to PTO",
    avatar: MEDIA.AVATAR_2,
  },
];

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQS: FaqItem[] = [
  {
    id: "faq-outage",
    question: "Will my home still have power during a neighborhood blackout?",
    answer:
      "Yes, when paired with battery storage. The solid-state transfer switch isolates your home from the utility in under 20 milliseconds so lights, Wi-Fi, refrigeration, and selected HVAC circuits keep running seamlessly.",
  },
  {
    id: "faq-roof",
    question: "Does solar damage or leak through my roof?",
    answer:
      "No. Residential pitched roofs use flashed, waterproofed stainless attachments anchored into rafters; commercial flat roofs use zero-penetration ballasted racking. Every penetration is covered by our 25-year workmanship warranty.",
  },
  {
    id: "faq-credits",
    question: "Is there still a tax credit for home solar?",
    answer:
      "No. The 30% federal credit for home solar ended for systems finished after December 31, 2025, so our estimates leave it out. Some businesses may still qualify for federal incentives, and utility buyback programs vary. We show you the full cost before you sign, and your tax advisor can confirm what applies to you.",
  },
  {
    id: "faq-battery",
    question: "Should I install a battery now or add one later?",
    answer:
      "Adding storage during the initial install avoids repeat permitting and lets the battery share inverter hardware, reducing total installed cost by roughly 15–20%. If you prefer phased upgrades, we pre-wire your main panel as battery-ready.",
  },
  {
    id: "faq-timeline",
    question: "How long does the whole process take from site audit to activation?",
    answer:
      "On-site installation usually takes 1 to 2 days for homes and 1 to 3 weeks for commercial roofs. Including engineering, HOA approval, permitting, and utility PTO, most residential projects go live in 4 to 6 weeks.",
  },
  {
    id: "faq-demo",
    question: "Is Solvale Solar a real installation company?",
    answer:
      "No. Solvale Solar is a fictional concept showcase built by Raijuu AI & Ramon Vallejera Jr. to demonstrate how a basic informational website, an interactive flagship experience, and an automated lead-capture funnel compare for high-ticket service brands.",
  },
];

/* -------------------------------------------------------------------------- */
/* /funnel — 4-Step Qualifier, Lead Scoring, Webhook & SMS Simulation         */
/* -------------------------------------------------------------------------- */

export interface FunnelOption<T extends string = string> {
  value: T;
  label: string;
  description: string;
  badge?: string;
}

export type FunnelPropertyType = "residential" | "commercial" | "new-construction";
export type FunnelBillTier = "under-200" | "200-350" | "350-600" | "600-plus";
export type FunnelRoofCondition = "full-sun-newer" | "partial-shade" | "flat-commercial" | "needs-roof-check";
export type FunnelTimeline = "asap-30d" | "quarter-90d" | "researching";
export type FunnelStorageGoal = "backup-and-savings" | "bill-offset-only" | "ev-ready-expansion";

export const FUNNEL_PROPERTY_OPTIONS: FunnelOption<FunnelPropertyType>[] = [
  {
    value: "residential",
    label: "Single-Family Home",
    description: "Owner-occupied pitched or standing-seam roof.",
    badge: "Most common",
  },
  {
    value: "commercial",
    label: "Commercial Building",
    description: "Office, retail, warehouse, or studio rooftop.",
    badge: "High ROI",
  },
  {
    value: "new-construction",
    label: "New Build / Remodel",
    description: "Architectural plans ready for pre-wire integration.",
  },
];

export const FUNNEL_BILL_OPTIONS: FunnelOption<FunnelBillTier>[] = [
  {
    value: "under-200",
    label: "Under $200 / mo",
    description: "Smaller footprint or mild seasonal cooling load.",
  },
  {
    value: "200-350",
    label: "$200 – $350 / mo",
    description: "Ideal sweet spot for 8–10 kW + 15 kWh battery.",
    badge: "Best fit",
  },
  {
    value: "350-600",
    label: "$350 – $600 / mo",
    description: "High summer HVAC or EV charging demand.",
  },
  {
    value: "600-plus",
    label: "$600+ / mo",
    description: "Estate residence or commercial facility load.",
    badge: "Priority",
  },
];

export const FUNNEL_ROOF_OPTIONS: FunnelOption<FunnelRoofCondition>[] = [
  {
    value: "full-sun-newer",
    label: "Full Sun · Newer Roof",
    description: "Unobstructed south/west plane, under 12 years old.",
    badge: "Optimal",
  },
  {
    value: "partial-shade",
    label: "Some Tree Shade",
    description: "Morning or late afternoon shade on part of the roof.",
  },
  {
    value: "flat-commercial",
    label: "Flat / Membrane Roof",
    description: "Ideal for ballasted zero-penetration racking.",
  },
  {
    value: "needs-roof-check",
    label: "Unsure / Older Roof",
    description: "Bundle roof age inspection into the LiDAR audit.",
  },
];

export const FUNNEL_TIMELINE_OPTIONS: FunnelOption<FunnelTimeline>[] = [
  {
    value: "asap-30d",
    label: "Next 30 Days",
    description: "Ready to review proposal and lock utility slot.",
    badge: "Fast track",
  },
  {
    value: "quarter-90d",
    label: "1 – 3 Months",
    description: "Comparing architectural options and payback.",
  },
  {
    value: "researching",
    label: "Just Exploring",
    description: "Looking for realistic numbers before committing.",
  },
];

export const FUNNEL_STORAGE_OPTIONS: FunnelOption<FunnelStorageGoal>[] = [
  {
    value: "backup-and-savings",
    label: "Solar + Battery Backup",
    description: "Blackout protection plus evening peak shaving.",
    badge: "Recommended",
  },
  {
    value: "ev-ready-expansion",
    label: "Solar + Storage + EV",
    description: "Oversize array for one or two electric vehicles.",
  },
  {
    value: "bill-offset-only",
    label: "Solar Array Only",
    description: "Lowest upfront cost, battery-ready main panel.",
  },
];

export type FunnelOwnership = "owner" | "hoa-coowner" | "evaluating";

export interface SolarLeadAnswers {
  propertyType: FunnelPropertyType;
  roofOwnership?: FunnelOwnership;
  billTier: FunnelBillTier;
  roofCondition: FunnelRoofCondition;
  timeline: FunnelTimeline;
  storageGoal: FunnelStorageGoal;
  fullName: string;
  email: string;
  phone: string;
  zipCode: string;
}

export type LeadTier = "Hot" | "Warm" | "Nurture";

export interface LeadScoreResult {
  score: number;
  tier: LeadTier;
  estimatedMonthlyBillUsd: number;
  recommendedSystem: string;
  estimatedAnnualSavingsUsd: number;
  routingQueue: string;
  slaMinutes: number;
  reasons: string[];
}

const BILL_TIER_MIDPOINT: Record<FunnelBillTier, number> = {
  "under-200": 165,
  "200-350": 275,
  "350-600": 460,
  "600-plus": 820,
};

export function scoreSolarLead(
  answers: Pick<
    SolarLeadAnswers,
    "propertyType" | "roofOwnership" | "billTier" | "roofCondition" | "timeline" | "storageGoal"
  >
): LeadScoreResult {
  let score = 20;
  const reasons: string[] = [];

  // Property type
  if (answers.propertyType === "commercial") {
    score += 22;
    reasons.push("Commercial rooftop value");
  } else if (answers.propertyType === "residential") {
    score += 18;
    reasons.push("Owner-occupied residence");
  } else {
    score += 15;
    reasons.push("New construction pre-wire");
  }

  // Monthly bill
  if (answers.billTier === "600-plus") {
    score += 26;
    reasons.push("$600+ utility bill");
  } else if (answers.billTier === "350-600") {
    score += 22;
    reasons.push("$350–$600 monthly spend");
  } else if (answers.billTier === "200-350") {
    score += 17;
    reasons.push("$200–$350 ideal fit");
  } else {
    score += 8;
    reasons.push("Lower utility baseline");
  }

  // Roof condition
  if (answers.roofCondition === "full-sun-newer" || answers.roofCondition === "flat-commercial") {
    score += 14;
    reasons.push("Strong sun exposure");
  } else if (answers.roofCondition === "partial-shade") {
    score += 10;
    reasons.push("Moderate shade modeling needed");
  } else {
    score += 5;
    reasons.push("Roof check recommended");
  }

  // Timeline
  if (answers.timeline === "asap-30d") {
    score += 14;
    reasons.push("30-day install window");
  } else if (answers.timeline === "quarter-90d") {
    score += 9;
    reasons.push("1–3 month planning horizon");
  } else {
    score += 3;
    reasons.push("Early research stage");
  }

  // Storage goal
  if (answers.storageGoal === "backup-and-savings" || answers.storageGoal === "ev-ready-expansion") {
    score += 6;
    reasons.push("High-margin storage bundle");
  } else {
    score += 3;
  }

  // Roof ownership
  const ownership = answers.roofOwnership ?? "owner";
  if (ownership === "hoa-coowner") {
    score -= 4;
    reasons.push("HOA / board approval step");
  } else if (ownership === "evaluating") {
    score -= 22;
    reasons.push("Roof ownership check needed");
  }

  const boundedScore = Math.max(0, Math.min(100, score));
  let tier: LeadTier = boundedScore >= 78 ? "Hot" : boundedScore >= 56 ? "Warm" : "Nurture";
  if (ownership === "evaluating" && tier === "Hot") {
    tier = "Warm";
  }

  const estimatedMonthlyBillUsd = BILL_TIER_MIDPOINT[answers.billTier];
  const estimate = estimateSolarSystem({
    monthlyBillUsd: estimatedMonthlyBillUsd,
    propertyType: answers.propertyType === "commercial" ? "commercial" : "residential",
    roofShade: answers.roofCondition === "partial-shade" ? "partial-shade" : "full-sun",
    includeBattery: answers.storageGoal !== "bill-offset-only",
  });

  const recommendedSystem =
    answers.storageGoal === "bill-offset-only"
      ? `${estimate.systemKw} kW array (battery-ready)`
      : `${estimate.systemKw} kW + ${estimate.batteryKwh} kWh storage`;

  const routingQueue =
    tier === "Hot"
      ? answers.propertyType === "commercial"
        ? "commercial-ae-fast-track"
        : "senior-solar-designer"
      : tier === "Warm"
        ? "site-audit-nurture"
        : "education-drip-sequence";

  const slaMinutes = tier === "Hot" ? 2 : tier === "Warm" ? 15 : 1440;

  return {
    score: boundedScore,
    tier,
    estimatedMonthlyBillUsd,
    recommendedSystem,
    estimatedAnnualSavingsUsd: estimate.estimatedAnnualSavingsUsd,
    routingQueue,
    slaMinutes,
    reasons,
  };
}

export interface WebhookPayload {
  event: "solvale.lead.qualified";
  demo_mode: true;
  timestamp: string;
  source: "solvale-solar-demo/funnel";
  contact: {
    full_name: string;
    email: string;
    phone: string;
    zip_code: string;
  };
  qualification: {
    property_type: FunnelPropertyType;
    roof_ownership: FunnelOwnership;
    bill_tier: FunnelBillTier;
    roof_condition: FunnelRoofCondition;
    timeline: FunnelTimeline;
    storage_goal: FunnelStorageGoal;
  };
  scoring: {
    score: number;
    tier: LeadTier;
    routing_queue: string;
    sla_minutes: number;
    recommended_system: string;
    estimated_annual_savings_usd: number;
  };
  automations_triggered: string[];
}

export function buildWebhookPayload(
  answers: SolarLeadAnswers,
  scoring: LeadScoreResult
): WebhookPayload {
  const firstName = answers.fullName.trim().split(/\s+/)[0] || "Homeowner";
  const automations =
    scoring.tier === "Hot"
      ? [
          "crm.contact.upsert(tags=['solar-hot', 'sms-active'])",
          "n8n.lidar_audit.draft_proposal",
          `twilio.sms.send_instant(to='${answers.phone || "+15125550148"}', recipient='${firstName}')`,
          "slack.notify('#sales-hot-leads')",
        ]
      : scoring.tier === "Warm"
        ? [
            "crm.contact.upsert(tags=['solar-warm', 'follow-up-15m'])",
            "n8n.estimate_pdf.queue",
            "twilio.sms.send_soft_intro",
          ]
        : [
            "crm.contact.upsert(tags=['solar-nurture', 'edu-drip'])",
            "email.send('3-year-payback-guide')",
          ];

  return {
    event: "solvale.lead.qualified",
    demo_mode: true,
    timestamp: new Date().toISOString(),
    source: "solvale-solar-demo/funnel",
    contact: {
      full_name: answers.fullName.trim() || "Alex Rivera",
      email: answers.email.trim() || "alex.rivera@example.com",
      phone: answers.phone.trim() || "(512) 555-0148",
      zip_code: answers.zipCode.trim() || "78746",
    },
    qualification: {
      property_type: answers.propertyType,
      roof_ownership: answers.roofOwnership ?? "owner",
      bill_tier: answers.billTier,
      roof_condition: answers.roofCondition,
      timeline: answers.timeline,
      storage_goal: answers.storageGoal,
    },
    scoring: {
      score: scoring.score,
      tier: scoring.tier,
      routing_queue: scoring.routingQueue,
      sla_minutes: scoring.slaMinutes,
      recommended_system: scoring.recommendedSystem,
      estimated_annual_savings_usd: scoring.estimatedAnnualSavingsUsd,
    },
    automations_triggered: automations,
  };
}

export interface SmsPreview {
  sender: string;
  timing: string;
  body: string;
  followUpNote: string;
}

export function buildSmsPreview(
  answers: SolarLeadAnswers,
  scoring: LeadScoreResult
): SmsPreview {
  const firstName = answers.fullName.trim().split(/\s+/)[0] || "there";
  const zipLabel = answers.zipCode.trim() || "your area";
  const savings = `$${scoring.estimatedAnnualSavingsUsd.toLocaleString("en-US")}/yr`;

  if (scoring.tier === "Hot") {
    return {
      sender: "Solvale Solar · Instant Concierge (Simulated)",
      timing: "Sent in 42 seconds",
      body: `Hi ${firstName}, it's Maya with Solvale Solar. Your ${zipLabel} roof looks like a strong match for a ${scoring.recommendedSystem} (est. ${savings} saved). Want me to run your LiDAR shade layout and send two 15-min call slots for tomorrow?`,
      followUpNote: "Priority routed to senior designer with 2-minute SMS SLA.",
    };
  }

  if (scoring.tier === "Warm") {
    return {
      sender: "Solvale Solar · Design Desk (Simulated)",
      timing: "Sent in 2 minutes",
      body: `Hi ${firstName}, thanks for checking your solar estimate for ${zipLabel}. Based on your bill range, we modeled ~${savings} in annual savings with a ${scoring.recommendedSystem}. Reply YES if you'd like the PDF layout with cash vs. financing side by side.`,
      followUpNote: "Queued for estimate PDF delivery and 15-minute designer review.",
    };
  }

  return {
    sender: "Solvale Solar · Info Line (Simulated)",
    timing: "Sent in 5 minutes",
    body: `Hi ${firstName}, here's your Solvale snapshot for ${zipLabel}: ${scoring.recommendedSystem} with est. ${savings} savings. No sales calls needed. Reply ROOF anytime if you want a custom shade check later.`,
    followUpNote: "Placed into low-pressure educational drip sequence.",
  };
}

/* -------------------------------------------------------------------------- */
/* /funnel?view=crm — Interactive CRM Pipeline & Inbox Seed Data          */
/* -------------------------------------------------------------------------- */

export type CrmStageId =
  | "new-lead"
  | "ai-qualified"
  | "survey-booked"
  | "proposal-sent"
  | "contract-signed"
  | "lost";

export interface CrmMessage {
  id: string;
  sender: "system" | "ai" | "lead";
  author: string;
  text: string;
  timestamp: string;
}

export interface CrmLead {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  zipCode: string;
  propertyType: FunnelPropertyType;
  stage: CrmStageId;
  dealValueUsd: number;
  monthlyBillUsd: number;
  score: number;
  tier: LeadTier;
  recommendedSystem: string;
  annualSavingsUsd: number;
  source: string;
  assignedRep: string;
  slaLabel: string;
  tags: string[];
  createdLabel: string;
  bookedSlot?: string;
  isUserSubmitted?: boolean;
  messages: CrmMessage[];
  payload: WebhookPayload;
  sms: SmsPreview;
  scoring: LeadScoreResult;
}

export const CRM_STAGES: {
  id: CrmStageId;
  label: string;
  description: string;
  accentClass: string;
}[] = [
  {
    id: "new-lead",
    label: "New Lead",
    description: "Captured via Meta / Google funnel",
    accentClass: "bg-white/60",
  },
  {
    id: "ai-qualified",
    label: "AI Qualified",
    description: "Scored & SMS sent in < 60s",
    accentClass: "bg-mint",
  },
  {
    id: "survey-booked",
    label: "Survey Booked",
    description: "LiDAR design call confirmed",
    accentClass: "bg-emerald-400",
  },
  {
    id: "proposal-sent",
    label: "Proposal Sent",
    description: "CAD layout & ROI ledger live",
    accentClass: "bg-sky-400",
  },
  {
    id: "contract-signed",
    label: "Contract Signed",
    description: "Agreement signed · install & permits queued",
    accentClass: "bg-mint",
  },
  {
    id: "lost",
    label: "Lost",
    description: "Declined or chose another installer",
    accentClass: "bg-rose-400",
  },
];

function createSeedLead(config: {
  id: string;
  answers: SolarLeadAnswers;
  stage: CrmStageId;
  dealValueUsd: number;
  monthlyBillUsd: number;
  source: string;
  assignedRep: string;
  tags: string[];
  createdLabel: string;
  bookedSlot?: string;
  extraMessages?: CrmMessage[];
}): CrmLead {
  const scoring = scoreSolarLead(config.answers);
  const payload = buildWebhookPayload(config.answers, scoring);
  const sms = buildSmsPreview(config.answers, scoring);
  const firstName = config.answers.fullName.split(" ")[0] ?? "there";

  const baseMessages: CrmMessage[] = [
    {
      id: `${config.id}-sys-1`,
      sender: "system",
      author: "CRM",
      text: `Lead captured from ${config.source} · AI scored ${scoring.score}/100 (${scoring.tier}) · Routed to ${scoring.routingQueue}.`,
      timestamp: config.createdLabel,
    },
    {
      id: `${config.id}-ai-1`,
      sender: "ai",
      author: "Maya · Solvale AI",
      text: sms.body,
      timestamp: sms.timing,
    },
  ];

  if (config.extraMessages?.length) {
    baseMessages.push(...config.extraMessages);
  } else if (config.bookedSlot) {
    baseMessages.push({
      id: `${config.id}-lead-1`,
      sender: "lead",
      author: firstName,
      text: `Yes please, let's lock in ${config.bookedSlot}.`,
      timestamp: "12m ago",
    });
    baseMessages.push({
      id: `${config.id}-sys-2`,
      sender: "system",
      author: "Calendar Sync",
      text: `15-min LiDAR design call booked for ${config.bookedSlot}. Stage moved to Survey Booked.`,
      timestamp: "11m ago",
    });
  }

  return {
    id: config.id,
    fullName: config.answers.fullName,
    email: config.answers.email,
    phone: config.answers.phone,
    zipCode: config.answers.zipCode,
    propertyType: config.answers.propertyType,
    stage: config.stage,
    dealValueUsd: config.dealValueUsd,
    monthlyBillUsd: config.monthlyBillUsd,
    score: scoring.score,
    tier: scoring.tier,
    recommendedSystem: scoring.recommendedSystem,
    annualSavingsUsd: scoring.estimatedAnnualSavingsUsd,
    source: config.source,
    assignedRep: config.assignedRep,
    slaLabel: scoring.slaMinutes <= 2 ? "2m SLA" : `${scoring.slaMinutes}m SLA`,
    tags: config.tags,
    createdLabel: config.createdLabel,
    bookedSlot: config.bookedSlot,
    messages: baseMessages,
    payload,
    sms,
    scoring,
  };
}

export const CRM_INITIAL_LEADS: CrmLead[] = [
  createSeedLead({
    id: "lead-elena-morales",
    stage: "new-lead",
    dealValueUsd: 38400,
    monthlyBillUsd: 420,
    source: "Meta Lead Ad",
    assignedRep: "Jordan Vance",
    tags: ["meta-ad", "battery-bundle", "westlake"],
    createdLabel: "4m ago",
    answers: {
      propertyType: "residential",
      roofOwnership: "owner",
      billTier: "350-600",
      roofCondition: "full-sun-newer",
      timeline: "asap-30d",
      storageGoal: "backup-and-savings",
      fullName: "Elena Morales",
      email: "elena.morales@example.com",
      phone: "(512) 555-0182",
      zipCode: "78746",
    },
  }),
  createSeedLead({
    id: "lead-veridian-clinic",
    stage: "ai-qualified",
    dealValueUsd: 112000,
    monthlyBillUsd: 1850,
    source: "Google Search Ads",
    assignedRep: "Priya Nair",
    tags: ["commercial", "flat-roof", "priority"],
    createdLabel: "18m ago",
    answers: {
      propertyType: "commercial",
      roofOwnership: "owner",
      billTier: "600-plus",
      roofCondition: "flat-commercial",
      timeline: "asap-30d",
      storageGoal: "backup-and-savings",
      fullName: "Derek Alvarez (Apex Dental)",
      email: "ops@apexdental-demo.example",
      phone: "(512) 555-0139",
      zipCode: "78613",
    },
    extraMessages: [
      {
        id: "veridian-reply-1",
        sender: "lead",
        author: "Derek",
        text: "Do you handle zero-penetration ballasted mounts for TPO roofs?",
        timestamp: "11m ago",
      },
      {
        id: "veridian-ai-2",
        sender: "ai",
        author: "Maya · Solvale AI",
        text: "Yes, our commercial team uses wind-tunnel-rated ballasted racking with zero membrane penetrations. I tagged Priya (Commercial AE) to attach a sample Cedar Park spec sheet.",
        timestamp: "10m ago",
      },
    ],
  }),
  createSeedLead({
    id: "lead-lucas-nguyen",
    stage: "ai-qualified",
    dealValueUsd: 29800,
    monthlyBillUsd: 295,
    source: "Solar Calculator CTA",
    assignedRep: "Jordan Vance",
    tags: ["ev-ready", "calculator-handoff"],
    createdLabel: "42m ago",
    answers: {
      propertyType: "residential",
      roofOwnership: "owner",
      billTier: "200-350",
      roofCondition: "partial-shade",
      timeline: "quarter-90d",
      storageGoal: "ev-ready-expansion",
      fullName: "Lucas Nguyen",
      email: "lucas.nguyen@example.com",
      phone: "(512) 555-0167",
      zipCode: "78704",
    },
  }),
  createSeedLead({
    id: "lead-tara-kim",
    stage: "survey-booked",
    dealValueUsd: 44600,
    monthlyBillUsd: 510,
    source: "Meta Retargeting",
    assignedRep: "Maya Patel",
    tags: ["solar-hot", "dual-battery"],
    createdLabel: "2h ago",
    bookedSlot: "Tomorrow at 1:30 PM CT",
    answers: {
      propertyType: "residential",
      roofOwnership: "owner",
      billTier: "350-600",
      roofCondition: "full-sun-newer",
      timeline: "asap-30d",
      storageGoal: "ev-ready-expansion",
      fullName: "Tara Kim",
      email: "tara.kim@example.com",
      phone: "(512) 555-0114",
      zipCode: "78731",
    },
  }),
  createSeedLead({
    id: "lead-oakwood-build",
    stage: "survey-booked",
    dealValueUsd: 52500,
    monthlyBillUsd: 640,
    source: "Partner Referral",
    assignedRep: "Maya Patel",
    tags: ["new-build", "pre-wire"],
    createdLabel: "5h ago",
    bookedSlot: "Thu at 10:00 AM CT",
    answers: {
      propertyType: "new-construction",
      roofOwnership: "owner",
      billTier: "600-plus",
      roofCondition: "full-sun-newer",
      timeline: "quarter-90d",
      storageGoal: "backup-and-savings",
      fullName: "Grant & Sofia Brooks",
      email: "gbrooks@example.com",
      phone: "(512) 555-0175",
      zipCode: "78620",
    },
  }),
  createSeedLead({
    id: "lead-brent-foster",
    stage: "proposal-sent",
    dealValueUsd: 35900,
    monthlyBillUsd: 380,
    source: "Google Search Ads",
    assignedRep: "Jordan Vance",
    tags: ["proposal-viewed", "follow-up"],
    createdLabel: "Yesterday",
    answers: {
      propertyType: "residential",
      roofOwnership: "owner",
      billTier: "350-600",
      roofCondition: "full-sun-newer",
      timeline: "asap-30d",
      storageGoal: "backup-and-savings",
      fullName: "Brent Foster",
      email: "brent.foster@example.com",
      phone: "(512) 555-0199",
      zipCode: "78738",
    },
    extraMessages: [
      {
        id: "brent-sys-2",
        sender: "system",
        author: "Proposal Engine",
        text: "PDF CAD proposal ($35,900 total) opened by Brent · 2m 44s read time.",
        timestamp: "3h ago",
      },
      {
        id: "brent-lead-2",
        sender: "lead",
        author: "Brent",
        text: "Looks super clean. Can we confirm the concealed conduit runs through the attic?",
        timestamp: "1h ago",
      },
    ],
  }),
];

export const CRM_SIMULATED_AD_LEADS: {
  answers: SolarLeadAnswers;
  monthlyBillUsd: number;
  dealValueUsd: number;
  source: string;
  assignedRep: string;
  tags: string[];
}[] = [
  {
    answers: {
      propertyType: "residential",
      roofOwnership: "owner",
      billTier: "350-600",
      roofCondition: "full-sun-newer",
      timeline: "asap-30d",
      storageGoal: "backup-and-savings",
      fullName: "Camila Reyes",
      email: "camila.reyes@example.com",
      phone: "(512) 555-0156",
      zipCode: "78735",
    },
    monthlyBillUsd: 445,
    dealValueUsd: 41200,
    source: "Meta Instant Form",
    assignedRep: "Jordan Vance",
    tags: ["meta-ad", "live-sim", "battery-bundle"],
  },
  {
    answers: {
      propertyType: "commercial",
      roofOwnership: "owner",
      billTier: "600-plus",
      roofCondition: "flat-commercial",
      timeline: "asap-30d",
      storageGoal: "backup-and-savings",
      fullName: "Nathaniel Park (Loom Studio)",
      email: "npark@loomstudio-demo.example",
      phone: "(512) 555-0123",
      zipCode: "78702",
    },
    monthlyBillUsd: 1420,
    dealValueUsd: 96500,
    source: "Google Search Ads",
    assignedRep: "Priya Nair",
    tags: ["commercial", "live-sim", "demand-shave"],
  },
  {
    answers: {
      propertyType: "residential",
      roofOwnership: "owner",
      billTier: "200-350",
      roofCondition: "full-sun-newer",
      timeline: "quarter-90d",
      storageGoal: "ev-ready-expansion",
      fullName: "Hannah & Ben Ortiz",
      email: "ortiz.home@example.com",
      phone: "(512) 555-0178",
      zipCode: "78666",
    },
    monthlyBillUsd: 315,
    dealValueUsd: 32600,
    source: "Instagram Reel Ad",
    assignedRep: "Maya Patel",
    tags: ["ev-ready", "live-sim", "solar-hot"],
  },
];
