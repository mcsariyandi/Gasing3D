import { t, setLang, setPlayerName, detectLang, isLang, type Lang } from "../i18n";
/* Progres pemain di HP: nickname, XP/level, koin, rating, statistik, bintang level, koleksi skin & arena,
   tipe gasing, cat kustom, pencapaian, pengaturan. */
import type { Quality } from "./render";
import type { TopType } from "./engine";
import { CUSTOM_DEFAULT, SKINS, type Custom } from "./skins";

export const APP = "adugasing";
const KEY = APP + ".profile";

export type Settings = { quality: Quality; sfx: number; music: number; musicSrc: "chill" | "lounge" | "acoustic" | "mine"; vibrate: boolean; camAssist: boolean; hints: boolean; lang: Lang };
export type Stats = { games: number; wins: number; losses: number; launches: number; perfect: number; outs: number; spins: number; hits: number; roundsWon: number; bestSpin: number; bestKo: number; aiWins: number; pvpWins: number; pvpGames: number };
export type Profile = {
  name: string; since: number; xp: number; coins: number;
  rating: number; ranked: { w: number; l: number }; bestRating: number;
  stats: Stats;
  stars: Record<string, number>;
  owned: { skins: string[]; arenas: string[]; models: string[] };
  equip: { skin: string; arena: string; type: TopType; model: string };
  custom: Custom;
  ach: Record<string, number>;
  daily: { last: string; streak: number; best: Record<string, number> };
  av: string; bio: string; cc: string;
  settings: Settings;
};

const defQuality = (): Quality => {
  try {
    const mem = (navigator as any).deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
    return mem <= 2 || cores <= 4 ? "low" : mem <= 4 ? "med" : "high";
  } catch { return "med"; }
};

function fresh(): Profile {
  return {
    name: "", since: Date.now(), xp: 0, coins: 200, rating: 1000, ranked: { w: 0, l: 0 }, bestRating: 1000,
    stats: { games: 0, wins: 0, losses: 0, launches: 0, perfect: 0, outs: 0, spins: 0, hits: 0, roundsWon: 0, bestSpin: 0, bestKo: 0, aiWins: 0, pvpWins: 0, pvpGames: 0 },
    stars: {}, owned: { skins: ["standar"], arenas: ["klasik"], models: ["lebah"] }, equip: { skin: "standar", arena: "klasik", type: "balance", model: "lebah" }, custom: { ...CUSTOM_DEFAULT }, ach: {},
    daily: { last: "", streak: 0, best: {} }, av: "", bio: "", cc: "",
    settings: { quality: defQuality(), sfx: 0.9, music: 0.35, musicSrc: "chill", vibrate: true, camAssist: true, hints: true, lang: detectLang() },
  };
}

function load(): Profile {
  const d = fresh();
  try {
    const o = JSON.parse(localStorage.getItem(KEY) || "null");
    if (o && typeof o === "object") {
      return {
        ...d, ...o,
        ranked: { ...d.ranked, ...(o.ranked || {}) }, stats: { ...d.stats, ...(o.stats || {}) },
        owned: { skins: Array.isArray(o.owned?.skins) ? o.owned.skins : d.owned.skins, arenas: Array.isArray(o.owned?.arenas) ? o.owned.arenas : d.owned.arenas, models: Array.isArray(o.owned?.models) ? o.owned.models : d.owned.models },
        equip: { ...d.equip, ...(o.equip || {}) }, custom: { ...d.custom, ...(o.custom || {}) }, daily: { ...d.daily, ...(o.daily || {}), best: { ...(o.daily?.best || {}) } },
        settings: { ...d.settings, ...(o.settings || {}) }, stars: { ...(o.stars || {}) }, ach: { ...(o.ach || {}) },
      };
    }
  } catch { /* data rusak: mulai baru */ }
  return d;
}

export const profile: Profile = load();
if (!isLang(profile.settings.lang)) profile.settings.lang = detectLang();
setLang(profile.settings.lang); setPlayerName(profile.name);
const subs = new Set<() => void>();
export function onChange(f: () => void) { subs.add(f); return () => { subs.delete(f); }; }
export function save() {
  setLang(profile.settings.lang); setPlayerName(profile.name);
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* penuh */ }
  subs.forEach((f) => { try { f(); } catch { /* abaikan */ } });
}

/* ---- level & XP ---- */
export function levelInfo(xp = profile.xp) {
  let lv = 1, need = 120, cur = xp;
  while (cur >= need) { cur -= need; lv++; need = Math.round(120 + (lv - 1) * 60); }
  return { lv, cur, need };
}
/** tambah XP & koin; mengembalikan level baru bila naik level */
export function reward(xp: number, coins: number): number | null {
  const before = levelInfo().lv;
  profile.xp += Math.max(0, Math.round(xp));
  profile.coins += Math.max(0, Math.round(coins));
  const after = levelInfo().lv;
  if (after > before) profile.coins += 40 * (after - before);
  save();
  return after > before ? after : null;
}

/* ---- rating (main cepat) ---- */
export const TIERS = ([
  { min: 0, color: "#c98a55" },
  { min: 1100, color: "#c9d1d9" },
  { min: 1250, color: "#f2c94c" },
  { min: 1400, color: "#7fd6d0" },
  { min: 1600, color: "#9ab8ff" },
] as { min: number; color: string; name?: string }[]).map((x, i) => Object.defineProperty(x, "name", { get: () => t("tier" + i), enumerable: true }) as { min: number; color: string; readonly name: string });
export const tierOf = (r: number) => [...TIERS].reverse().find((t) => r >= t.min)!;
export function elo(mine: number, opp: number, win: boolean, k = 32) {
  const e = 1 / (1 + Math.pow(10, (opp - mine) / 400));
  return Math.round(k * ((win ? 1 : 0) - e));
}

/* ---- tantangan harian & hadiah login ---- */
export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const DAILY_REWARD = [20, 25, 30, 40, 50, 60, 100];
/** hadiah login harian: null bila sudah diambil hari ini */
export function checkDaily(): { day: number; coins: number } | null {
  const t = todayKey();
  if (profile.daily.last === t) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const streak = profile.daily.last === todayKey(y) ? profile.daily.streak + 1 : 1;
  return { day: ((streak - 1) % 7) + 1, coins: DAILY_REWARD[(streak - 1) % 7] };
}
export function claimDaily() {
  const d = checkDaily(); if (!d) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  profile.daily.streak = profile.daily.last === todayKey(y) ? profile.daily.streak + 1 : 1;
  profile.daily.last = todayKey();
  profile.coins += d.coins;
  save();
  return d;
}

/* ---- pencapaian ---- */
export const ACHIEVEMENTS = ([
  { id: "first_launch", coins: 20 },
  { id: "first_win", coins: 40 },
  { id: "perfect10", coins: 100 },
  { id: "outs10", coins: 120 },
  { id: "outs100", coins: 600 },
  { id: "hits500", coins: 200 },
  { id: "spin40", coins: 150 },
  { id: "ko5", coins: 200 },
  { id: "pvp1", coins: 60 },
  { id: "pvp10", coins: 250 },
  { id: "world2", coins: 80 },
  { id: "world5", coins: 800 },
  { id: "stars60", coins: 400 },
  { id: "gold", coins: 250 },
  { id: "collector", coins: 200 },
  { id: "legend", coins: 300 },
  { id: "models4", coins: 250 },
] as { id: string; coins: number }[]).map((a) => ({ ...a, get name() { return t("ach_" + a.id); }, get desc() { return t("achd_" + a.id); } }));
/** periksa pencapaian; kembalikan yang baru terbuka */
export function checkAch(): typeof ACHIEVEMENTS {
  const s = profile.stats, got: typeof ACHIEVEMENTS = [];
  const stars = Object.values(profile.stars).reduce((a, b) => a + b, 0);
  const tierOwned = (min: number) => profile.owned.skins.some((id) => (SKINS.find((k) => k.id === id)?.tier ?? 0) >= min);
  const ok: Record<string, boolean> = {
    first_launch: s.launches >= 1, first_win: s.wins >= 1, perfect10: s.perfect >= 10, outs10: s.outs >= 10, outs100: s.outs >= 100, hits500: s.hits >= 500,
    spin40: s.bestSpin >= 40, ko5: s.bestKo >= 5, pvp1: s.pvpWins >= 1, pvp10: s.pvpWins >= 10,
    world2: (profile.stars["1-6"] || 0) > 0, world5: (profile.stars["5-6"] || 0) > 0, stars60: stars >= 60,
    gold: profile.bestRating >= 1250, collector: profile.owned.skins.length >= 8, legend: tierOwned(3), models4: profile.owned.models.length >= 4,
  };
  for (const a of ACHIEVEMENTS) if (ok[a.id] && !profile.ach[a.id]) { profile.ach[a.id] = Date.now(); profile.coins += a.coins; got.push(a); }
  if (got.length) save();
  return got;
}
