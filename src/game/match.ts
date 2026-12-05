/* Jalannya pertandingan adu gasing.
   Ronde: Bidik (pilih posisi & gaya luncur) → Hitung mundur 3-2-1 → LUNCUR! (tarik tali: usap ke bawah)
   → Bertarung → Hasil ronde. Poin: Keluar Arena = 2, Putaran Habis = 1, Keputusan juri (waktu habis) = 1.
   Yang pertama mencapai target poin menang.
   Online: tuan rumah menjalankan fisika & mengirim ringkasan keadaan 20×/dtk; tamu mengirim bidikan,
   tarikan, dan jurus. Main Bareng: 2 orang di 1 HP (pemain 2 di sisi atas layar). */
import { Engine, ARENA_R, angDiff, pack, unpack, type Arena, type TopType, type Ev, type Launch } from "./engine";
import { View, PLAYER_COLORS, type Quality } from "./render";
import { skinById, type Custom } from "./skins";
import * as audio from "./audio";
import { t } from "../i18n";

export type Player = { name: string; kind: "human" | "ai" | "remote"; av: string; u?: string; rating?: number; skin: string; custom?: Custom; type: TopType; model?: string; skill?: number };
export type Mode = "career" | "local" | "practice" | "daily" | "online";
export type MatchConfig = {
  mode: Mode; players: Player[]; seed: number; arena: Arena; arenaSkin: string; quality: Quality; target: number; hints: boolean; camAssist?: boolean;
  me?: number; send?: (t: string, d?: unknown, reliable?: boolean) => void;
  gauntlet?: { types: TopType[]; skins: string[]; skills: number[]; models: string[] };
};
export type Phase = "load" | "aim" | "count" | "battle" | "round" | "over";
export type Finish = "out" | "spin" | "judge" | "draw";
export type TopHud = { w: number; w0: number; state: string; gauge: number; sp: number; launched: boolean };
export type Hud = {
  phase: Phase; round: number; scores: number[]; tops: TopHud[]; count: number; aimLeft: number; battleT: number;
  ready: boolean[]; aim: { ang: number; style: 0 | 1 | 2 }[]; banner: { text: string; sub: string; color: string; k: number } | null;
  launchFb: { who: number; power: number; perfect: boolean; foul: boolean; k: number } | null;
  winner: number; reason: string; kos: number; spinTime: number; gone: number[]; hint: string;
  stats: PStat[];
};
export type PStat = { outs: number; spins: number; perfect: number; launches: number; roundsWon: number; roundsLost: number; hits: number; best: number };

const AIM_T = 12, COUNT_T = 3, LAUNCH_WIN = 2.4, ROUND_T = 50, ROUND_END_T = 2.8;
export const MAX_AIM = 1.25; // radian dari posisi awal

export class Match {
  view: View;
  e!: Engine;
  phase: Phase = "load";
  round = 0;
  scores: number[];
  timer = 0;
  count = 3;
  aim: { ang: number; style: 0 | 1 | 2 }[];
  base: number[];
  ready: boolean[];
  launched: boolean[];
  pending: (Launch | null)[];
  aiPlan: { i: number; at: number; L: Launch }[] = [];
  private settle = 0;
  banner: Hud["banner"] = null;
  launchFb: Hud["launchFb"] = null;
  winner = -1; reason = "";
  kos = 0; spinTime = 0;
  gone: number[] = [];
  stats: PStat[];
  paused = false;
  onToast: ((m: string, warn?: boolean) => void) | null = null;
  onOver: ((h: Hud) => void) | null = null;
  onEmote: ((who: number, e: string) => void) | null = null;
  private raf = 0;
  private hudT = 0;
  private sendT = 0;
  private gauntIdx = 1;
  private gauntWait = -1;
  private net: { e: Engine; t: number } | null = null;
  private ptr = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private dragCam: { x: number; y: number; yaw: number; pitch: number } | null = null;
  private dragAim = false;
  private aimSent = 0;
  private resizeObs: ResizeObserver;
  private roundEndAt = 0;
  private aiSpecialT: number[] = [];

  constructor(public canvas: HTMLCanvasElement, public cfg: MatchConfig, private setHud: (h: Hud) => void) {
    const n = cfg.mode === "daily" ? 1 + (cfg.gauntlet?.types.length || 0) : cfg.players.length;
    this.view = new View(canvas, cfg.quality, cfg.arena, cfg.arenaSkin);
    this.scores = cfg.players.map(() => 0);
    this.stats = cfg.players.map(() => ({ outs: 0, spins: 0, perfect: 0, launches: 0, roundsWon: 0, roundsLost: 0, hits: 0, best: 0 }));
    // posisi awal: pemain 0 di bawah layar, lainnya dibagi rata (Main Bareng: pemain 2 di atas)
    const np = cfg.players.length;
    this.base = cfg.players.map((_, i) => Math.PI / 2 + (i * Math.PI * 2) / np);
    if (cfg.mode === "online" && cfg.me != null) {
      // tiap pemain melihat dirinya di bawah layar
      this.base = cfg.players.map((_, i) => Math.PI / 2 + (i * Math.PI * 2) / np);
    }
    this.aim = cfg.players.map((p, i) => ({ ang: this.base[i], style: (p.type === "attack" ? 1 : p.type === "stamina" ? 2 : 0) as 0 | 1 | 2 }));
    this.ready = cfg.players.map(() => false);
    this.launched = new Array(n).fill(false);
    this.pending = new Array(n).fill(null);
    this.aiSpecialT = new Array(n).fill(0);
    this.resizeObs = new ResizeObserver(() => this.view.resize());
    this.resizeObs.observe(canvas);
    this.bindInput();
  }

  get me() { return this.cfg.me ?? 0; }
  /** detik sejak LUNCUR! (0 sebelum bertarung) */
  get battleT() { return this.phase === "battle" || this.phase === "round" ? ROUND_T - this.timer : 0; }
  get authority() { return this.cfg.mode !== "online" || this.me === 0; }
  get humans() { return this.cfg.players.map((p, i) => (p.kind === "human" ? i : -1)).filter((i) => i >= 0); }

  /** tipe & model semua gasing (Tantangan Harian: pemain + penantang) */
  private roster() {
    const p0 = this.cfg.players[0];
    if (this.cfg.mode === "daily") {
      const g = this.cfg.gauntlet!;
      return { types: [p0.type, ...g.types], models: [p0.model || "lebah", ...g.models], skins: [skinById(p0.skin, p0.custom), ...g.skins.map((s) => skinById(s))] };
    }
    return { types: this.cfg.players.map((p) => p.type), models: this.cfg.players.map((p) => p.model || "lebah"), skins: this.cfg.players.map((p) => skinById(p.skin, p.custom)) };
  }
  async start() {
    const R = this.roster();
    this.e = new Engine(R.types, this.cfg.arena, this.cfg.seed, R.models);
    if (!this.authority) this.net = { e: new Engine(R.types, this.cfg.arena, this.cfg.seed, R.models), t: 0 };
    await this.view.addTops(R.skins, R.models, R.types);
    // kamera: pemain sendiri di bawah layar
    const myAng = this.base[this.me];
    this.view.cam.yaw = myAng - Math.PI / 2; this.view.cam.pitch = 1.25; this.view.cam.dist = this.view.fitDist() * 1.25;
    this.resetCamera();
    const loop = () => { this.raf = requestAnimationFrame(loop); this.frame(); };
    loop();
    // tab/aplikasi di latar belakang: requestAnimationFrame berhenti. Di online, logika tetap jalan pelan
    // (tanpa menggambar) supaya pemain lain tidak ikut membeku.
    this.bgIv = window.setInterval(() => { if (this.cfg.mode === "online" && performance.now() - this.lastFrame > 150) this.frame(true); }, 60);
    if (this.authority) this.newRound();
  }

  /* ================= alur ronde ================= */
  private newRound() {
    this.round++;
    const R = this.roster();
    this.e = new Engine(R.types, this.cfg.arena, this.cfg.seed + this.round * 7919, R.models);
    this.launched.fill(false); this.pending.fill(null); this.ready.fill(false); this.aiPlan = [];
    this.gauntIdx = 1; this.gauntWait = -1;
    this.cfg.players.forEach((p, i) => { if (p.kind === "ai") this.ready[i] = true; });
    // AI: pilih posisi & gaya
    const r = Math.random;
    this.cfg.players.forEach((p, i) => {
      if (p.kind !== "ai") return;
      const st: 0 | 1 | 2 = p.type === "attack" ? (r() < 0.75 ? 1 : 0) : p.type === "stamina" ? (r() < 0.7 ? 2 : 0) : p.type === "defense" ? (r() < 0.6 ? 0 : 2) : ((r() * 3) | 0) as 0 | 1 | 2;
      this.aim[i] = { ang: this.base[i] + (r() - 0.5) * 1.4, style: st };
    });
    if (this.cfg.camAssist && this.round > 1) this.resetCamera();
    this.phase = "aim"; this.timer = this.cfg.mode === "practice" || this.cfg.mode === "daily" ? 60 : this.cfg.mode === "local" ? 10 : AIM_T;
    this.banner = { text: this.cfg.mode === "practice" ? t("practice") : this.cfg.mode === "daily" ? t("dailyTitle") : t("roundN", { n: this.round }), sub: this.cfg.mode === "local" || this.cfg.mode === "practice" || this.cfg.mode === "daily" ? "" : t("aimHint"), color: "#ffd48c", k: Date.now() };
    this.broadcastPhase();
    this.pushHud(true);
  }

  /** pemain menekan Siap (bidikan dikunci) */
  setReady(i: number, v = true) {
    if (this.phase !== "aim") return;
    if (!this.authority) { if (i === this.me) { this.ready[i] = v; this.cfg.send?.("rdy", { r: v, a: this.aim[i] }); this.pushHud(true); } return; }
    this.ready[i] = v; this.pushHud(true);
    if (this.cfg.mode === "online") this.broadcastPhase();
  }
  /** ganti model & tipe gasing saat bidik (sebelum Siap) */
  setLoadout(i: number, type: TopType | null, model: string | null, fromNet = false) {
    const p = this.cfg.players[i];
    if (!p || this.phase !== "aim" || (this.ready[i] && !fromNet)) return;
    if (type) { p.type = type; this.aim[i].style = type === "attack" ? 1 : type === "stamina" ? 2 : 0; }
    if (model) p.model = model;
    const R = this.roster();
    const fresh = new Engine(R.types, this.cfg.arena, this.cfg.seed + this.round * 7919, R.models);
    this.e = fresh;
    if (this.net) this.net.e = new Engine(R.types, this.cfg.arena, this.cfg.seed, R.models);
    void this.view.replaceTop(i, R.skins[i], R.models[i], R.types[i]);
    if (!fromNet && this.cfg.mode === "online" && (i === this.me)) this.cfg.send?.("lo", { ty: p.type, mo: p.model || "lebah" });
    this.pushHud(true);
  }
  setAim(i: number, ang: number | null, style?: 0 | 1 | 2) {
    if (this.phase !== "aim" || this.ready[i]) return;
    const a = this.aim[i];
    if (ang != null) { const d = Math.max(-MAX_AIM, Math.min(MAX_AIM, angDiff(ang, this.base[i]))); a.ang = this.base[i] + d; }
    if (style != null) a.style = style;
    if (!this.authority && i === this.me && performance.now() - this.aimSent > 150) { this.aimSent = performance.now(); this.cfg.send?.("aim", a, false); }
    this.pushHud(true);
  }

  private beginCount() {
    this.phase = "count"; this.timer = COUNT_T; this.count = 3;
    this.banner = null;
    audio.sfx.count();
    this.broadcastPhase();
    this.pushHud(true);
  }

  /** pemain menarik tali: power 0..1 dari kecepatan usapan */
  pull(i: number, power: number) {
    if (this.launched[i] || this.pending[i]) return;
    if (this.phase !== "count" && this.phase !== "battle") return;
    const foul = this.phase === "count";
    const L: Launch = { ang: this.aim[i].ang, style: this.aim[i].style, power, foul };
    if (!this.authority) {
      if (i !== this.me) return;
      this.pending[i] = L; this.cfg.send?.("ln", { p: power, f: foul });
      this.launchFeedback(i, power, foul);
      audio.rip(power); audio.vibrate(30);
      return;
    }
    if (foul) { this.pending[i] = L; this.launchFeedback(i, power, true); audio.rip(power); return; }
    this.doLaunch(i, L);
  }
  private launchFeedback(i: number, power: number, foul: boolean) {
    this.launchFb = { who: i, power, perfect: !foul && power >= 0.93, foul, k: Date.now() };
    if (foul && (i === this.me || this.cfg.mode === "local")) this.onToast?.(t("foul"), true);
    this.pushHud(true);
  }
  private doLaunch(i: number, L: Launch) {
    if (this.launched[i]) return;
    this.launched[i] = true;
    this.e.launch(i, L);
    const st = this.stats[i]; if (st) { st.launches++; if (!L.foul && L.power >= 0.93) st.perfect++; }
    if (this.cfg.players[i]?.kind !== "remote" || this.authority) { if (!L.foul) this.launchFeedback(i, L.power, false); }
    audio.rip(L.power);
    if (i === this.me || this.cfg.mode === "local") audio.vibrate(35);
  }

  private startBattle() {
    this.phase = "battle"; this.timer = ROUND_T;
    audio.sfx.go();
    this.banner = { text: t("go"), sub: "", color: "#ffffff", k: Date.now() };
    // tarikan terlalu cepat diluncurkan saat GO
    this.pending.forEach((L, i) => { if (L) this.doLaunch(i, L); });
    // AI menarik tali dengan jeda & kekuatan sesuai kecermatan
    this.cfg.players.forEach((p, i) => {
      if (p.kind !== "ai") return;
      const sk = p.skill ?? 0.5, r = Math.random;
      const power = Math.max(0.3, Math.min(1, 0.4 + sk * 0.56 + (r() - 0.5) * (0.3 - sk * 0.22)));
      const delay = 0.08 + (1 - sk) * 0.45 + r() * 0.25;
      const foul = r() < (1 - sk) * 0.08;
      this.aiPlan.push({ i, at: foul ? 0 : delay, L: { ang: this.aim[i].ang, style: this.aim[i].style, power, foul } });
    });
    if (this.cfg.mode === "daily") {
      // lawan pertama tantangan harian
      this.gauntWait = 0.6;
    }
    this.broadcastPhase();
    this.pushHud(true);
  }

  private endRound(winner: number, kind: Finish) {
    this.phase = "round"; this.timer = ROUND_END_T; this.roundEndAt = this.e.time;
    const pts = kind === "out" ? 2 : kind === "draw" ? 0 : 1;
    if (winner >= 0 && this.cfg.mode !== "practice" && this.cfg.mode !== "daily") {
      this.scores[winner] += pts;
      this.stats[winner].roundsWon++;
      if (kind === "out") this.stats[winner].outs++; else if (kind === "spin") this.stats[winner].spins++;
      this.stats.forEach((s, i) => { if (i !== winner) s.roundsLost++; });
    }
    const name = winner >= 0 ? this.cfg.players[winner]?.name || "?" : "";
    const txt = kind === "out" ? t("fin_out") : kind === "spin" ? t("fin_spin") : kind === "judge" ? t("fin_judge") : t("fin_draw");
    this.banner = { text: txt, sub: winner >= 0 ? t("ptsTo", { n: name, p: pts }) : t("noPoints"), color: kind === "out" ? "#ff8a5c" : kind === "draw" ? "#cfd6e0" : "#8fe3a0", k: Date.now() };
    if (winner >= 0) { audio.sfx.point(); const sk = skinById(this.cfg.players[winner].skin, this.cfg.players[winner].custom); if (sk.fx.win) this.view.winPillar(winner, this.e); }
    const done = this.scores.some((s) => s >= this.cfg.target);
    if (done) this.winner = this.scores.indexOf(Math.max(...this.scores));
    if (this.cfg.mode === "online" && this.authority) this.cfg.send?.("rd", { w: winner, k: kind, s: this.scores, st: this.stats });
    this.pushHud(true);
  }

  private finish(reason: string) {
    if (this.phase === "over") return;
    this.phase = "over"; this.reason = reason;
    audio.stopHum();
    if (this.cfg.mode === "online" && this.authority) this.cfg.send?.("ov", { w: this.winner, r: reason, s: this.scores, st: this.stats, ko: this.kos });
    this.pushHud(true);
    window.setTimeout(() => this.onOver?.(this.hud()), reason === "left" || reason === "resign" ? 200 : 900);
  }

  /* ================= per bingkai ================= */
  private lastFrame = performance.now();
  private bgIv = 0;
  private frame(bg = false) {
    const now = performance.now();
    const dt = bg ? Math.min(0.1, (now - this.lastFrame) / 1000) : this.view.render();
    this.lastFrame = now;
    if (this.phase === "load") return;
    const run = !this.paused || this.cfg.mode === "online";
    if (run) this.tick(dt);
    if (this.e && !bg) {
      this.view.sync(this.e, run ? dt : 0, this.cfg.players.length > 1);
      // penanda bidikan saat fase bidik
      const who = this.cfg.mode === "local" ? [0, 1] : [this.me];
      for (const i of who) {
        const a = this.aim[i];
        if (this.phase === "aim" && a) this.view.setGhost(i, true, a.ang, a.style, ARENA_R * (a.style === 2 ? 0.5 : a.style === 1 ? 0.62 : 0.7), PLAYER_COLORS[i % 4]);
        else this.view.setGhost(i, false);
      }
      const spins = this.e.tops.filter((t) => t.state === "spin").map((t) => t.w);
      if (this.phase === "battle" || this.phase === "round") audio.spinHum(spins); else audio.stopHum();
    }
    this.hudT += dt;
    if (this.hudT > 0.07) { this.hudT = 0; this.pushHud(); }
  }

  private tick(dt: number) {
    const A = this.authority;
    if (this.phase === "aim") {
      this.timer -= dt;
      if (A) {
        const allReady = this.cfg.players.every((p, i) => this.ready[i] || p.kind === "ai" || this.gone.includes(i));
        if (allReady || this.timer <= 0) this.beginCount();
      }
      return;
    }
    if (this.phase === "count") {
      this.timer -= dt;
      const c = Math.ceil(this.timer);
      if (c !== this.count && c > 0) { this.count = c; audio.sfx.count(); }
      if (A && this.timer <= 0) this.startBattle();
      if (!A && this.timer <= 0) { this.count = 0; }
      return;
    }
    if (this.phase === "battle" || this.phase === "round") {
      if (A) {
        this.timer -= this.phase === "battle" ? dt : 0;
        // AI menarik tali
        const bt = ROUND_T - this.timer;
        for (const p of this.aiPlan) if (!this.launched[p.i] && bt >= p.at) this.doLaunch(p.i, p.L);
        // tarikan manusia tidak datang: luncurkan lemah otomatis
        if (bt > LAUNCH_WIN) this.cfg.players.forEach((p, i) => { if (!this.launched[i] && !this.gone.includes(i)) this.doLaunch(i, { ang: this.aim[i].ang, style: this.aim[i].style, power: 0.32, foul: false }); });
        this.gauntlet(dt);
        this.aiSpecials(dt);
        this.e.update(dt);
        this.handleEvents(this.e.events); this.e.events = [];
        if (this.phase === "battle") this.checkRound();
        else { this.timer -= 0; if (this.e.time - this.roundEndAt > ROUND_END_T) { if (this.winner >= 0) this.finish("score"); else this.newRound(); } }
        if (this.cfg.mode === "online") { this.sendT += dt; if (this.sendT > 0.05) { this.sendT = 0; this.cfg.send?.("st", { p: pack(this.e), r: this.round, tl: Math.round(this.timer * 10) }, false); } }
      } else this.followNet(dt);
      const me = this.e.tops[this.me];
      if (me && me.state === "spin") this.spinTime = Math.max(this.spinTime, me.t);
    }
  }

  private checkRound() {
    const tops = this.e.tops;
    if (this.cfg.mode === "practice") {
      const t0 = tops[0];
      if (this.launched[0] && t0.state !== "spin" && t0.state !== "wait") { this.spinTime = t0.t; this.stats[0].best = t0.t; this.finish("practice"); }
      return;
    }
    if (this.cfg.mode === "daily") {
      const t0 = tops[0];
      if (this.launched[0] && t0.state !== "spin" && t0.state !== "wait") this.finish("daily");
      return;
    }
    const n = this.cfg.players.length;
    const bt = ROUND_T - this.timer;
    if (bt < LAUNCH_WIN + 0.2 && !this.launched.slice(0, n).every((x, i) => x || this.gone.includes(i))) return;
    const alive = tops.slice(0, n).map((t, i) => (t.state === "spin" ? i : -1)).filter((i) => i >= 0);
    if (alive.length <= 1) {
      // tunggu sebentar: dua gasing bisa berhenti hampir bersamaan
      if (!this.settle) { this.settle = this.e.time; return; }
      if (this.e.time - this.settle < 0.35) return;
      this.settle = 0;
      if (alive.length === 0) { this.endRound(-1, "draw"); return; }
      const w = alive[0];
      // jenis selesai = cara gasing terakhir tersingkir
      const lastOut = tops.slice(0, n).filter((t) => t.i !== w).reduce<{ k: Finish; age: number }>((acc, t) => {
        const age = t.state === "out" ? t.outT : t.downT;
        return age < acc.age ? { k: t.state === "out" ? "out" : "spin", age } : acc;
      }, { k: "spin", age: 1e9 });
      this.endRound(w, lastOut.k);
      return;
    }
    this.settle = 0;
    if (this.timer <= 0) {
      const best = alive.reduce((a, b) => (tops[b].w > tops[a].w ? b : a), alive[0]);
      const second = alive.filter((i) => i !== best).reduce((a, b) => Math.max(a, tops[b].w), 0);
      this.endRound(tops[best].w - second < 8 ? -1 : best, tops[best].w - second < 8 ? "draw" : "judge");
    }
  }

  private gauntlet(dt: number) {
    if (this.cfg.mode !== "daily" || this.phase !== "battle") return;
    const tops = this.e.tops;
    const cur = tops[this.gauntIdx];
    if (this.gauntWait >= 0) {
      this.gauntWait -= dt;
      if (this.gauntWait < 0 && cur) {
        const g = this.cfg.gauntlet!, k = this.gauntIdx - 1, sk = g.skills[k] ?? 0.5;
        const mine = tops[0], ang = Math.atan2(mine.z, mine.x) + Math.PI + (Math.random() - 0.5);
        this.doLaunch(this.gauntIdx, { ang, style: g.types[k] === "attack" ? 1 : g.types[k] === "stamina" ? 2 : 0, power: 0.55 + sk * 0.45 });
        this.banner = { text: t("waveN", { n: this.gauntIdx }), sub: "", color: "#ffb35c", k: Date.now() };
      }
      return;
    }
    if (cur && (cur.state === "down" || cur.state === "out")) {
      this.kos++; this.gauntIdx++;
      if (this.gauntIdx < tops.length) this.gauntWait = 1.1;
    }
  }

  private aiSpecials(dt: number) {
    const tops = this.e.tops;
    tops.forEach((t, i) => {
      const p = this.cfg.players[i];
      const isAi = (p && p.kind === "ai") || (this.cfg.mode === "daily" && i > 0);
      if (!isAi || t.state !== "spin" || t.gauge < 1) return;
      this.aiSpecialT[i] -= dt; if (this.aiSpecialT[i] > 0) return;
      this.aiSpecialT[i] = 0.4;
      const sk = p?.skill ?? this.cfg.gauntlet?.skills[i - 1] ?? 0.5;
      if (Math.random() > 0.3 + sk * 0.6) return;
      let use = false;
      const others = tops.filter((o) => o !== t && o.state === "spin");
      const near = others.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < 13);
      const r = Math.hypot(t.x, t.z);
      if (t.type === "attack") use = near;
      else if (t.type === "defense") use = near || r > ARENA_R * 0.75;
      else if (t.type === "stamina") use = t.w < 330;
      else use = t.w < 380 || r > ARENA_R * 0.72;
      if (use) this.e.special(i);
    });
  }

  /** jurus khusus pemain */
  special(i: number) {
    if (this.phase !== "battle" && this.phase !== "round") return;
    if (!this.authority) { if (i === this.me) this.cfg.send?.("sp", {}); return; }
    this.e.special(i);
  }

  private handleEvents(evs: Ev[]) {
    for (const ev of evs) {
      if (ev.k === "hit") {
        const sa = this.skinOf(ev.a), sb = this.skinOf(ev.b);
        const col = sa.tier >= sb.tier ? sa.fx.clash || "#ffd59a" : sb.fx.clash || "#ffd59a";
        this.view.burst("hit", ev.x, ev.z, ev.s, col);
        audio.clash(ev.s, this.pan(ev.x, ev.z));
        if (this.stats[ev.a]) this.stats[ev.a].hits++; if (this.stats[ev.b]) this.stats[ev.b].hits++;
        if ((ev.a === this.me || ev.b === this.me) && ev.s > 120) audio.vibrate(25);
      } else if (ev.k === "wall") { this.view.burst("wall", ev.x, ev.z, ev.s); audio.scrape(ev.s); }
      else if (ev.k === "out") { const tp = this.e.tops[ev.a]; this.view.burst("out", tp.x, tp.z, 200); audio.whoosh(); audio.vibrate(60); if (this.cfg.mode !== "practice") this.onToast?.(t("outBy", { n: this.nameOf(ev.a) })); }
      else if (ev.k === "down") { const tp = this.e.tops[ev.a]; this.view.burst("down", tp.x, tp.z, 0); audio.clatter(); }
      else if (ev.k === "launch") {
        const tp = this.e.tops[ev.a], sk = this.skinOf(ev.a);
        this.view.burst("launch", tp.x, tp.z, 0, sk.fx.glow || sk.fx.trail || "#ffffff", !!sk.fx.burst);
        if (ev.perfect && (ev.a === this.me || this.cfg.mode === "local")) this.onToast?.(t("perfect"));
      } else if (ev.k === "special") {
        const tp = this.e.tops[ev.a], sk = this.skinOf(ev.a);
        this.view.burst("special", tp.x, tp.z, 0, sk.fx.auraColor || sk.fx.glow || "#ffd48c");
        audio.sfx.special(); audio.whoosh(true);
        this.onToast?.(t("sp_used", { n: this.nameOf(ev.a), s: t("sp_" + tp.type) }));
      }
    }
    if (this.cfg.mode === "online" && this.authority) {
      const rel = evs.filter((e) => e.k !== "hit" && e.k !== "wall");
      if (rel.length) this.cfg.send?.("ev", rel);
      const hits = evs.filter((e) => e.k === "hit" || e.k === "wall").slice(0, 6);
      if (hits.length) this.cfg.send?.("hx", hits, false);
    }
  }
  private skinOf(i: number) {
    if (this.cfg.mode === "daily" && i > 0) return skinById(this.cfg.gauntlet!.skins[i - 1]);
    const p = this.cfg.players[i]; return skinById(p?.skin || "standar", p?.custom);
  }
  private nameOf(i: number) { if (this.cfg.mode === "daily" && i > 0) return t("challenger"); return this.cfg.players[i]?.name || "?"; }
  private pan(x: number, _z: number) { return Math.max(-1, Math.min(1, x / ARENA_R)); }

  /* ================= online ================= */
  private broadcastPhase() {
    if (this.cfg.mode !== "online" || !this.authority) return;
    this.cfg.send?.("ph", { ph: this.phase, r: this.round, s: this.scores, a: this.aim, rd: this.ready, tm: Math.round(this.timer * 1000) });
  }
  onNet(type: string, d: any, from: number) {
    if (this.authority) {
      // tuan rumah menerima dari tamu
      if (type === "aim" && d && this.phase === "aim" && !this.ready[from]) { const st = d.style === 1 ? 1 : d.style === 2 ? 2 : 0; this.setAim(from, Number(d.ang) || this.base[from], st); this.broadcastPhase(); }
      else if (type === "rdy") { if (d?.a) { const st = d.a.style === 1 ? 1 : d.a.style === 2 ? 2 : 0; this.ready[from] = false; this.setAim(from, Number(d.a.ang) || this.base[from], st); } this.setReady(from, !!d?.r); }
      else if (type === "ln") { const p = Math.max(0, Math.min(1, Number(d?.p) || 0)); this.pull(from, p); }
      else if (type === "sp") this.e.special(from);
      else if (type === "emo") this.onEmote?.(from, String(d?.e || "").slice(0, 4));
      else if (type === "lo") this.netLoadout(from, d);
      else if (type === "rs") this.resignOf(from);
      else if (type === "gone") this.playerGone(Number(d?.i));
      return;
    }
    // tamu menerima dari tuan rumah
    if (type === "ph" && d) {
      const ph = d.ph as Phase;
      if (d.r !== this.round) { this.round = d.r; this.launched.fill(false); this.pending.fill(null); this.net?.e.tops.forEach((t) => { t.state = "wait"; }); this.e.tops.forEach((t) => { t.state = "wait"; t.t = 0; t.w0 = 0; t.w = 0; }); this.view.tops.forEach((v) => v.trail?.reset()); }
      if (Array.isArray(d.s)) this.scores = d.s.slice(0, this.scores.length);
      if (Array.isArray(d.a)) d.a.forEach((a: any, i: number) => { if (i !== this.me || this.phase !== "aim") this.aim[i] = { ang: Number(a.ang) || 0, style: a.style === 1 ? 1 : a.style === 2 ? 2 : 0 }; });
      if (Array.isArray(d.rd)) d.rd.forEach((v: boolean, i: number) => { if (i !== this.me) this.ready[i] = !!v; });
      if (ph !== this.phase) {
        if (ph === "aim") { if (this.cfg.camAssist) this.resetCamera(); this.ready.fill(false); this.banner = { text: t("roundN", { n: this.round }), sub: t("aimHint"), color: "#ffd48c", k: Date.now() }; this.aim[this.me] = { ...this.aim[this.me], ang: this.base[this.me] }; }
        if (ph === "count") { this.count = 3; this.banner = null; audio.sfx.count(); }
        if (ph === "battle") { audio.sfx.go(); this.banner = { text: t("go"), sub: "", color: "#ffffff", k: Date.now() }; }
        this.phase = ph;
      }
      this.timer = (Number(d.tm) || 0) / 1000;
      this.pushHud(true);
      return;
    }
    if (type === "st" && d && this.net) { unpack(this.net.e, d.p); this.net.t = performance.now(); if (typeof d.tl === "number") this.timer = d.tl / 10; return; }
    if (type === "ev" && Array.isArray(d)) { this.syncNetNow(); this.handleEvents(d as Ev[]); for (const ev of d as Ev[]) if (ev.k === "launch") this.launched[ev.a] = true; return; }
    if (type === "hx" && Array.isArray(d)) { this.handleEvents(d as Ev[]); return; }
    if (type === "rd" && d) {
      if (Array.isArray(d.s)) this.scores = d.s; if (Array.isArray(d.st)) this.stats = d.st;
      const w = Number(d.w), k = d.k as Finish, pts = k === "out" ? 2 : k === "draw" ? 0 : 1;
      const txt = k === "out" ? t("fin_out") : k === "spin" ? t("fin_spin") : k === "judge" ? t("fin_judge") : t("fin_draw");
      this.banner = { text: txt, sub: w >= 0 ? t("ptsTo", { n: this.cfg.players[w]?.name || "?", p: pts }) : t("noPoints"), color: k === "out" ? "#ff8a5c" : k === "draw" ? "#cfd6e0" : "#8fe3a0", k: Date.now() };
      this.phase = "round";
      if (w >= 0) { audio.sfx.point(); const sk = this.skinOf(w); if (sk.fx.win) this.view.winPillar(w, this.e); }
      this.pushHud(true);
      return;
    }
    if (type === "ov" && d) {
      if (Array.isArray(d.s)) this.scores = d.s; if (Array.isArray(d.st)) this.stats = d.st;
      this.winner = Number(d.w); this.finish(String(d.r || "score"));
      return;
    }
    if (type === "emo") { this.onEmote?.(from, String(d?.e || "").slice(0, 4)); return; }
    if (type === "lo") { this.netLoadout(from, d); return; }
    if (type === "gone") { this.playerGone(Number(d?.i)); return; }
  }
  private netLoadout(from: number, d: any) {
    if (from === this.me || !this.cfg.players[from]) return;
    const ty = ["attack", "defense", "stamina", "balance"].includes(d?.ty) ? (d.ty as TopType) : null;
    const mo = typeof d?.mo === "string" ? d.mo.replace(/[^a-z]/g, "").slice(0, 12) : null;
    this.setLoadout(from, ty, mo, true);
  }
  private syncNetNow() { if (!this.net) return; for (let i = 0; i < this.e.tops.length; i++) { const a = this.e.tops[i], b = this.net.e.tops[i]; a.x = b.x; a.z = b.z; } }
  /** tamu: ikuti keadaan dari tuan rumah dengan perkiraan gerak + pelurusan halus */
  private followNet(dt: number) {
    if (!this.net) return;
    const k = 1 - Math.exp(-14 * dt);
    this.e.tops.forEach((a, i) => {
      const b = this.net!.e.tops[i];
      if (a.state !== b.state) { if (b.state === "down") a.downT = 0; if (b.state === "out") a.outT = 0; if (b.state === "spin" && a.state === "wait") { a.x = b.x; a.z = b.z; a.t = 0; } }
      a.state = b.state;
      if (a.state === "out") { a.outT += dt; a.x += b.vx * dt; a.z += b.vz * dt; a.y = b.y; }
      else {
        a.x += a.vx * dt; a.z += a.vz * dt;
        a.x += (b.x - a.x) * k; a.z += (b.z - a.z) * k; a.vx = b.vx; a.vz = b.vz; a.y = b.y;
        if (a.state === "down") a.downT += dt;
      }
      a.w = b.w; a.gauge = b.gauge; a.sp = b.sp; a.scrape = b.scrape;
      a.tx += (b.tx - a.tx) * Math.min(1, k * 1.5); a.tz += (b.tz - a.tz) * Math.min(1, k * 1.5);
      if (a.state === "spin") { a.t += dt; a.spin += Math.min(a.w, 900) * 0.045 * dt; } else a.spin += a.w * 0.04 * dt;
      if (!a.w0 && a.w) a.w0 = a.w; if (a.w > a.w0) a.w0 = a.w;
    });
  }
  playerGone(i: number) {
    if (!(i >= 0) || this.gone.includes(i)) return;
    this.gone.push(i);
    this.onToast?.(t("playerLeft", { n: this.cfg.players[i]?.name || t("player") }));
    if (this.phase === "over") return;
    const left = this.cfg.players.map((_, k) => k).filter((k) => !this.gone.includes(k));
    if (left.length <= 1) { this.winner = left[0] ?? -1; this.finish("left"); return; }
    if (this.authority && this.e.tops[i]?.state === "spin") { this.e.tops[i].w = 0; }
  }
  private resignOf(i: number) {
    if (this.phase === "over") return;
    if (this.cfg.players.length <= 2) { this.winner = i === 0 ? 1 : 0; this.finish("resign"); return; }
    this.playerGone(i);
  }
  resign() {
    if (this.phase === "over") return;
    if (this.cfg.mode === "online" && !this.authority) { this.cfg.send?.("rs", {}); this.winner = this.me === 0 ? 1 : 0; this.finish("resign"); return; }
    if (this.cfg.mode === "practice" || this.cfg.mode === "daily") { this.finish(this.cfg.mode); return; }
    this.resignOf(this.me);
    if (this.cfg.mode === "online") this.cfg.send?.("ov", { w: this.winner, r: "resign", s: this.scores, st: this.stats });
  }

  /* ================= input ================= */
  private bindInput() {
    const c = this.canvas;
    c.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("pointercancel", this.onUp);
    c.addEventListener("wheel", this.onWheel, { passive: true });
  }
  private aimFromPointer(x: number, y: number) {
    const p = this.view.pickArena(x, y); if (!p) return;
    if (Math.hypot(p.x, p.z) < 3) return;
    this.setAim(this.me, Math.atan2(p.z, p.x));
  }
  private onDown = (e: PointerEvent) => {
    this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.ptr.size === 2) { const [a, b] = [...this.ptr.values()]; this.pinch = Math.hypot(a.x - b.x, a.y - b.y); this.dragCam = null; this.dragAim = false; return; }
    if (this.phase === "aim" && this.cfg.mode !== "local" && !this.ready[this.me]) { this.dragAim = true; this.aimFromPointer(e.clientX, e.clientY); return; }
    this.dragCam = { x: e.clientX, y: e.clientY, yaw: this.view.cam.yaw, pitch: this.view.cam.pitch };
  };
  private onMove = (e: PointerEvent) => {
    if (!this.ptr.has(e.pointerId)) return;
    this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.ptr.size === 2 && this.pinch) {
      const [a, b] = [...this.ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.view.cam.dist *= this.pinch / d; this.pinch = d; delete this.view.goal.dist; return;
    }
    if (this.dragAim) { this.aimFromPointer(e.clientX, e.clientY); return; }
    if (this.dragCam) {
      const dx = e.clientX - this.dragCam.x, dy = e.clientY - this.dragCam.y;
      this.view.cam.yaw = this.dragCam.yaw - dx * 0.008; this.view.cam.pitch = this.dragCam.pitch + dy * 0.006;
      delete this.view.goal.yaw; delete this.view.goal.pitch;
    }
  };
  private onUp = (e: PointerEvent) => { this.ptr.delete(e.pointerId); if (this.ptr.size < 2) this.pinch = 0; if (!this.ptr.size) { this.dragCam = null; this.dragAim = false; } };
  private onWheel = (e: WheelEvent) => { this.view.cam.dist *= 1 + Math.sign(e.deltaY) * 0.08; delete this.view.goal.dist; };
  resetCamera() { this.view.resetCamera(this.base[this.me] - Math.PI / 2, this.cfg.mode === "local" ? 1.42 : 0.98); }

  /* ================= HUD ================= */
  hud(): Hud {
    return {
      phase: this.phase, round: this.round, scores: [...this.scores],
      tops: this.e ? this.e.tops.map((t, i) => ({ w: Math.max(0, t.w), w0: t.w0 || 1, state: t.state, gauge: t.gauge, sp: t.sp, launched: this.launched[i] || t.state !== "wait" })) : [],
      count: this.phase === "count" ? Math.max(1, Math.ceil(this.timer)) : 0, aimLeft: this.phase === "aim" ? this.timer : 0, battleT: ROUND_T - this.timer,
      ready: [...this.ready], aim: this.aim.map((a) => ({ ...a })), banner: this.banner, launchFb: this.launchFb,
      winner: this.winner, reason: this.reason, kos: this.kos, spinTime: this.e?.tops[this.me]?.state === "spin" ? this.e.tops[this.me].t : this.spinTime, gone: [...this.gone],
      hint: this.hint(), stats: this.stats.map((s) => ({ ...s })),
    };
  }
  private hint() {
    if (!this.cfg.hints) return "";
    if (this.phase === "aim") return this.cfg.mode === "local" ? t("hAimLocal") : this.ready[this.me] ? t("hWait") : t("hAim");
    if (this.phase === "count") return t("hPull");
    if (this.phase === "battle") {
      if (!this.launched[this.me] && ROUND_T - this.timer < LAUNCH_WIN) return t("hPullNow");
      const me = this.e.tops[this.me];
      if (me && me.state === "spin" && me.gauge >= 1) return t("hSpecial");
    }
    return "";
  }
  private pushHud(force = false) { if (force || this.phase !== "load") this.setHud(this.hud()); }

  destroy() {
    cancelAnimationFrame(this.raf);
    clearInterval(this.bgIv);
    audio.stopHum();
    this.resizeObs.disconnect();
    const c = this.canvas;
    c.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("pointercancel", this.onUp);
    c.removeEventListener("wheel", this.onWheel);
    this.view.destroy();
  }
}

