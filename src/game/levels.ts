import { t, aiName } from "../i18n";
/* Mode Karier: 30 level di 5 tempat. Tiap tempat punya bentuk arena sendiri yang makin sulit:
   Teras Rumah (mangkuk dalam, 2 celah sempit) → Taman Kota (standar) → Pusat Game (punggung tornado)
   → Klub Gasing (dangkal, 4 celah) → Turnamen Nasional (ekstrem). Lawan makin cermat, memakai model &
   tipe yang saling melawan, dan beberapa level berupa pertarungan 3–4 gasing sekaligus. */
import type { TopType, Arena } from "./engine";

export type LayoutId = "aman" | "standar" | "tornado" | "dangkal" | "ekstrem";
export const LAYOUTS: Record<LayoutId, Arena> = {
  aman: { depth: 4.8, pockets: 2, pocketW: 0.17, outSpeed: 56, slick: 1, rot: 0 },
  standar: { depth: 4, pockets: 3, pocketW: 0.24, outSpeed: 42, slick: 1 },
  tornado: { depth: 4, pockets: 3, pocketW: 0.25, outSpeed: 40, slick: 1, ridge: 0.55 },
  dangkal: { depth: 2.9, pockets: 4, pocketW: 0.26, outSpeed: 37, slick: 1 },
  ekstrem: { depth: 2.6, pockets: 4, pocketW: 0.3, outSpeed: 33, slick: 1.08, ridge: 0.45 },
};
export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];

export type Mods = { extra?: number; slick?: number; wind?: number; target?: number };
export type Level = {
  id: string; world: number; n: number; opp: string; avatar: string; skill: number;
  type: TopType; skin: string; model: string; extraTypes: TopType[]; extraSkins: string[]; extraModels: string[];
  mods: Mods; coins: number; note: string; arenaSkin: string; layout: LayoutId;
};

const W_COLORS = ["#7dc4ff", "#7be08a", "#ffb35c", "#c58bff", "#ff6b81"];
export const WORLDS = W_COLORS.map((color, i) => ({ color, get name() { return t("w" + i); }, get desc() { return t("wd" + i); } }));
const W_LAYOUT: LayoutId[] = ["aman", "standar", "tornado", "dangkal", "ekstrem"];
const W_ARENA = ["kayu", "batu", "neon", "baja", "emas"];

const AV = ["🧒", "👦", "👧", "🧑", "👩", "🧔", "🧑‍🦱", "👨‍🦰", "👩‍🦱", "🧑‍🎤", "🥷", "🧑‍🚀", "🤠", "👩‍🎤", "🧙", "🦸", "🧛", "🦹", "🧑‍🏫", "🕵️", "🤖", "👺", "🐯", "🦅", "⚡", "🔥", "❄️", "🌪️", "👑", "🐉"];
const TYPES: TopType[][] = [
  ["balance", "attack", "stamina", "defense", "balance", "attack"],
  ["stamina", "defense", "attack", "balance", "attack", "stamina"],
  ["attack", "balance", "defense", "stamina", "attack", "defense"],
  ["defense", "stamina", "attack", "attack", "balance", "stamina"],
  ["attack", "defense", "stamina", "balance", "attack", "attack"],
];
/** model yang cocok dengan tipe; makin tinggi tempat, makin bagus modelnya */
const MODEL_FOR: Record<TopType, string[]> = {
  attack: ["lebah", "bintang", "taring", "sayap", "taring"],
  defense: ["lebah", "mahkota", "perisai", "perisai", "perisai"],
  stamina: ["lebah", "lebah", "piringan", "piringan", "piringan"],
  balance: ["lebah", "mahkota", "bintang", "mahkota", "sayap"],
};
const SKINS = [
  ["merah", "biru", "hijau", "kuning", "ungu", "hitam"],
  ["putih", "neon", "loreng", "tembaga", "balap", "bening"],
  ["marmer", "karbon", "krom", "mutiara", "safir", "toksik"],
  ["emas", "es", "lahar", "sakura", "bayangan", "krom"],
  ["galaksi", "petir", "prisma", "bayangan", "lahar", "naga"],
];

function mods(w: number, n: number): Mods {
  const m: Mods = {};
  if (w === 2) { if (n === 3 || n === 6) m.extra = 1; if (n === 4) m.slick = 0.75; }
  if (w === 3) { if (n === 2 || n === 5) m.wind = 40; if (n === 4) m.extra = 1; if (n === 6) m.extra = 2; if (n === 3) m.slick = 1.2; }
  if (w === 4) { if (n % 2 === 0) m.extra = n === 6 ? 2 : 1; if (n === 3) m.wind = 50; m.target = n === 6 ? 4 : 3; }
  return m;
}

export const LEVELS: Level[] = [];
for (let w = 0; w < 5; w++) for (let n = 1; n <= 6; n++) {
  const i = w * 6 + n - 1, m = mods(w, n);
  const type = TYPES[w][n - 1];
  const extraTypes: TopType[] = [], extraSkins: string[] = [], extraModels: string[] = [];
  for (let k = 0; k < (m.extra || 0); k++) {
    const et = TYPES[(w + k + 2) % 5][(n + k) % 6];
    extraTypes.push(et); extraSkins.push(SKINS[Math.max(0, w - 1)][(n + k * 2 + 1) % 6]); extraModels.push(MODEL_FOR[et][Math.max(0, w - 1)]);
  }
  const lv: Level = {
    id: `${w + 1}-${n}`, world: w, n, opp: "", avatar: AV[i], skill: Math.min(0.98, 0.06 + i * 0.032),
    type, skin: SKINS[w][n - 1], model: MODEL_FOR[type][w], extraTypes, extraSkins, extraModels, mods: m,
    coins: 12 + w * 8 + n * 2, note: "", arenaSkin: W_ARENA[w], layout: W_LAYOUT[w],
  };
  Object.defineProperty(lv, "opp", { get: () => aiName(i), enumerable: true });
  Object.defineProperty(lv, "note", { get: () => levelNote(lv), enumerable: true });
  LEVELS.push(lv);
}
function levelNote(L: Level) {
  const m = L.mods, notes: string[] = [t("lay_" + L.layout)];
  if (m.extra) notes.push(t("n_extra", { n: m.extra + 2 }));
  if (m.slick && m.slick < 1) notes.push(t("n_slick"));
  if (m.slick && m.slick > 1) notes.push(t("n_grip"));
  if (m.wind) notes.push(t("n_wind"));
  if (m.target && m.target !== 3) notes.push(t("n_target", { n: m.target }));
  return notes.join(" · ");
}
export function levelArena(L: Level): Arena {
  const a = LAYOUTS[L.layout];
  return { ...a, slick: (a.slick || 1) * (L.mods.slick ?? 1), wind: L.mods.wind };
}
export const levelById = (id: string) => LEVELS.find((l) => l.id === id);
export function unlocked(id: string, stars: Record<string, number>) {
  const i = LEVELS.findIndex((l) => l.id === id);
  return i <= 0 || (stars[LEVELS[i - 1].id] || 0) > 0;
}
