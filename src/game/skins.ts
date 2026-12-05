import { t } from "../i18n";
/* Skin gasing & arena.
   Model gasing terdiri dari 6 bagian (dari file 3MF yang diberikan): base (ujung & dudukan), gear (cincin putar),
   disk (cakram beralur), core (poros), ring (cincin serang bergerigi), cap (pengunci atas).
   Tiap skin mengatur material PBR per bagian: warna, logam/kasar, pernis, plastik bening, iridesen, dan pola
   prosedural (serat karbon, loreng, marmer, lahar, galaksi, plasma, api naga, hologram) yang dihitung di shader
   memakai posisi asli model, jadi polanya ikut berputar bersama gasing.
   Tier tinggi membawa efek: jejak cahaya (Epik), aura partikel (Legendaris), dan efek peluncuran,
   kemenangan, serta pola beranimasi (Mitos). */
import * as THREE from "three";

export const PARTS = ["base", "gear", "disk", "core", "ring", "cap"] as const;
export type PartName = (typeof PARTS)[number];
export type Pattern = "carbon" | "camo" | "marble" | "stripes" | "hex" | "lava" | "galaxy" | "plasma" | "flame" | "holo" | "frost" | "sakura" | "shadow";
export type Mat = { c: string; c2?: string; c3?: string; m?: number; r?: number; cc?: number; tr?: number; ir?: number; e?: string; ei?: number; pat?: Pattern; sc?: number };
export type Aura = "spark" | "ember" | "frost" | "petal" | "shadow" | "star" | "bolt" | "flame" | "prism";
export type Fx = { trail?: string; trail2?: string; trailW?: number; aura?: Aura; aura2?: Aura; auraColor?: string; clash?: string; glow?: string; burst?: boolean; win?: boolean };
export type Tier = 0 | 1 | 2 | 3 | 4;
export type Skin = { id: string; tier: Tier; price: number; parts: Record<PartName, Mat>; fx: Fx; blur: string; name: string; desc: string };

export const TIER_COLORS = ["#b8c2cc", "#62d3c7", "#b38bff", "#ffc94a", "#ff5fa2"];
export const TIER_KEYS = ["tier_common", "tier_rare", "tier_epic", "tier_legend", "tier_myth"];

const plastic = (c: string, r = 0.42, cc = 0.35): Mat => ({ c, m: 0, r, cc });
const metal = (c: string, r = 0.28): Mat => ({ c, m: 1, r, cc: 0 });
/** susunan umum: cincin & cakram berwarna, poros & cincin putar gelap, ujung abu */
function kit(ring: Mat, disk: Mat, base: Mat, cap?: Mat, gear?: Mat, core?: Mat): Record<PartName, Mat> {
  return { ring, disk, base, cap: cap || ring, gear: gear || plastic("#2b2f36", 0.5, 0.2), core: core || metal("#9aa3ad", 0.35) };
}

const S: Omit<Skin, "name" | "desc">[] = [
  /* ---------- Biasa ---------- */
  { id: "standar", tier: 0, price: 0, blur: "#c9ced6", fx: {}, parts: kit(plastic("#c9ced6", 0.45), metal("#aeb6bf", 0.32), plastic("#2a2d33", 0.5), plastic("#e8b33a")) },
  { id: "merah", tier: 0, price: 400, blur: "#e0352b", fx: {}, parts: kit(plastic("#d42a22", 0.38), metal("#b9c0c8", 0.3), plastic("#1f2024", 0.5), plastic("#f2f2f2")) },
  { id: "biru", tier: 0, price: 400, blur: "#2f6fe0", fx: {}, parts: kit(plastic("#2459c9", 0.38), metal("#b9c0c8", 0.3), plastic("#e9edf2", 0.45), plastic("#f5c23b")) },
  { id: "hijau", tier: 0, price: 500, blur: "#2fa14f", fx: {}, parts: kit(plastic("#2c9a4a", 0.4), metal("#c5ccd2", 0.32), plastic("#2a2d33", 0.5), plastic("#e8e8e8")) },
  { id: "kuning", tier: 0, price: 600, blur: "#f2c014", fx: {}, parts: kit(plastic("#f2bd12", 0.36), metal("#3a3f46", 0.35), plastic("#141518", 0.45), plastic("#141518")) },
  { id: "hitam", tier: 0, price: 750, blur: "#3a3d44", fx: {}, parts: kit(plastic("#1a1b1f", 0.32, 0.6), metal("#5b6168", 0.3), plastic("#1a1b1f", 0.4), plastic("#d0302a")) },
  { id: "putih", tier: 0, price: 750, blur: "#eef2f6", fx: {}, parts: kit(plastic("#f1f3f6", 0.35), metal("#c9d3dc", 0.26), plastic("#c9d3dc", 0.4), plastic("#4aa3e0")) },
  { id: "ungu", tier: 0, price: 900, blur: "#8a4fd6", fx: {}, parts: kit(plastic("#7e3fd0", 0.36), metal("#c7c2d8", 0.3), plastic("#24182e", 0.5), plastic("#f39ad0")) },
  /* ---------- Langka ---------- */
  { id: "bening", tier: 1, price: 2000, blur: "#9fe2ff", fx: {}, parts: kit({ c: "#bfeaff", m: 0, r: 0.06, cc: 1, tr: 0.92 }, metal("#d8dee5", 0.18), { c: "#9fd6ff", m: 0, r: 0.08, cc: 1, tr: 0.85 }, { c: "#7ad0ff", m: 0, r: 0.1, cc: 1, tr: 0.8 }) },
  { id: "neon", tier: 1, price: 2200, blur: "#7dff3a", fx: { glow: "#7dff3a" }, parts: kit({ c: "#6dff2e", m: 0, r: 0.35, cc: 0.5, e: "#3cff00", ei: 0.35 }, metal("#2c3036", 0.3), plastic("#111214", 0.45), { c: "#ff2fd6", m: 0, r: 0.35, e: "#ff00c8", ei: 0.4 }) },
  { id: "loreng", tier: 1, price: 2400, blur: "#6b7a4a", fx: {}, parts: kit({ c: "#5b6b3a", c2: "#8a7b52", c3: "#2e3322", m: 0, r: 0.7, cc: 0.05, pat: "camo", sc: 1 }, metal("#6d7268", 0.45), plastic("#2e3322", 0.7), plastic("#8a7b52", 0.6)) },
  { id: "tembaga", tier: 1, price: 2700, blur: "#d08850", fx: {}, parts: kit(metal("#c87a46", 0.25), metal("#9a5a34", 0.32), plastic("#2a1f1a", 0.45), metal("#e6b07a", 0.2)) },
  { id: "marmer", tier: 1, price: 3000, blur: "#e9e6e1", fx: {}, parts: kit({ c: "#ecebe7", c2: "#4b4f57", m: 0, r: 0.12, cc: 0.9, pat: "marble", sc: 1 }, metal("#c9b37a", 0.25), { c: "#1d1e22", c2: "#c9b37a", m: 0, r: 0.15, cc: 0.9, pat: "marble", sc: 1.4 }, metal("#c9b37a", 0.25)) },
  { id: "balap", tier: 1, price: 3200, blur: "#f2f2f2", fx: {}, parts: kit({ c: "#f4f4f4", c2: "#d8231b", c3: "#1b1b1f", m: 0, r: 0.25, cc: 0.9, pat: "stripes" }, metal("#d0d5db", 0.22), plastic("#d8231b", 0.3, 0.8), plastic("#1b1b1f", 0.3, 0.8)) },
  /* ---------- Epik: jejak cahaya ---------- */
  { id: "krom", tier: 2, price: 6000, blur: "#e8eef5", fx: { trail: "#cfe6ff", clash: "#e6f2ff" }, parts: kit(metal("#e8edf2", 0.05), metal("#c3ccd6", 0.08), metal("#8b949e", 0.12), metal("#f2f4f7", 0.04), metal("#5c636b", 0.15), metal("#e8edf2", 0.05)) },
  { id: "karbon", tier: 2, price: 6500, blur: "#2a2c30", fx: { trail: "#ff3b30", clash: "#ff6a3d" }, parts: kit({ c: "#2a2c30", c2: "#121316", m: 0.2, r: 0.35, cc: 1, pat: "carbon", sc: 1 }, { c: "#2a2c30", c2: "#121316", m: 0.2, r: 0.35, cc: 1, pat: "carbon", sc: 1.3 }, plastic("#e0251b", 0.25, 1), plastic("#e0251b", 0.25, 1)) },
  { id: "mutiara", tier: 2, price: 7500, blur: "#ffe3f1", fx: { trail: "#ffb3d9", clash: "#fff0f8" }, parts: kit({ c: "#fbf2f6", m: 0.1, r: 0.18, cc: 1, ir: 1 }, metal("#e8d9e2", 0.15), { c: "#f3e6ee", m: 0.1, r: 0.2, cc: 1, ir: 0.8 }, metal("#d9c08a", 0.2)) },
  { id: "safir", tier: 2, price: 8000, blur: "#1c4fd6", fx: { trail: "#3d7bff", clash: "#8fb5ff" }, parts: kit({ c: "#1f4fd8", m: 0, r: 0.05, cc: 1, tr: 0.75 }, metal("#c3cad3", 0.12), { c: "#0d2a7a", m: 0, r: 0.08, cc: 1, tr: 0.6 }, metal("#e8edf2", 0.1)) },
  { id: "toksik", tier: 2, price: 9000, blur: "#9dff2a", fx: { trail: "#9dff2a", clash: "#c6ff6b", glow: "#7dff1a" }, parts: kit({ c: "#1b2a12", c2: "#9dff2a", m: 0, r: 0.3, cc: 0.8, pat: "hex", e: "#7dff1a", ei: 1, sc: 1 }, metal("#3b4433", 0.3), plastic("#121a0c", 0.4), { c: "#9dff2a", m: 0, r: 0.3, e: "#6dff00", ei: 0.6 }) },
  /* ---------- Legendaris: aura partikel ---------- */
  { id: "emas", tier: 3, price: 15000, blur: "#ffd36a", fx: { trail: "#ffd36a", aura: "spark", auraColor: "#ffd770", clash: "#ffe08a", glow: "#ffcc55" }, parts: kit(metal("#f4c85a", 0.12), metal("#e2b04a", 0.16), metal("#a8782c", 0.2), metal("#fff1b8", 0.08), metal("#7a5a22", 0.22), metal("#f4c85a", 0.1)) },
  { id: "lahar", tier: 3, price: 17000, blur: "#ff5a14", fx: { trail: "#ff6a1a", trail2: "#ffcc33", aura: "ember", auraColor: "#ff7a1a", clash: "#ffb347", glow: "#ff4d00" }, parts: kit({ c: "#1a0f0b", c2: "#ff5a0a", c3: "#ffd23a", m: 0, r: 0.75, cc: 0.1, pat: "lava", sc: 1 }, { c: "#1a0f0b", c2: "#ff5a0a", c3: "#ffd23a", m: 0, r: 0.8, cc: 0, pat: "lava", sc: 1.3 }, plastic("#1a0f0b", 0.8, 0), { c: "#ff5a0a", m: 0, r: 0.4, e: "#ff4400", ei: 1.2 }) },
  { id: "es", tier: 3, price: 17000, blur: "#bdf3ff", fx: { trail: "#aeeeff", aura: "frost", auraColor: "#dff8ff", clash: "#e8fbff", glow: "#8fe6ff" }, parts: kit({ c: "#d9f6ff", c2: "#ffffff", m: 0, r: 0.08, cc: 1, tr: 0.85, ir: 0.4, pat: "frost" }, metal("#d6e6f0", 0.1), { c: "#9fe3ff", m: 0, r: 0.1, cc: 1, tr: 0.7, pat: "frost" }, { c: "#ffffff", m: 0, r: 0.05, cc: 1, tr: 0.6, ir: 1 }) },
  { id: "sakura", tier: 3, price: 18500, blur: "#ffb7d5", fx: { trail: "#ffb7d5", aura: "petal", auraColor: "#ffc2dc", clash: "#ffe1ee", glow: "#ff9cc7" }, parts: kit({ c: "#ffd6e6", c2: "#e0457a", c3: "#ffffff", m: 0, r: 0.22, cc: 1, pat: "sakura", sc: 1 }, metal("#e7c4d3", 0.18), plastic("#3a1d2b", 0.35, 0.8), metal("#f4d27a", 0.15)) },
  { id: "bayangan", tier: 3, price: 20000, blur: "#5b2aa0", fx: { trail: "#7a3cff", trail2: "#2a0b52", aura: "shadow", auraColor: "#8a4dff", clash: "#b58cff", glow: "#6a2cff" }, parts: kit({ c: "#0d0a14", c2: "#7a3cff", m: 0.3, r: 0.25, cc: 0.9, pat: "shadow", sc: 1 }, metal("#2a2433", 0.2), plastic("#0b090f", 0.35, 0.8), { c: "#7a3cff", m: 0, r: 0.3, e: "#6a2cff", ei: 1 }) },
  /* ---------- Mitos: pola beranimasi + efek luncur & menang ---------- */
  { id: "galaksi", tier: 4, price: 35000, blur: "#6a4cff", fx: { trail: "#7b6bff", trail2: "#ff7be5", trailW: 1.4, aura: "star", auraColor: "#cfd8ff", clash: "#d6ccff", glow: "#6a5cff", burst: true, win: true }, parts: kit({ c: "#0a0820", c2: "#5a3cff", c3: "#ff6bd6", m: 0.1, r: 0.2, cc: 1, pat: "galaxy", sc: 1 }, { c: "#0a0820", c2: "#3c6bff", c3: "#b06bff", m: 0.1, r: 0.25, cc: 1, pat: "galaxy", sc: 1.4 }, plastic("#07061a", 0.3, 1), metal("#d6dcff", 0.08), metal("#2a2650", 0.2), metal("#d6dcff", 0.1)) },
  { id: "petir", tier: 4, price: 40000, blur: "#47d6ff", fx: { trail: "#47d6ff", trail2: "#b36bff", trailW: 1.3, aura: "bolt", aura2: "spark", auraColor: "#9fe9ff", clash: "#bff3ff", glow: "#2fbaff", burst: true, win: true }, parts: kit({ c: "#06121c", c2: "#47d6ff", c3: "#b36bff", m: 0.2, r: 0.25, cc: 1, pat: "plasma", sc: 1 }, { c: "#06121c", c2: "#47d6ff", c3: "#7b6bff", m: 0.2, r: 0.3, cc: 1, pat: "plasma", sc: 1.3 }, plastic("#05090f", 0.3, 1), { c: "#bff3ff", m: 0, r: 0.2, e: "#47d6ff", ei: 1.4 }, metal("#1d2a36", 0.2)) },
  { id: "naga", tier: 4, price: 50000, blur: "#ff3a10", fx: { trail: "#ff3a10", trail2: "#ffd040", trailW: 1.5, aura: "flame", aura2: "ember", auraColor: "#ff7a1a", clash: "#ffc04a", glow: "#ff3300", burst: true, win: true }, parts: kit({ c: "#2a0603", c2: "#ff3a10", c3: "#ffd040", m: 0.35, r: 0.25, cc: 1, pat: "flame", sc: 1 }, metal("#d49a2a", 0.15), { c: "#1a0402", c2: "#ff3a10", c3: "#ffd040", m: 0.2, r: 0.3, cc: 0.8, pat: "flame", sc: 1.5 }, metal("#ffd36a", 0.1), metal("#3a1206", 0.25), metal("#ffd36a", 0.12)) },
  { id: "prisma", tier: 4, price: 42000, blur: "#ffffff", fx: { trail: "#ff6b6b", trail2: "#6bd6ff", trailW: 1.3, aura: "prism", auraColor: "#ffffff", clash: "#ffffff", glow: "#ffffff", burst: true, win: true }, parts: kit({ c: "#ffffff", m: 0.6, r: 0.12, cc: 1, ir: 1, pat: "holo", sc: 1 }, { c: "#e8e8f0", m: 0.8, r: 0.1, cc: 1, ir: 1, pat: "holo", sc: 1.3 }, { c: "#d9dbe6", m: 0.2, r: 0.1, cc: 1, tr: 0.6, ir: 1 }, metal("#ffffff", 0.05), metal("#8a8fa0", 0.15), metal("#ffffff", 0.06)) },
];

/* ---------- skin kustom (Bengkel Cat) ---------- */
export const PAINT = ["#d42a22", "#ff6a1a", "#f2bd12", "#2c9a4a", "#1fb8a8", "#2459c9", "#7e3fd0", "#e0457a", "#f1f3f6", "#9aa3ad", "#3a3d44", "#141518", "#c87a46", "#f4c85a"];
export type Finish = "glossy" | "matte" | "metal" | "clear";
export const FINISHES: Finish[] = ["glossy", "matte", "metal", "clear"];
export type Custom = { ring: string; disk: string; base: string; cap: string; finish: Finish };
export const CUSTOM_DEFAULT: Custom = { ring: "#d42a22", disk: "#9aa3ad", base: "#141518", cap: "#f2bd12", finish: "glossy" };
export const CUSTOM_PRICE = 3500;
function finishMat(c: string, f: Finish): Mat {
  if (f === "metal") return metal(c, 0.22);
  if (f === "matte") return plastic(c, 0.75, 0);
  if (f === "clear") return { c, m: 0, r: 0.06, cc: 1, tr: 0.8 };
  return plastic(c, 0.3, 0.9);
}
export function customSkin(c: Custom): Skin {
  const s: Skin = {
    id: "custom", tier: 1, price: CUSTOM_PRICE, blur: c.ring, fx: {},
    parts: kit(finishMat(c.ring, c.finish), finishMat(c.disk, c.finish === "clear" ? "metal" : c.finish === "matte" ? "metal" : c.finish), finishMat(c.base, c.finish === "clear" ? "glossy" : c.finish), finishMat(c.cap, c.finish)),
    name: "", desc: "",
  };
  Object.defineProperties(s, { name: { get: () => t("sk_custom") }, desc: { get: () => t("skd_custom") } });
  return s;
}

export const SKINS: Skin[] = S.map((s) => {
  const o = { ...s, name: "", desc: "" } as Skin;
  Object.defineProperties(o, { name: { get: () => t("sk_" + s.id) }, desc: { get: () => t("skd_" + s.id) } });
  return o;
});
export const skinById = (id: string, custom?: Custom) => (id === "custom" ? customSkin(custom || CUSTOM_DEFAULT) : SKINS.find((s) => s.id === id) || SKINS[0]);

/** daftar efek sebuah skin (untuk keterangan toko) */
export function fxList(s: Skin): string[] {
  const o: string[] = [];
  if (s.fx.trail) o.push(t("fx_trail"));
  if (s.fx.aura) o.push(t("fx_aura_" + s.fx.aura));
  if (s.fx.aura2 === "bolt" || s.fx.aura === "bolt") { /* sudah */ }
  if (s.parts.ring.pat && ["lava", "galaxy", "plasma", "flame", "holo"].includes(s.parts.ring.pat)) o.push(t("fx_anim"));
  if (s.fx.glow && s.tier >= 1) o.push(t("fx_glow"));
  if (s.fx.burst) o.push(t("fx_burst"));
  if (s.fx.win) o.push(t("fx_win"));
  return o;
}

/* ---------- arena ---------- */
export type ArenaSkin = { id: string; tier: Tier; price: number; bowl: Mat; rim: Mat; floor: Mat; neon?: string; name: string; desc: string };
const AR: Omit<ArenaSkin, "name" | "desc">[] = [
  { id: "klasik", tier: 0, price: 0, bowl: { c: "#2e3742", m: 0, r: 0.5, cc: 0.2 }, rim: { c: "#171c23", m: 0, r: 0.45, cc: 0.3 }, floor: { c: "#2a3038", m: 0, r: 0.5 } },
  { id: "kayu", tier: 1, price: 2500, bowl: { c: "#8a5a34", c2: "#5a3518", m: 0, r: 0.42, cc: 0.6, pat: "marble", sc: 0.25 }, rim: { c: "#3a2414", m: 0, r: 0.4, cc: 0.6 }, floor: { c: "#6b4325", m: 0, r: 0.5 } },
  { id: "batu", tier: 1, price: 2500, bowl: { c: "#8d8a83", c2: "#5d5a55", c3: "#b3ada3", m: 0, r: 0.78, cc: 0.05, pat: "camo", sc: 0.4 }, rim: { c: "#4a4844", m: 0, r: 0.8, cc: 0 }, floor: { c: "#55524d", m: 0, r: 0.8 } },
  { id: "bening", tier: 1, price: 3000, bowl: { c: "#a9d8ff", m: 0, r: 0.05, cc: 1, tr: 0.7 }, rim: { c: "#1b2a3a", m: 0, r: 0.3, cc: 0.6 }, floor: { c: "#cfe8ff", m: 0, r: 0.1, tr: 0.5 } },
  { id: "baja", tier: 2, price: 8000, bowl: { c: "#9aa3ad", m: 1, r: 0.3, cc: 0 }, rim: { c: "#4a5058", m: 1, r: 0.25, cc: 0 }, floor: { c: "#6b737c", m: 1, r: 0.35, cc: 0 } },
  { id: "es", tier: 3, price: 10000, bowl: { c: "#cfefff", c2: "#ffffff", m: 0, r: 0.08, cc: 1, tr: 0.55, pat: "frost", sc: 0.4 }, rim: { c: "#7fb8d9", m: 0, r: 0.1, cc: 1, tr: 0.4 }, floor: { c: "#9fd0ea", m: 0, r: 0.2 } },
  { id: "neon", tier: 3, price: 15000, bowl: { c: "#0b0f1c", c2: "#2fd6ff", m: 0.3, r: 0.2, cc: 1, pat: "hex", sc: 0.35, e: "#2fd6ff", ei: 0.25 }, rim: { c: "#0b0f1c", m: 0.3, r: 0.2, cc: 1, e: "#ff2fd6", ei: 0.6 }, floor: { c: "#090b14", m: 0.2, r: 0.3 }, neon: "#2fd6ff" },
  { id: "lahar", tier: 4, price: 20000, bowl: { c: "#1a0f0b", c2: "#ff5a0a", c3: "#ffd23a", m: 0, r: 0.75, cc: 0.15, pat: "lava", sc: 0.35 }, rim: { c: "#22140e", m: 0, r: 0.8, cc: 0, e: "#ff3a00", ei: 0.15 }, floor: { c: "#140b08", m: 0, r: 0.9 }, neon: "#ff6a1a" },
  { id: "emas", tier: 4, price: 30000, bowl: { c: "#d9b25a", m: 1, r: 0.22, cc: 0.4 }, rim: { c: "#8a6a2a", m: 1, r: 0.2, cc: 0.3 }, floor: { c: "#6a5022", m: 1, r: 0.3 }, neon: "#ffd36a" },
];
export const ARENAS: ArenaSkin[] = AR.map((a) => {
  const o = { ...a, name: "", desc: "" } as ArenaSkin;
  Object.defineProperties(o, { name: { get: () => t("ar_" + a.id) }, desc: { get: () => t("ard_" + a.id) } });
  return o;
});
export const arenaById = (id: string) => ARENAS.find((a) => a.id === id) || ARENAS[0];

/* ================= material ================= */
export const shaderTime = { value: 0 };
const PAT_ID: Record<Pattern, number> = { carbon: 1, camo: 2, marble: 3, stripes: 4, hex: 5, lava: 6, galaxy: 7, plasma: 8, flame: 9, holo: 10, frost: 11, sakura: 12, shadow: 13 };

const GLSL_NOISE = /* glsl */ `
float h31(vec3 p){ p = fract(p*0.3183099 + .1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i+vec3(0,0,0)),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm3(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a*vn3(p); p = p*2.03 + 1.7; a *= 0.5; } return s / 0.9375; }
vec3 hue3(float h){ return clamp(abs(mod(h*6.0+vec3(0,4,2),6.0)-3.0)-1.0, 0.0, 1.0); }
`;

/** material PBR dari spesifikasi; low = tanpa kaca transmisi (HP lama) */
export function makeMat(m: Mat, low = false): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(m.c), metalness: m.m ?? 0, roughness: m.r ?? 0.4,
    clearcoat: m.cc ?? 0, clearcoatRoughness: 0.08, envMapIntensity: 1,
  });
  if (m.tr) {
    if (low) { mat.transparent = true; mat.opacity = 0.55 + (1 - m.tr) * 0.4; mat.depthWrite = false; }
    else { mat.transmission = m.tr; mat.thickness = 0.4; mat.ior = 1.49; mat.attenuationColor = new THREE.Color(m.c); mat.attenuationDistance = 0.6; }
  }
  if (m.ir) { mat.iridescence = m.ir; mat.iridescenceIOR = 1.6; (mat as any).iridescenceThicknessMinimum = 180; (mat as any).iridescenceThicknessMaximum = 520; }
  if (m.e) { mat.emissive = new THREE.Color(m.e); mat.emissiveIntensity = m.ei ?? 0.5; }
  if (m.pat) addPattern(mat, m);
  return mat;
}

function addPattern(mat: THREE.MeshPhysicalMaterial, m: Mat) {
  const id = PAT_ID[m.pat!];
  const c1 = new THREE.Color(m.c), c2 = new THREE.Color(m.c2 || m.c), c3 = new THREE.Color(m.c3 || m.c2 || m.c);
  mat.customProgramCacheKey = () => "pat" + id;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = shaderTime;
    sh.uniforms.uC1 = { value: c1 }; sh.uniforms.uC2 = { value: c2 }; sh.uniforms.uC3 = { value: c3 };
    sh.uniforms.uSc = { value: m.sc ?? 1 };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position * 10.0;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vOP;\nuniform float uT; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform float uSc;\nvec3 patE = vec3(0.0); float patR = -1.0;\n${GLSL_NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${patternCode(id)}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif (patR >= 0.0) roughnessFactor = patR;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += patE;");
  };
}

/** potongan GLSL per pola. vOP = posisi model (mm), sumbu Y = sumbu putar */
function patternCode(id: number): string {
  const head = "vec3 p = vOP / uSc; float ang = atan(p.z, p.x); float rad = length(p.xz);";
  switch (id) {
    case 1: return `{ ${head} vec2 q = vec2(p.x + p.y*0.5, p.z - p.y*0.5) * 0.45; vec2 c = floor(q); float ch = mod(c.x + c.y, 2.0); vec2 f = fract(q);
      float s = ch > 0.5 ? sin(f.x*3.1416) : sin(f.y*3.1416); diffuseColor.rgb = mix(uC2, uC1*1.35, s*0.85 + 0.1); patR = mix(0.55, 0.22, s); }`;
    case 2: return `{ ${head} float n = fbm3(p*0.05); float n2 = fbm3(p*0.07 + 7.0); vec3 col = uC1; if (n > 0.52) col = uC2; if (n2 > 0.58) col = uC3; diffuseColor.rgb = col; }`;
    case 3: return `{ ${head} float w = fbm3(p*0.05); float v = abs(sin((p.x*0.08 + p.z*0.05 + p.y*0.04) + w*7.0)); float thin = pow(1.0 - v, 10.0); float soft = pow(1.0 - v, 2.5)*0.25;
      diffuseColor.rgb = mix(uC1, uC2, clamp(thin*0.9 + soft, 0.0, 1.0)); }`;
    case 4: return `{ ${head} float a = mod(ang + 0.15, 3.14159) - 1.5708; float s1 = smoothstep(0.17, 0.155, abs(a)); float s2 = smoothstep(0.05, 0.035, abs(abs(a) - 0.25));
      diffuseColor.rgb = mix(mix(uC1, uC2, s1), uC3, s2); }`;
    case 5: return `{ ${head} vec2 q = vec2(ang * 7.0, p.y * 0.35 + rad * 0.12) ; q.x *= 1.0; vec2 r = vec2(1.0, 1.732); vec2 h = r*0.5; vec2 a = mod(q, r) - h; vec2 b = mod(q - h, r) - h; vec2 g = dot(a,a) < dot(b,b) ? a : b;
      float e = smoothstep(0.42, 0.5, max(abs(g.x)*0.866 + abs(g.y)*0.5, abs(g.y))); diffuseColor.rgb = mix(uC1, uC2*0.6, e); patE = uC2 * e * 0.9 * (0.75 + 0.25*sin(uT*3.0 + ang*3.0)); }`;
    case 6: return `{ ${head} float n = fbm3(p*0.085 + vec3(0.0, -uT*0.35, 0.0)); float cr = smoothstep(0.44, 0.5, n) - smoothstep(0.5, 0.58, n); float hot = smoothstep(0.55, 0.75, fbm3(p*0.035 - uT*0.2));
      vec3 rock = uC1 * (0.7 + fbm3(p*0.09)*0.6); diffuseColor.rgb = mix(rock, uC2, cr*0.7); patE = mix(uC2, uC3, hot) * (cr*2.2 + hot*0.5); patR = mix(0.85, 0.35, cr); }`;
    case 7: return `{ ${head} vec3 q = p*0.055; q.xz = mat2(cos(uT*0.15), -sin(uT*0.15), sin(uT*0.15), cos(uT*0.15)) * q.xz; float n = fbm3(q + fbm3(q*1.7)); float n2 = fbm3(q*2.3 + 5.0);
      vec3 neb = mix(uC2, uC3, n2) * smoothstep(0.35, 0.75, n); float st = step(0.965, h31(floor(p*0.45))) * (0.6 + 0.4*sin(uT*4.0 + h31(floor(p*0.45))*30.0));
      diffuseColor.rgb = uC1 + neb*0.35; patE = neb*1.1 + vec3(st)*2.2; }`;
    case 8: return `{ ${head} float n = fbm3(p*0.065 + vec3(uT*0.9, uT*0.4, -uT*0.7)); float n2 = fbm3(p*0.09 - vec3(uT*0.6));
      float l1 = pow(1.0 - abs(sin(n*12.0)), 10.0); float l2 = pow(1.0 - abs(sin(n2*10.0)), 12.0);
      diffuseColor.rgb = uC1; patE = uC2*l1*3.0 + uC3*l2*2.4 + uC2*0.08; }`;
    case 9: return `{ ${head} float fl = fbm3(vec3(ang*2.0, p.y*0.08 - uT*1.6, rad*0.05)); float band = smoothstep(0.42, 0.72, fl);
      vec3 col = mix(uC1, uC2, band); col = mix(col, uC3, smoothstep(0.65, 0.95, fl)); diffuseColor.rgb = col; patE = mix(uC2, uC3, smoothstep(0.6, 1.0, fl)) * band * 1.4; }`;
    case 10: return `{ ${head} vec3 V = normalize(vViewPosition); float f = dot(normalize(vNormal), -V); vec3 hc = hue3(fract(f*1.4 + ang*0.16 + uT*0.12 + p.y*0.02));
      diffuseColor.rgb = mix(uC1, hc, 0.75); patE = hc * 0.22; }`;
    case 11: return `{ ${head} float n = fbm3(p*0.12); float cr = pow(1.0 - abs(sin(fbm3(p*0.06)*16.0)), 14.0); diffuseColor.rgb = mix(uC1, uC2, cr*0.8 + n*0.15); patR = mix(0.06, 0.5, n*0.6 + cr*0.4); }`;
    case 12: return `{ ${head} vec2 q = vec2(ang*2.6, rad*0.12 + p.y*0.1); vec2 c = floor(q); vec2 f = fract(q) - 0.5; float rr = h31(vec3(c, 1.0));
      vec2 g = f + (vec2(h31(vec3(c,2.0)), h31(vec3(c,3.0))) - 0.5) * 0.4; float a = atan(g.y, g.x); float pr = 0.22 + 0.12*abs(cos(a*2.5));
      float pet = (rr > 0.45) ? smoothstep(pr, pr - 0.05, length(g)) : 0.0; float cen = (rr > 0.45) ? smoothstep(0.07, 0.04, length(g)) : 0.0;
      diffuseColor.rgb = mix(mix(uC1, uC2, pet), uC3, cen); }`;
    case 13: return `{ ${head} float n = fbm3(p*0.06 + vec3(0.0, uT*0.25, 0.0)); float sm = smoothstep(0.45, 0.8, n);
      diffuseColor.rgb = mix(uC1, uC2*0.35, sm); patE = uC2 * pow(sm, 2.0) * 0.8; }`;
  }
  return "";
}

/* ---------- model badan gasing (sifat fisiknya di engine.ts → MODELS) ---------- */
export type ModelInfo = { id: string; tier: Tier; price: number; name: string; desc: string };
const MI: Omit<ModelInfo, "name" | "desc">[] = [
  { id: "lebah", tier: 0, price: 0 },
  { id: "bintang", tier: 1, price: 2500 },
  { id: "mahkota", tier: 1, price: 3500 },
  { id: "taring", tier: 2, price: 6000 },
  { id: "perisai", tier: 2, price: 6000 },
  { id: "piringan", tier: 2, price: 7000 },
  { id: "sayap", tier: 3, price: 12000 },
];
export const MODEL_INFO: ModelInfo[] = MI.map((m) => {
  const o = { ...m, name: "", desc: "" } as ModelInfo;
  Object.defineProperties(o, { name: { get: () => t("md_" + m.id) }, desc: { get: () => t("mdd_" + m.id) } });
  return o;
});
export const modelInfo = (id: string) => MODEL_INFO.find((m) => m.id === id) || MODEL_INFO[0];
