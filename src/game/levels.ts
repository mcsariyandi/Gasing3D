import { t, aiName } from "../i18n";
/* Mode Karier: 30 level di 5 tempat. Lawan makin cermat (kekuatan tarikan, waktu luncur, pemakaian jurus),
   tipe gasing lawan bervariasi, arena berubah, dan beberapa level berupa pertarungan 3–4 gasing sekaligus. */
import type { TopType, Arena } from "./engine";
import { ARENA_STD } from "./engine";

export type Mods = { depth?: number; pocketW?: number; noPockets?: boolean; slick?: number; wind?: number; extra?: number; target?: number };
export type Level = { id: string; world: number; n: number; opp: string; avatar: string; skill: number; type: TopType; skin: string; extraTypes: TopType[]; extraSkins: string[]; mods: Mods; coins: number; note: string; arenaSkin: string };

const W_COLORS = ["#7dc4ff", "#7be08a", "#ffb35c", "#c58bff", "#ff6b81"];
export const WORLDS = W_COLORS.map((color, i) => ({ color, get name() { return t("w" + i); }, get desc() { return t("wd" + i); } }));

const AV = ["🧒", "👦", "👧", "🧑", "👩", "🧔", "🧑‍🦱", "👨‍🦰", "👩‍🦱", "🧑‍🎤", "🥷", "🧑‍🚀", "🤠", "👩‍🎤", "🧙", "🦸", "🧛", "🦹", "🧑‍🏫", "🕵️", "🤖", "👺", "🐯", "🦅", "⚡", "🔥", "❄️", "🌪️", "👑", "🐉"];
const TYPES: TopType[][] = [
  ["balance", "attack", "stamina", "defense", "balance", "attack"],
  ["stamina", "defense", "attack", "balance", "attack", "stamina"],
  ["attack", "balance", "defense", "stamina", "attack", "defense"],
  ["defense", "stamina", "attack", "attack", "balance", "stamina"],
  ["attack", "defense", "stamina", "balance", "attack", "attack"],
];
const SKINS = [
  ["merah", "biru", "hijau", "kuning", "ungu", "hitam"],
  ["putih", "neon", "loreng", "tembaga", "balap", "bening"],
  ["marmer", "karbon", "krom", "mutiara", "safir", "toksik"],
  ["emas", "es", "lahar", "sakura", "bayangan", "krom"],
  ["galaksi", "petir", "prisma", "bayangan", "lahar", "naga"],
];
const ARENA_OF = ["klasik", "klasik", "bening", "kayu", "baja"];

function mods(w: number, n: number): Mods {
  const m: Mods = {};
  if (w === 1) { if (n % 2 === 0) m.depth = 2.6; else m.pocketW = 0.3; if (n === 6) { m.depth = 5.2; } }
  if (w === 2) { if (n === 3 || n === 6) m.extra = 1; if (n === 2) m.noPockets = true; if (n === 4) m.slick = 0.7; if (n === 5) m.pocketW = 0.32; }
  if (w === 3) { m.slick = n % 2 ? 0.8 : 1.2; if (n === 2 || n === 5) m.wind = 40; if (n === 4) m.extra = 1; if (n === 6) { m.extra = 2; m.depth = 5; } }
  if (w === 4) { if (n % 2 === 0) m.extra = n === 6 ? 2 : 1; if (n === 3) { m.wind = 55; m.pocketW = 0.32; } if (n === 5) m.slick = 1.25; m.target = n === 6 ? 4 : 3; }
  return m;
}

export const LEVELS: Level[] = [];
for (let w = 0; w < 5; w++) for (let n = 1; n <= 6; n++) {
  const i = w * 6 + n - 1, m = mods(w, n);
  const extraTypes: TopType[] = [], extraSkins: string[] = [];
  for (let k = 0; k < (m.extra || 0); k++) { extraTypes.push(TYPES[(w + k + 2) % 5][(n + k) % 6]); extraSkins.push(SKINS[Math.max(0, w - 1)][(n + k * 2 + 1) % 6]); }
  const lv: Level = {
    id: `${w + 1}-${n}`, world: w, n, opp: "", avatar: AV[i], skill: Math.min(0.98, 0.08 + i * 0.031),
    type: TYPES[w][n - 1], skin: SKINS[w][n - 1], extraTypes, extraSkins, mods: m, coins: 50 + i * 10, note: "", arenaSkin: ARENA_OF[w],
  };
  Object.defineProperty(lv, "opp", { get: () => aiName(i), enumerable: true });
  Object.defineProperty(lv, "note", { get: () => levelNote(m), enumerable: true });
  LEVELS.push(lv);
}
function levelNote(m: Mods) {
  const notes: string[] = [];
  if (m.extra) notes.push(t("n_extra", { n: m.extra + 2 }));
  if (m.depth && m.depth < 4) notes.push(t("n_shallow"));
  if (m.depth && m.depth > 4) notes.push(t("n_deep"));
  if (m.noPockets) notes.push(t("n_nopocket"));
  if (m.pocketW) notes.push(t("n_wide"));
  if (m.slick && m.slick < 1) notes.push(t("n_slick"));
  if (m.slick && m.slick > 1) notes.push(t("n_grip"));
  if (m.wind) notes.push(t("n_wind"));
  if (m.target && m.target !== 3) notes.push(t("n_target", { n: m.target }));
  return notes.join(" · ") || t("n_std");
}
export function levelArena(m: Mods): Arena {
  return { ...ARENA_STD, depth: m.depth ?? ARENA_STD.depth, pockets: !m.noPockets, pocketW: m.pocketW ?? ARENA_STD.pocketW, slick: m.slick ?? 1, wind: m.wind };
}
export const levelById = (id: string) => LEVELS.find((l) => l.id === id);
export function unlocked(id: string, stars: Record<string, number>) {
  const i = LEVELS.findIndex((l) => l.id === id);
  return i <= 0 || (stars[LEVELS[i - 1].id] || 0) > 0;
}
