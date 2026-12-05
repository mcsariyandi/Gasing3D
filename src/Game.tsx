import { useEffect, useRef, useState, type PointerEvent as RPE } from "react";
import { Match, type Hud, type MatchConfig, type Player } from "./game/match";
import { profile, save, reward, checkAch, elo, tierOf, todayKey } from "./game/store";
import { levelById, levelArena, LEVELS, LAYOUTS, type Level, type LayoutId } from "./game/levels";
import { ARENA_STD, TYPE_IDS, MODELS, type TopType } from "./game/engine";
import { social, postRank, seasonId, postDay } from "./game/social";
import type { Session, StartMsg } from "./game/online";
import { sfx, unlockAudio } from "./game/audio";
import { PLAYER_COLORS } from "./game/render";
import { SKINS, MODEL_INFO, TIER_COLORS, modelInfo } from "./game/skins";
import { ChatPanel, ChatPeek } from "./Chat";
import { SettingsBody } from "./SettingsPanel";
import { t } from "./i18n";
import { Avatar, Btn, Modal, Stars, Coins, TopLogo, Seg, cn } from "./ui";

export type GameReq =
  | { kind: "career"; level: string }
  | { kind: "local"; names: string[]; types: TopType[] }
  | { kind: "practice" }
  | { kind: "daily" }
  | { kind: "online"; start: StartMsg; me: number };

export function dailySeed(day = todayKey()) { let h = 2166136261; for (const c of day) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
/** lawan Tantangan Harian (sama untuk semua pemain hari ini) */
export function dailyGauntlet(day = todayKey()) {
  let s = dailySeed(day) || 1;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const types: TopType[] = [], skins: string[] = [], skills: number[] = [], models: string[] = [];
  const pool = SKINS.filter((k) => k.tier <= 3).map((k) => k.id);
  for (let i = 0; i < 12; i++) { types.push(TYPE_IDS[Math.floor(r() * 4)]); skins.push(pool[Math.floor(r() * pool.length)]); skills.push(Math.min(0.95, 0.25 + i * 0.06 + r() * 0.1)); models.push(MODELS[Math.min(MODELS.length - 1, Math.floor(r() * (2 + i * 0.5)))].id); }
  return { types, skins, skills, models };
}

type Result = { title: string; sub: string; win: boolean | null; coins: number; xp: number; stars?: number; prevStars?: number; rating?: number; levelUp?: number | null; ach: string[]; score?: string; best?: boolean };
const EMOTES = ["👍", "😅", "😱", "🔥", "👏", "😂", "🙏", "😤"];
export const TYPE_ICON: Record<TopType, string> = { attack: "⚔️", defense: "🛡️", stamina: "🌀", balance: "⚖️" };
const STYLE_ICON = ["⬆️", "↪️", "🪶"];
const rpm = (w: number) => Math.round((w * 60) / (2 * Math.PI) / 10) * 10;

export default function Game({ req, session, onExit, onNext, onLobby, toast }: { req: GameReq; session: Session | null; onExit: () => void; onNext: (r: GameReq) => void; onLobby?: () => void; toast: (m: string, warn?: boolean) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const match = useRef<Match | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [target, setTarget] = useState(3);
  const [paused, setPaused] = useState(false);
  const [pauseTab, setPauseTab] = useState<"menu" | "settings">("menu");
  const [chatOpen, setChatOpen] = useState(false);
  const [, force] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [emote, setEmote] = useState<{ who: number; e: string; k: number } | null>(null);
  const [emoOpen, setEmoOpen] = useState(false);
  const [lost, setLost] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const level: Level | undefined = req.kind === "career" ? levelById(req.level) : undefined;
  const me = req.kind === "online" ? req.me : 0;

  useEffect(() => {
    const c = canvas.current!;
    const set = profile.settings;
    const eq = profile.equip;
    const meP: Player = { name: profile.name || t("you"), kind: "human", av: profile.av, u: social.me, rating: profile.rating, skin: eq.skin, custom: profile.custom, type: eq.type, model: eq.model };
    let cfg: MatchConfig;
    const base = { quality: set.quality, hints: set.hints, camAssist: set.camAssist, arena: ARENA_STD, arenaSkin: eq.arena, target: 3 };
    if (req.kind === "career") {
      const L = levelById(req.level)!;
      const ps: Player[] = [meP, { name: L.opp, kind: "ai", av: "emo:" + L.avatar, skill: L.skill, skin: L.skin, type: L.type, model: L.model }];
      L.extraTypes.forEach((ty, k) => ps.push({ name: t("rivalN", { n: k + 2 }), kind: "ai", av: "emo:" + ["🦊", "🐺"][k % 2], skill: Math.max(0.1, L.skill - 0.1), skin: L.extraSkins[k], type: ty, model: L.extraModels[k] }));
      cfg = { ...base, mode: "career", players: ps, seed: (Math.random() * 1e9) | 0, arena: levelArena(L), arenaSkin: L.arenaSkin, target: L.mods.target || 3 };
    } else if (req.kind === "local") {
      const avs = ["🌀", "🔥"];
      cfg = { ...base, mode: "local", players: req.names.map((n, i) => ({ name: n, kind: "human", av: i === 0 ? profile.av : "emo:" + avs[i], skin: i === 0 ? eq.skin : SKINS[(SKINS.findIndex((s) => s.id === eq.skin) + 3) % 8].id, custom: i === 0 ? profile.custom : undefined, type: req.types[i] || "balance", model: i === 0 ? eq.model : "lebah" })), seed: (Math.random() * 1e9) | 0 };
    } else if (req.kind === "practice") {
      cfg = { ...base, mode: "practice", players: [meP], seed: (Math.random() * 1e9) | 0, target: 1 };
    } else if (req.kind === "daily") {
      cfg = { ...base, mode: "daily", players: [meP], seed: dailySeed(), target: 1, gauntlet: dailyGauntlet() };
    } else {
      const s = req.start;
      const players = s.players.map((o, i): Player => i === req.me ? meP : { name: o.name, kind: "remote", av: o.av, u: o.u, rating: o.r, skin: o.set, custom: o.cu || undefined, type: (o.ty as TopType) || "balance", model: o.mo || "lebah" });
      cfg = { ...base, mode: "online", players, seed: s.seed, arena: LAYOUTS[(s.layout as LayoutId) || "standar"] || ARENA_STD, arenaSkin: s.arena, target: s.target || 3, me: req.me, send: (t, d, r) => session?.send(t, d, r) };
    }
    setPlayers(cfg.players); setTarget(cfg.target);
    const m = new Match(c, cfg, setHud);
    match.current = m;
    m.onToast = (t, w) => toast(t, w);
    m.onEmote = (who, e) => setEmote({ who, e, k: Date.now() });
    m.onOver = (h) => setResult(finish(h, cfg));
    if (session) session.handler = (t, d, from) => m.onNet(t, d, from);
    social.setStatus("play", req.kind);
    m.start().then(() => setLoading(false)).catch((e) => { console.error(e); toast(t("load3dFail", { e: e?.message || e })); });
    (window as any).__gameBack = () => { setPaused((p) => !p); return true; };
    (window as any).__match = m;
    return () => { m.destroy(); match.current = null; if (session) session.handler = null; social.setStatus("on"); (window as any).__gameBack = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (match.current) match.current.paused = paused && !result; if (!paused) setPauseTab("menu"); }, [paused, result]);
  useEffect(() => (session ? session.listenChat(() => force((n) => n + 1)) : undefined), [session]);
  const openChat = (v: boolean) => { setChatOpen(v); if (v) { setEmoOpen(false); if (session) session.unread = 0; } };
  useEffect(() => {
    if (!session) return;
    const iv = window.setInterval(() => setLost(session.lostNames()), 1000);
    return () => clearInterval(iv);
  }, [session]);

  function finish(h: Hud, cfg: MatchConfig): Result {
    const st = profile.stats, my = h.stats[me] || { outs: 0, spins: 0, perfect: 0, launches: 0, roundsWon: 0, roundsLost: 0, hits: 0, best: 0 };
    const ach: string[] = [];
    if (cfg.mode !== "local") { st.launches += my.launches; st.perfect += my.perfect; st.outs += my.outs; st.spins += my.spins; st.hits += my.hits; st.roundsWon += my.roundsWon; }
    else { st.launches += my.launches; }
    let r: Result;
    if (cfg.mode === "practice") {
      const sec = Math.round(h.spinTime * 10) / 10;
      st.games++;
      const best = sec > st.bestSpin; if (best) st.bestSpin = sec;
      const coins = Math.min(12, Math.round(sec * 0.25)), xp = Math.round(sec * 1.2 + 5);
      const lv = reward(xp, coins);
      r = { title: t("spinSec", { n: sec.toFixed(1) }), sub: best ? t("newRecord") : t("recordSec", { n: st.bestSpin.toFixed(1) }), win: null, coins, xp, levelUp: lv, ach, score: sec.toFixed(1), best };
    } else if (cfg.mode === "daily") {
      const ko = h.kos;
      st.games++;
      const k = todayKey(), dayBest = ko > (profile.daily.best[k] || 0);
      if (dayBest) { profile.daily.best[k] = ko; if (profile.name) postDay(k, profile.name, ko); }
      st.bestKo = Math.max(st.bestKo, ko);
      const coins = 5 + ko * 6, xp = 15 + ko * 10;
      const lv = reward(xp, coins);
      r = { title: t("koN", { n: ko }), sub: dayBest ? t("dayRecord") : t("tryAgainScore"), win: null, coins, xp, levelUp: lv, ach, score: String(ko), best: dayBest };
    } else if (cfg.mode === "local") {
      st.games++;
      const lv = reward(20, 3);
      const w = cfg.players[h.winner];
      r = { title: w ? t("winsN", { n: w.name }) : t("draw"), sub: h.scores.join(" – "), win: null, coins: 3, xp: 20, levelUp: lv, ach };
    } else if (cfg.mode === "career") {
      const L = level!;
      const win = h.winner === 0;
      st.games++;
      if (win) { st.wins++; st.aiWins++; } else st.losses++;
      const prev = profile.stars[L.id] || 0;
      let stars = 0;
      if (win) stars = 1 + (my.outs > 0 ? 1 : 0) + (my.roundsLost === 0 ? 1 : 0);
      if (stars > prev) profile.stars[L.id] = stars;
      const coins = win ? L.coins + (prev === 0 ? L.coins : 0) + (stars > prev ? (stars - prev) * 10 : 0) : 3;
      const xp = win ? 60 + L.world * 15 : 15;
      const lv = reward(xp, coins);
      r = { title: win ? t("youWin") : t("youLose"), sub: h.reason === "resign" ? t("r_resign") : h.scores.join(" – "), win, coins, xp, stars, prevStars: prev, levelUp: lv, ach };
    } else {
      const win = h.winner === me;
      st.games++; st.pvpGames++;
      if (win) { st.wins++; st.pvpWins++; } else st.losses++;
      const others = cfg.players.filter((_, i) => i !== me);
      let rating: number | undefined;
      if (req.kind === "online" && req.start.ranked) {
        const n = cfg.players.length, wP = cfg.players[h.winner];
        const d = win ? Math.round(others.reduce((a, o) => a + elo(profile.rating, o.rating || 1000, true), 0) / Math.max(1, n - 1))
          : Math.round(elo(profile.rating, wP?.rating || 1000, false) / Math.max(1, n - 1)) * (n > 2 ? 1 : 1);
        profile.rating = Math.max(0, profile.rating + d);
        profile.bestRating = Math.max(profile.bestRating, profile.rating);
        if (win) profile.ranked.w++; else profile.ranked.l++;
        rating = d;
        social.setRating(profile.rating);
        if (profile.name) postRank(seasonId(), { n: profile.name, r: profile.rating, w: profile.ranked.w, l: profile.ranked.l });
      }
      const coins = win ? 22 + 8 * (cfg.players.length - 1) : 5, xp = win ? 60 + 20 * (cfg.players.length - 1) : 25;
      const lv = reward(xp, coins);
      const sub = h.reason === "left" ? (cfg.players.length > 2 ? t("othersLeft") : t("oppLeft")) : h.reason === "resign" ? (win ? t("resigned", { n: others[0]?.name || t("opponent") }) : t("r_resign")) : h.scores.join(" – ");
      r = { title: win ? t("youWin") : t("youLose"), sub, win, coins, xp, rating, levelUp: lv, ach };
    }
    save();
    for (const a of checkAch()) ach.push(`${a.name} (+${a.coins})`);
    if (r.win) sfx.win(); else if (r.win === false) sfx.lose(); else sfx.coin();
    return r;
  }

  const m = match.current;
  const exit = () => { if (session) session.close(); onExit(); };
  const nextLevel = level ? LEVELS[LEVELS.findIndex((l) => l.id === level.id) + 1] : undefined;
  const local = req.kind === "local";
  const solo = req.kind === "practice" || req.kind === "daily";
  const phase = hud?.phase;

  return (
    <div className="fixed inset-0 bg-ink select-none">
      <canvas ref={canvas} className="game" />
      <div className="fixed inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 90% 75% at 50% 48%, transparent 60%, rgba(4,6,10,0.55) 100%)" }} />
      {loading && <div className="fixed inset-0 grid place-items-center pointer-events-none"><div className="text-mute animate-pulse">{t("loadingArena")}</div></div>}

      {/* bar atas: pemain, poin, meter putaran */}
      {!local ? (
        <div className="fixed left-0 right-0 top-0 pt-[max(env(safe-area-inset-top),10px)] px-3 flex items-start gap-2 pointer-events-none">
          <button className="glass pointer-events-auto rounded-2xl w-11 h-11 grid place-items-center text-lg shrink-0" onClick={() => { sfx.click(); setPaused(true); }}>⏸</button>
          <div className="flex-1 flex flex-wrap gap-1.5 justify-center">
            {solo && hud ? <SoloBar hud={hud} daily={req.kind === "daily"} />
              : players.map((p, i) => <PlayerChip key={i} p={p} i={i} hud={hud} target={target} n={players.length} emote={emote && emote.who === i ? emote : null} />)}
          </div>
        </div>
      ) : (
        <button className="glass fixed left-2 top-1/2 -translate-y-1/2 pointer-events-auto rounded-2xl w-11 h-11 grid place-items-center text-lg z-40" onClick={() => { sfx.click(); setPaused(true); }}>⏸</button>
      )}

      {lost.length > 0 && phase !== "over" && <div className="fixed top-28 left-1/2 -translate-x-1/2 glass rounded-full px-4 py-2 text-sm text-bad text-center max-w-[90vw]">{t("lostConn", { n: lost.join(", ") })}</div>}

      {/* spanduk tengah: ronde, hitung mundur, hasil ronde */}
      {hud && <CenterBanner hud={hud} local={local} />}

      {/* panel bawah sesuai fase */}
      {hud && m && phase !== "over" && (
        local ? (
          <>
            <PlayerPanel m={m} hud={hud} i={0} local players={players} target={target} />
            <PlayerPanel m={m} hud={hud} i={1} local players={players} target={target} flip />
          </>
        ) : (
          <PlayerPanel m={m} hud={hud} i={me} players={players} />
        )
      )}

      {/* tombol samping */}
      {!local && (
        <div className="fixed right-3 top-[calc(max(env(safe-area-inset-top),10px)+64px)] flex flex-col gap-2 pointer-events-auto">
          <button className="glass rounded-2xl w-11 h-11 text-lg" title={t("resetCam")} onClick={() => { sfx.click(); m?.resetCamera(); }}>🎥</button>
          {req.kind === "online" && session && (
            <div className="relative">
              <button aria-label={t("chatBtn")} className={cn("glass rounded-2xl w-11 h-11 text-xl", chatOpen && "border-honey/70")} onClick={() => { sfx.click(); openChat(!chatOpen); }}>💬</button>
              {session.unread > 0 && !chatOpen && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#e8553a] text-white text-[11px] font-bold grid place-items-center">{Math.min(9, session.unread)}</span>}
            </div>
          )}
          {req.kind === "online" && (
            <div className="relative">
              <button className="glass rounded-2xl w-11 h-11 text-xl" onClick={() => { sfx.click(); setEmoOpen((v) => !v); setChatOpen(false); }}>😊</button>
              {emoOpen && (
                <div className="glass absolute top-0 right-14 rounded-2xl p-2 grid grid-cols-4 gap-1 w-52 pop">
                  {EMOTES.map((e) => <button key={e} className="text-2xl h-11 rounded-xl hover:bg-white/10" onClick={() => { session?.send("emo", { e }); setEmote({ who: me, e, k: Date.now() }); setEmoOpen(false); }}>{e}</button>)}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {session && req.kind === "online" && !chatOpen && <div className="fixed left-3 top-[calc(max(env(safe-area-inset-top),10px)+118px)] pointer-events-auto"><ChatPeek s={session} onOpen={() => openChat(true)} /></div>}
      {chatOpen && session && req.kind === "online" && !result && (
        <div className="fixed left-3 right-3 top-[calc(max(env(safe-area-inset-top),10px)+64px)] z-40 panel rounded-2xl p-3 pop max-w-md">
          <ChatPanel s={session} toast={(x) => toast(x)} onClose={() => openChat(false)} maxH={150} />
        </div>
      )}

      {paused && !result && (
        <Modal title={t("pause")} onClose={() => setPaused(false)}>
          <div className="mb-3"><Seg value={pauseTab} set={(v) => { sfx.click(); setPauseTab(v); }} opts={[["menu", t("tabGame")], ["settings", "⚙️ " + t("settings")]]} /></div>
          {req.kind === "online" && <div className="text-[11px] text-honey-hi/90 mb-2">⏱ {t("onlineNoPause")}</div>}
          {pauseTab === "settings" ? (
            <div>
              <SettingsBody inGame toast={(x) => toast(x)} onApply={(st) => { if (m) { m.cfg.hints = st.hints; m.cfg.camAssist = st.camAssist; } }} />
              <Btn kind="honey" className="w-full mt-4" onClick={() => setPaused(false)}>{t("resume")}</Btn>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Btn kind="honey" onClick={() => setPaused(false)}>{t("resume")}</Btn>
              <Btn onClick={() => { m?.resetCamera(); setPaused(false); }}>{t("resetCam")}</Btn>
              <div className="text-xs text-mute mt-1 leading-relaxed">{t("controlsHelp")}</div>
              <div className="text-xs text-cream/85 leading-relaxed rounded-xl bg-honey/10 border border-honey/30 px-3 py-2">🏆 <b>{t("rulesTitle")}:</b> {t("rulesText", { n: target })}</div>
              {req.kind === "online" || req.kind === "career" ? (
                <Btn kind="danger" onClick={() => { setPaused(false); m?.resign(); }}>{t("resign")}</Btn>
              ) : (
                <Btn kind="danger" onClick={() => { setPaused(false); if (solo && hud && hud.phase === "battle") m?.resign(); else exit(); }}>{t("endGame")}</Btn>
              )}
              {req.kind !== "online" && <Btn kind="ghost" onClick={exit}>{t("exitMenu")}</Btn>}
            </div>
          )}
        </Modal>
      )}

      {result && (
        <Modal>
          <div className="text-center">
            <div className="text-5xl mb-2 float flex justify-center">{result.win ? "🏆" : result.best ? "🎉" : <TopLogo size={68} />}</div>
            <h2 className={cn("font-display text-3xl", result.win ? "title-wood" : "text-cream")}>{result.title}</h2>
            <p className="text-mute mt-1">{result.sub}</p>
            {result.stars != null && result.win && level && (
              <div className="mt-3">
                <Stars n={result.stars} size={30} />
                <div className="text-[11px] text-mute mt-1 leading-relaxed">{t("starsRule")}</div>
              </div>
            )}
            <div className="flex justify-center gap-4 mt-4 text-sm">
              <Coins n={result.coins} />
              <span className="text-ok font-semibold">+{result.xp} XP</span>
              {result.rating != null && <span className={result.rating >= 0 ? "text-ok font-semibold" : "text-bad font-semibold"}>{result.rating >= 0 ? "+" : ""}{result.rating} {t("rating")}</span>}
            </div>
            {result.rating != null && <div className="text-xs text-mute mt-1">{t("ratingTier", { r: profile.rating, t: tierOf(profile.rating).name })}</div>}
            {result.levelUp && <div className="mt-3 text-honey-hi font-semibold">{t("levelUp", { n: result.levelUp })}</div>}
            {result.ach.map((a) => <div key={a} className="mt-2 text-sm text-ok">{t("achGot", { a })}</div>)}
            <div className="flex flex-col gap-2 mt-5">
              {req.kind === "career" && result.win && nextLevel && <Btn kind="honey" onClick={() => onNext({ kind: "career", level: nextLevel.id })}>{t("nextLevel")}</Btn>}
              {req.kind === "online" ? (
                req.start.ranked ? null : <Btn kind="honey" disabled={!!session?.hostGone} onClick={() => onLobby?.()}>{t("backLobby")}</Btn>
              ) : (
                <Btn kind={req.kind === "career" && result.win && nextLevel ? "wood" : "honey"} onClick={() => onNext(req)}>{req.kind === "career" && !result.win ? t("tryAgain") : t("playAgain")}</Btn>
              )}
              <Btn kind="ghost" onClick={exit}>{t("mainMenu")}</Btn>
            </div>
            {req.kind === "online" && session && !session.hostGone && <div className="mt-4 text-left"><ChatPanel s={session} toast={(x) => toast(x)} maxH={110} /></div>}
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ================= potongan HUD ================= */
function PlayerChip({ p, i, hud, target, n, emote }: { p: Player; i: number; hud: Hud | null; target: number; n: number; emote: { e: string; k: number } | null }) {
  const tp = hud?.tops[i];
  const frac = tp && tp.launched ? Math.max(0, Math.min(1, tp.w / Math.max(1, tp.w0))) : 0;
  const dead = tp && (tp.state === "down" || tp.state === "out");
  const pts = hud?.scores[i] || 0;
  const col = PLAYER_COLORS[i % 4];
  return (
    <div className={cn("glass rounded-2xl pl-1 pr-2.5 py-1 flex items-center gap-2 relative transition", n > 2 ? "min-w-[44%]" : "min-w-[46%]", hud?.gone.includes(i) && "opacity-40 grayscale")} style={{ borderColor: col + "66" }}>
      <div className="relative"><Avatar av={p.av} size={n > 2 ? 30 : 34} ring={col} /><span className="absolute -bottom-1 -right-1 text-[13px]">{TYPE_ICON[p.type]}</span></div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <div className="text-[13px] font-semibold truncate max-w-[90px]" style={{ color: col }}>{p.name}</div>
          <div className="flex gap-0.5 ml-auto">{Array.from({ length: target }, (_, k) => <span key={k} className={cn("w-2 h-2 rounded-full", k < pts ? "bg-honey shadow-[0_0_6px_#f0b45a]" : "bg-white/15")} />)}</div>
        </div>
        <div className="flex items-center gap-1.5 mt-1">
          <div className="h-1.5 flex-1 rounded-full bg-black/45 overflow-hidden">
            <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${frac * 100}%`, background: dead ? "#6b6f78" : frac < 0.3 ? "#f08a7a" : frac < 0.55 ? "#f0c060" : "#8fd3a0" }} />
          </div>
          <span className="text-[10px] text-mute w-12 text-right tabular-nums">{dead ? (tp!.state === "out" ? t("st_outShort") : t("st_downShort")) : tp?.launched ? rpm(tp.w) + " rpm" : "—"}</span>
        </div>
      </div>
      {emote && <div key={emote.k} className="emote absolute -bottom-9 left-1/2 -translate-x-1/2 text-3xl">{emote.e}</div>}
    </div>
  );
}

function SoloBar({ hud, daily }: { hud: Hud; daily: boolean }) {
  const tp = hud.tops[0];
  const frac = tp && tp.launched ? Math.max(0, Math.min(1, tp.w / Math.max(1, tp.w0))) : 0;
  return (
    <div className="glass rounded-2xl px-3 py-1.5 flex items-center gap-3 min-w-[70%]">
      <div className="text-center leading-none">
        <div className="text-xl font-bold text-honey-hi tabular-nums">{daily ? hud.kos : hud.spinTime.toFixed(1)}</div>
        <div className="text-[9px] text-mute uppercase tracking-wider mt-0.5">{daily ? "KO" : t("seconds")}</div>
      </div>
      <div className="flex-1">
        <div className="h-2 rounded-full bg-black/45 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${frac * 100}%`, background: frac < 0.3 ? "#f08a7a" : frac < 0.55 ? "#f0c060" : "#8fd3a0" }} /></div>
        <div className="text-[10px] text-mute mt-1 tabular-nums">{tp?.launched ? rpm(tp.w) + " rpm" : t("notLaunched")}</div>
      </div>
    </div>
  );
}

function CenterBanner({ hud, local }: { hud: Hud; local: boolean }) {
  void local;
  const [show, setShow] = useState<Hud["banner"]>(null);
  useEffect(() => {
    if (!hud.banner) return;
    setShow(hud.banner);
    const tm = window.setTimeout(() => setShow((s) => (s && s.k === hud.banner!.k ? null : s)), hud.banner.text === t("go") ? 900 : 2300);
    return () => clearTimeout(tm);
  }, [hud.banner?.k]); // eslint-disable-line react-hooks/exhaustive-deps
  const count = hud.phase === "count" ? hud.count : 0;
  return (
    <div className={cn("fixed inset-x-0 -translate-y-1/2 flex flex-col items-center pointer-events-none z-20", local ? "top-1/2" : "top-[34%]")}>
      {count > 0 && <div key={count} className="countpop font-display text-[96px] leading-none text-white drop-shadow-[0_6px_20px_rgba(0,0,0,0.7)]">{count}</div>}
      {!count && show && (
        <div key={show.k} className={cn("bannerpop text-center px-6", local && "py-2")}>
          <div className="font-display text-[44px] leading-none font-bold drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]" style={{ color: show.color }}>{show.text}</div>
          {show.sub && <div className="mt-2 text-sm text-cream/90 glass inline-block rounded-full px-3 py-1">{show.sub}</div>}
        </div>
      )}
    </div>
  );
}

/** panel bawah pemain: bidik → tali peluncur → jurus khusus */
function PlayerPanel({ m, hud, i, local, flip, players, target = 3 }: { m: Match; hud: Hud; i: number; local?: boolean; flip?: boolean; players: Player[]; target?: number }) {
  const p = players[i]; if (!p) return null;
  const tp = hud.tops[i];
  const launched = tp?.launched;
  const pos = flip ? "top-0 pt-[max(env(safe-area-inset-top),8px)] rotate-180" : "bottom-0 pb-[max(env(safe-area-inset-bottom),10px)]";
  return (
    <div className={cn("fixed left-0 right-0 px-3 flex flex-col items-center gap-2 pointer-events-none z-30", pos)}>
      {hud.hint && !local && <div className="glass rounded-full px-4 py-1.5 text-[13px] text-center text-cream/90">{hud.hint}</div>}
      {local && <div className="w-full max-w-[440px] flex"><PlayerChip p={p} i={i} hud={hud} target={target} n={2} emote={null} /></div>}
      {hud.phase === "aim" && <AimPanel m={m} hud={hud} i={i} p={p} local={local} />}
      {(hud.phase === "count" || (hud.phase === "battle" && !launched)) && <LaunchPad m={m} hud={hud} i={i} local={local} />}
      {(hud.phase === "battle" || hud.phase === "round") && launched && tp && tp.state === "spin" && <SpecialBtn m={m} i={i} type={p.type} gauge={tp.gauge} active={tp.sp > 0} />}
      {hud.launchFb && hud.launchFb.who === i && (hud.phase === "battle" || hud.phase === "count") && Date.now() - hud.launchFb.k < 2600 && <PowerFb fb={hud.launchFb} />}
    </div>
  );
}

function AimPanel({ m, hud, i, p, local }: { m: Match; hud: Hud; i: number; p: Player; local?: boolean }) {
  const a = hud.aim[i], ready = hud.ready[i];
  const styles: [0 | 1 | 2, string][] = [[0, t("st_straight")], [1, t("st_bank")], [2, t("st_soft")]];
  return (
    <div className="glass pointer-events-auto rounded-3xl p-3 w-full max-w-[440px] pop">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg">{TYPE_ICON[p.type]}</span>
        <div className="text-sm font-semibold flex-1">{local ? p.name : t("aimTitle")} <span className="text-mute font-normal">· {t("type_" + p.type)}</span></div>
        <span className="text-xs text-mute tabular-nums">{Math.ceil(hud.aimLeft)}s</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {styles.map(([s, l]) => (
          <button key={s} disabled={ready} onClick={() => { sfx.click(); m.setAim(i, null, s); }}
            className={cn("rounded-2xl py-2 px-1 text-center transition", a?.style === s ? "btn-honey" : "btn-wood", ready && "opacity-60")}>
            <div className="text-lg leading-none">{STYLE_ICON[s]}</div><div className="text-[12px] font-semibold mt-1">{l}</div>
          </button>
        ))}
      </div>
      <LoadoutRow m={m} i={i} p={p} ready={ready} local={local} />
      <div className="text-[11px] text-mute mt-2 leading-snug min-h-[28px]">{t("styled_" + (a?.style ?? 0))}{!local && " " + t("aimDrag")}</div>
      <Btn kind={ready ? "wood" : "honey"} className="w-full mt-2" onClick={() => { sfx.select(); m.setReady(i, !ready); }}>{ready ? t("readyWait") : t("readyBtn2")}</Btn>
    </div>
  );
}

/** pilih model & tipe langsung di panel bidik (pemain 1 = koleksi sendiri; pemain 2 Main Bareng = model yang sama) */
function LoadoutRow({ m, i, p, ready, local }: { m: Match; i: number; p: Player; ready: boolean; local?: boolean }) {
  const [open, setOpen] = useState(false);
  const models = MODEL_INFO.filter((x) => profile.owned.models.includes(x.id));
  const pick = (ty: TopType | null, mo: string | null) => {
    if (ready) return;
    sfx.select(); m.setLoadout(i, ty, mo);
    if (i === 0 || !local) { if (ty) profile.equip.type = ty; if (mo) profile.equip.model = mo; save(); }
  };
  return (
    <div className="mt-2">
      <button disabled={ready} onClick={() => { sfx.click(); setOpen((v) => !v); }} className={cn("w-full rounded-2xl btn-wood px-3 py-2 flex items-center gap-2 text-left", ready && "opacity-60")}>
        <span className="text-lg">{TYPE_ICON[p.type]}</span>
        <div className="flex-1 min-w-0 text-[12px] leading-tight"><div className="font-semibold truncate">{modelInfo(p.model || "lebah").name} · {t("type_" + p.type)}</div><div className="text-mute text-[11px]">{t("changeTop")}</div></div>
        <span className="text-mute">{open ? "▴" : "▾"}</span>
      </button>
      {open && !ready && (
        <div className="mt-2 fade">
          <div className="grid grid-cols-4 gap-1.5">
            {TYPE_IDS.map((ty) => (
              <button key={ty} onClick={() => pick(ty, null)} className={cn("rounded-xl py-1.5 text-center", p.type === ty ? "btn-honey text-[#2a1606]" : "btn-wood")}>
                <div className="text-lg leading-none">{TYPE_ICON[ty]}</div><div className="text-[10px] font-semibold mt-0.5">{t("type_" + ty)}</div>
              </button>
            ))}
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-1.5 pb-0.5">
            {models.map((x) => (
              <button key={x.id} onClick={() => pick(null, x.id)} className={cn("shrink-0 rounded-xl px-3 py-1.5 text-[11px] font-semibold", (p.model || "lebah") === x.id ? "btn-honey text-[#2a1606]" : "btn-wood")} style={(p.model || "lebah") === x.id ? undefined : { color: TIER_COLORS[x.tier] }}>{x.name}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** peluncur: tekan & tahan untuk mengisi tenaga, lepas tepat saat LUNCUR! */
const CHARGE_MS = 850;
function LaunchPad({ m, hud, i }: { m: Match; hud: Hud; i: number; local?: boolean }) {
  const start = useRef<number | null>(null);
  const [charge, setCharge] = useState(0);
  const [done, setDone] = useState(false);
  const go = hud.phase === "battle";
  // animasi meter selama ditahan + lepas otomatis kalau ditahan terlalu lama setelah LUNCUR!
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (start.current == null) return;
      setCharge(Math.min(1, (performance.now() - start.current) / CHARGE_MS));
      if (m.phase === "battle" && m.battleT > 1.9) release();
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const press = (e: RPE<HTMLDivElement>) => {
    if (done) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    unlockAudio(); sfx.click();
    start.current = performance.now(); setCharge(0);
  };
  function release() {
    if (start.current == null || done) return;
    const c = Math.min(1, (performance.now() - start.current) / CHARGE_MS);
    start.current = null;
    // lepas terlambat setelah LUNCUR! sedikit mengurangi tenaga
    const late = m.phase === "battle" ? m.battleT : 0;
    const k = late <= 0.55 ? 1 : Math.max(0.82, 1 - (late - 0.55) * 0.14);
    const power = Math.max(0.3, c * k);
    setDone(true); setCharge(0);
    m.pull(i, power);
  }
  const full = charge >= 1;
  return (
    <div className="pointer-events-auto w-full max-w-[440px] select-none touch-none" onPointerDown={press} onPointerUp={release} onPointerCancel={release} onContextMenu={(e) => e.preventDefault()}>
      <div className={cn("glass rounded-3xl p-3 flex items-center gap-3 transition", go && !done && "border-honey/80 pulse-ring", start.current != null && "scale-[0.98]")}>
        <div className="relative w-14 h-[118px] rounded-2xl bg-black/45 overflow-hidden shrink-0 border border-white/10">
          <div className="absolute inset-x-0 bottom-0 transition-none" style={{ height: `${charge * 100}%`, background: full ? "linear-gradient(0deg,#f0b45a,#fff1cc)" : "linear-gradient(0deg,#3f7fd9,#8fd3ff)", boxShadow: full ? "0 0 18px #ffd48c" : undefined }} />
          <div className="absolute inset-0 grid place-items-center text-[11px] font-bold text-white drop-shadow">{done ? "✓" : full ? "MAX" : `${Math.round(charge * 100)}%`}</div>
        </div>
        <div className="flex-1">
          <div className={cn("font-display text-2xl leading-none", go || full ? "text-honey-hi" : "text-cream/80")}>
            {done ? t("pulled") : start.current != null ? (go ? t("releaseNow") : full ? t("holdFull") : t("charging")) : go ? t("pullNow") : t("getReady")}
          </div>
          <div className="text-[12px] text-mute mt-1.5 leading-snug">{t("pullHelp")}</div>
        </div>
      </div>
    </div>
  );
}

function PowerFb({ fb }: { fb: NonNullable<Hud["launchFb"]> }) {
  return (
    <div key={fb.k} className="fade glass rounded-full px-4 py-1.5 text-sm font-semibold" style={{ color: fb.foul ? "#f08a7a" : fb.perfect ? "#ffd48c" : "#cfe8ff" }}>
      {fb.foul ? t("foulShort") : fb.perfect ? t("perfectN", { n: Math.round(fb.power * 100) }) : t("powerN", { n: Math.round(fb.power * 100) })}
    </div>
  );
}

function SpecialBtn({ m, i, type, gauge, active }: { m: Match; i: number; type: TopType; gauge: number; active: boolean }) {
  const full = gauge >= 1;
  return (
    <button className={cn("pointer-events-auto relative w-[86px] h-[86px] rounded-full grid place-items-center transition", full ? "btn-honey pulse-ring scale-105" : "glass", active && "brightness-125")}
      onClick={() => { if (full) { m.special(i); } else sfx.error(); }}>
      <svg className="absolute inset-0" viewBox="0 0 86 86"><circle cx="43" cy="43" r="39" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="5" /><circle cx="43" cy="43" r="39" fill="none" stroke={full ? "#fff4d6" : "#f0b45a"} strokeWidth="5" strokeDasharray={`${gauge * 245} 245`} transform="rotate(-90 43 43)" strokeLinecap="round" /></svg>
      <div className="text-center leading-none relative">
        <div className="text-2xl">{TYPE_ICON[type]}</div>
        <div className={cn("text-[10px] font-bold mt-1", full ? "text-[#2a1606]" : "text-cream/80")}>{t("sp_" + type)}</div>
      </div>
    </button>
  );
}
