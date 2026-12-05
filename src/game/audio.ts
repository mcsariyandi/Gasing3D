/* Suara prosedural (tanpa file): dengung gasing, benturan logam, tarikan tali peluncur, nada UI, dan musik latar. */
import { Music } from "./music";
let ctx: AudioContext | null = null;
let musicGain: GainNode | null = null;
export const music = new Music();
if (typeof window !== "undefined") (window as any).__music = music;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let rub: { src: AudioBufferSourceNode; gain: GainNode; filt: BiquadFilterNode } | null = null;
export const audioSettings = { sfx: 0.9, music: 0.35, vibrate: true };
/** volume musik 0..1 (0 = mati) */
export function setMusicVolume(v: number) {
  audioSettings.music = v;
  if (musicGain && ctx) musicGain.gain.setTargetAtTime(v * 1.4, ctx.currentTime, 0.1);
  music.setVolume(v);
}

function ac() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = audioSettings.music * 1.4; musicGain.connect(ctx.destination);
      music.attach(ctx, musicGain);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { return null; }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
export function unlockAudio() { ac(); }

let lastKnock = 0, knocks = 0;
/** ketukan kayu: v = kekuatan benturan (cm/dtk), pan -1..1 */
export function knock(v: number, pan = 0) {
  const c = ac(); if (!c || !master || audioSettings.sfx <= 0) return;
  const now = c.currentTime;
  if (now - lastKnock > 0.05) knocks = 0;
  if (++knocks > 6) return; // batasi saat menara roboh
  lastKnock = now;
  const vol = Math.min(1, Math.pow(v / 160, 0.8)) * audioSettings.sfx * 0.9;
  if (vol < 0.02) return;
  const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(master);
  // badan suara: dua mode resonansi kayu
  const f0 = 520 + Math.random() * 420;
  for (const [f, a, d] of [[f0, 0.55, 0.07], [f0 * 2.7, 0.25, 0.035]] as const) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(vol * a, now); g.gain.exponentialRampToValueAtTime(0.0005, now + d);
    o.connect(g); g.connect(p); o.start(now); o.stop(now + d + 0.02);
  }
  // klik serat
  const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();
  n.buffer = noiseBuf; nf.type = "bandpass"; nf.frequency.value = 2400 + Math.random() * 1500; nf.Q.value = 1.4;
  ng.gain.setValueAtTime(vol * 0.7, now); ng.gain.exponentialRampToValueAtTime(0.0005, now + 0.03);
  n.connect(nf); nf.connect(ng); ng.connect(p); n.start(now, Math.random() * 1.2, 0.05);
}

/** benturan gasing: denting logam + plastik. v = kekuatan pukulan */
let lastClash = 0;
export function clash(v: number, pan = 0) {
  const c = ac(); if (!c || !master || audioSettings.sfx <= 0) return;
  const now = c.currentTime;
  if (now - lastClash < 0.035) return; lastClash = now;
  const vol = Math.min(1, Math.pow(v / 220, 0.7)) * audioSettings.sfx * 0.85;
  if (vol < 0.03) return;
  const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(master);
  const f0 = 1900 + Math.random() * 900;
  for (const [f, a, d] of [[f0, 0.35, 0.22], [f0 * 1.52, 0.22, 0.16], [f0 * 2.31, 0.14, 0.1], [420 + Math.random() * 120, 0.4, 0.05]] as const) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(vol * a, now); g.gain.exponentialRampToValueAtTime(0.0004, now + d);
    o.connect(g); g.connect(p); o.start(now); o.stop(now + d + 0.02);
  }
  const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();
  n.buffer = noiseBuf; nf.type = "highpass"; nf.frequency.value = 3200;
  ng.gain.setValueAtTime(vol * 0.9, now); ng.gain.exponentialRampToValueAtTime(0.0004, now + 0.06);
  n.connect(nf); nf.connect(ng); ng.connect(p); n.start(now, Math.random() * 1.2, 0.08);
}
/** gesekan ke dinding arena */
export function scrape(v: number) {
  const c = ac(); if (!c || !master || audioSettings.sfx <= 0) return;
  const now = c.currentTime, vol = Math.min(0.6, v / 200) * audioSettings.sfx;
  const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();
  n.buffer = noiseBuf; nf.type = "bandpass"; nf.frequency.value = 1400; nf.Q.value = 2;
  ng.gain.setValueAtTime(vol * 0.5, now); ng.gain.exponentialRampToValueAtTime(0.0004, now + 0.12);
  n.connect(nf); nf.connect(ng); ng.connect(master); n.start(now, Math.random(), 0.15);
}
/** tarikan tali peluncur (zzzrip) */
export function rip(power: number) {
  const c = ac(); if (!c || !master || audioSettings.sfx <= 0) return;
  const now = c.currentTime, d = 0.28;
  const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();
  n.buffer = noiseBuf; nf.type = "bandpass"; nf.Q.value = 3;
  nf.frequency.setValueAtTime(700, now); nf.frequency.exponentialRampToValueAtTime(2600 + power * 2600, now + d);
  ng.gain.setValueAtTime(0.0001, now); ng.gain.exponentialRampToValueAtTime(0.5 * audioSettings.sfx, now + 0.03); ng.gain.exponentialRampToValueAtTime(0.0004, now + d);
  n.connect(nf); nf.connect(ng); ng.connect(master); n.start(now, 0.1, d + 0.05);
  const o = c.createOscillator(), g = c.createGain();
  o.type = "sawtooth"; o.frequency.setValueAtTime(90, now); o.frequency.exponentialRampToValueAtTime(260 + power * 380, now + d);
  g.gain.setValueAtTime(0.07 * audioSettings.sfx, now); g.gain.exponentialRampToValueAtTime(0.0004, now + d);
  o.connect(g); g.connect(master); o.start(now); o.stop(now + d + 0.02);
}
/** whoosh: gasing terlempar keluar arena / jurus khusus */
export function whoosh(up = false) {
  const c = ac(); if (!c || !master || audioSettings.sfx <= 0) return;
  const now = c.currentTime, d = 0.5;
  const n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();
  n.buffer = noiseBuf; nf.type = "bandpass"; nf.Q.value = 1.2;
  nf.frequency.setValueAtTime(up ? 400 : 2400, now); nf.frequency.exponentialRampToValueAtTime(up ? 3000 : 300, now + d);
  ng.gain.setValueAtTime(0.0001, now); ng.gain.exponentialRampToValueAtTime(0.45 * audioSettings.sfx, now + 0.08); ng.gain.exponentialRampToValueAtTime(0.0004, now + d);
  n.connect(nf); nf.connect(ng); ng.connect(master); n.start(now, 0.2, d + 0.05);
}
/** gasing jatuh: kletak-kletak plastik */
export function clatter() {
  const c = ac(); if (!c || !master || audioSettings.sfx <= 0) return;
  const now = c.currentTime;
  for (let i = 0; i < 5; i++) {
    const t = now + i * (0.09 - i * 0.012), v = 0.3 * (1 - i * 0.17) * audioSettings.sfx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "triangle"; o.frequency.value = 900 + Math.random() * 500;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0004, t + 0.04);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06);
  }
}

/** dengung putaran semua gasing di arena: spins = daftar putaran (rad/dtk) gasing yang masih berputar */
let hum: { o: OscillatorNode[]; g: GainNode; f: BiquadFilterNode; n: AudioBufferSourceNode; ng: GainNode } | null = null;
export function spinHum(spins: number[]) {
  const c = ac(); if (!c || !master) return;
  if (!hum) {
    const g = c.createGain(); g.gain.value = 0;
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 2200; f.Q.value = 3;
    const o = [0, 1].map(() => { const x = c.createOscillator(); x.type = "sawtooth"; x.frequency.value = 120; x.connect(f); x.start(); return x; });
    const n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const nf = c.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = 3800; nf.Q.value = 0.8;
    const ng = c.createGain(); ng.gain.value = 0;
    n.connect(nf); nf.connect(ng); ng.connect(master); n.start();
    f.connect(g); g.connect(master);
    hum = { o, g, f, n, ng };
  }
  const now = c.currentTime, live = spins.filter((w) => w > 0);
  const top = live.length ? Math.max(...live) : 0, second = live.length > 1 ? [...live].sort((a, b) => b - a)[1] : top * 0.97;
  const lvl = live.length ? Math.min(1, top / 700) : 0;
  hum.o[0].frequency.setTargetAtTime(60 + top * 0.32, now, 0.08);
  hum.o[1].frequency.setTargetAtTime(61 + second * 0.32, now, 0.08);
  hum.f.frequency.setTargetAtTime(500 + top * 3, now, 0.1);
  hum.g.gain.setTargetAtTime(lvl * 0.035 * audioSettings.sfx, now, 0.12);
  hum.ng.gain.setTargetAtTime(lvl * 0.05 * audioSettings.sfx * Math.min(1, live.length / 2 + 0.3), now, 0.12);
}
export function stopHum() { if (hum && ctx) { hum.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); hum.ng.gain.setTargetAtTime(0, ctx.currentTime, 0.05); } }

function tone(freqs: number[], dur: number, type: OscillatorType = "triangle", vol = 0.18, gap = 0.11) {
  const c = ac(); if (!c || !master || audioSettings.sfx <= 0) return;
  const now = c.currentTime;
  freqs.forEach((f, i) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    const t = now + i * gap;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * audioSettings.sfx, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master!); o.start(t); o.stop(t + dur + 0.05);
  });
}
export const sfx = {
  click: () => tone([880], 0.08, "sine", 0.08),
  select: () => tone([660, 990], 0.1, "sine", 0.08, 0.05),
  place: () => knock(120),
  count: () => tone([660], 0.12, "sine", 0.12),
  go: () => tone([880, 1320], 0.25, "square", 0.08, 0.06),
  special: () => tone([523, 784, 1047, 1568], 0.18, "sawtooth", 0.07, 0.05),
  point: () => tone([784, 988, 1175], 0.2, "triangle", 0.12, 0.08),
  turn: () => tone([523, 659], 0.18, "sine", 0.1, 0.09),
  win: () => tone([523, 659, 784, 1047], 0.35, "triangle", 0.16),
  lose: () => tone([392, 330, 262], 0.45, "triangle", 0.14, 0.16),
  coin: () => tone([1319, 1760], 0.12, "square", 0.05, 0.06),
  error: () => tone([220, 196], 0.14, "square", 0.05, 0.07),
};

export function vibrate(ms: number) {
  if (!audioSettings.vibrate) return;
  try {
    const b = (window as any).AndroidBridge;
    if (b?.vibrate) b.vibrate(ms); else navigator.vibrate?.(ms);
  } catch { /* abaikan */ }
}
