/* Fisika adu gasing v2 (deterministik, langkah tetap 1/240 dtk). Satuan: cm, detik, rad/dtk.
   Model fisik yang lebih nyata:
   - Gasing = badan kaku yang berputar di atas ujungnya. Sumbunya bisa miring (vektor θ).
   - Giroskop: gravitasi pada gasing miring membuat sumbunya ber-PRESESI (memutar), makin lambat putarannya makin
     cepat presesinya. Pukulan dari samping membuat gasing miring TEGAK LURUS arah pukulan (efek giroskopik).
   - Ujung gasing menyentuh lantai di titik yang bergeser saat miring. Putaran di titik itu "menggelinding",
     jadi gasing bergerak sendiri: ujung karet lebar (Serang) melaju memutari arena, ujung runcing (Tahan Lama)
     nyaris diam. Gesekan ujung juga membuat gasing yang cepat berdiri tegak lagi (efek "tidur").
   - Mangkuk arena: gravitasi di lereng, kemiringan lereng relatif ke sumbu gasing ikut membuat gasing mengorbit.
   - Di bawah putaran kritis gasing kehilangan kestabilan: miringnya membesar, cincin menggesek lantai, lalu jatuh.
   - Tabrakan dihitung di posisi CINCIN (bukan ujung), jadi gasing yang miring/jatuh tidak saling tembus.
     Pantulan + gesekan permukaan cincin yang berputar (putaran searah = saling mendorong kuat) + kehilangan putaran.
   - Gasing yang sudah jatuh tetap ada di arena sebagai benda yang bisa terdorong. */

export type TopType = "attack" | "defense" | "stamina" | "balance";
/** ujung gasing (ditentukan tipe) */
export type Tip = { tipR: number; mu: number; mass: number; air: number; rise: number; smash: number; rec: number };
export const TYPES: Record<TopType, Tip> = {
  attack: { tipR: 0.42, mu: 0.62, mass: 0.02, air: 0.8, rise: 0.25, smash: 1.22, rec: 1.15 },  // karet datar lebar
  defense: { tipR: 0.2, mu: 0.3, mass: 0.12, air: 1.12, rise: 0.8, smash: 0.9, rec: 0.7 },  // bola logam berat
  stamina: { tipR: 0.05, mu: 0.12, mass: 0.02, air: 1.05, rise: 0.55, smash: 0.85, rec: 0.95 }, // runcing licin
  balance: { tipR: 0.32, mu: 0.44, mass: 0.04, air: 1.0, rise: 0.6, smash: 1.03, rec: 0.97 }, // semi-datar
};
export const TYPE_IDS: TopType[] = ["attack", "defense", "stamina", "balance"];

/** badan gasing (model): jari-jari cincin, massa, sebaran massa (inersia), kekuatan gerigi, pantulan */
export type Body = { id: string; R: number; mass: number; k: number; smash: number; recoil: number; h: number };
export const MODELS: Body[] = [
  { id: "lebah", R: 3.0, mass: 1.0, k: 0.5, smash: 1.1, recoil: 0.62, h: 3.35 },
  { id: "taring", R: 3.1, mass: 0.96, k: 0.46, smash: 1.42, recoil: 0.82, h: 3.3 },
  { id: "perisai", R: 3.15, mass: 1.24, k: 0.5, smash: 0.72, recoil: 0.34, h: 3.2 },
  { id: "piringan", R: 3.35, mass: 1.08, k: 0.64, smash: 0.66, recoil: 0.48, h: 3.0 },
  { id: "bintang", R: 3.05, mass: 1.02, k: 0.5, smash: 1.22, recoil: 0.7, h: 3.35 },
  { id: "sayap", R: 3.3, mass: 1.04, k: 0.56, smash: 1.3, recoil: 0.76, h: 3.4 },
  { id: "mahkota", R: 3.0, mass: 1.16, k: 0.53, smash: 1.02, recoil: 0.55, h: 3.3 },
];
export const modelById = (id: string) => MODELS.find((m) => m.id === id) || MODELS[0];

export const ARENA_R = 19;          // jari-jari dalam arena sampai dinding (cm)
export const W_CRIT = 165;          // di bawah ini gasing tidak stabil
export const W_MAX = 980;
export const FALL = 0.8;            // miring (rad) saat cincin menyentuh lantai → jatuh
const G = 981;
const DT = 1 / 240;
const H_COM = 2.1;                  // tinggi titik berat dari ujung (cm)

export type Arena = { depth: number; pockets: number; pocketW: number; outSpeed: number; slick: number; wind?: number; ridge?: number; rot?: number };
export const ARENA_STD: Arena = { depth: 4, pockets: 3, pocketW: 0.24, outSpeed: 42, slick: 1, rot: 0 };
/** sudut celah dinding */
export function pocketAngles(a: Arena): number[] {
  const n = a.pockets | 0; if (n <= 0) return [];
  const base = n === 3 ? Math.PI / 6 : n === 2 ? 0 : Math.PI / 4;
  return Array.from({ length: n }, (_, i) => base + (a.rot || 0) + (i * Math.PI * 2) / n);
}
/** tinggi lantai arena pada jari-jari r (0 = titik terendah), termasuk punggung "tornado" bila ada */
export function bowlY(r: number, a: Arena = ARENA_STD) {
  const u = Math.min(1, r / ARENA_R);
  let y = a.depth * (u * u * 0.85 + u * u * u * u * 0.15);
  if (a.ridge) { const d = (u - 0.68) / 0.08; y += a.ridge * Math.exp(-d * d); }
  return y;
}
function bowlSlope(r: number, a: Arena) {
  const e = 0.05; return (bowlY(r + e, a) - bowlY(Math.max(0, r - e), a)) / (r > e ? 2 * e : r + e);
}

export type Launch = { ang: number; style: 0 | 1 | 2; power: number; foul?: boolean };
export type TopState = "wait" | "spin" | "down" | "out";
export type Top = {
  i: number; type: TopType; tip: Tip; body: Body;
  m: number; I: number;           // massa & inersia putar per... (I = k·m·R²)
  x: number; z: number; vx: number; vz: number; y: number; vy: number;
  w: number; w0: number;
  tx: number; tz: number;         // vektor miring sumbu (rad, arah condong)
  spin: number;                   // sudut putar tampilan
  state: TopState; t: number;
  gauge: number; sp: number;
  lastHit: number; lastHitT: number;
  perfect: boolean; downT: number; outT: number;
  scrape: number;                 // cincin menggesek lantai (untuk efek)
};
export type Ev =
  | { k: "hit"; a: number; b: number; x: number; z: number; s: number }
  | { k: "wall"; a: number; x: number; z: number; s: number }
  | { k: "scrape"; a: number; x: number; z: number }
  | { k: "out"; a: number; by: number }
  | { k: "down"; a: number; by: number }
  | { k: "launch"; a: number; perfect: boolean }
  | { k: "special"; a: number; type: TopType };

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const tilt = (t: Top) => Math.hypot(t.tx, t.tz);
/** pusat cincin (tergeser saat gasing miring/jatuh) */
export function ringCenter(t: Top): [number, number] {
  const a = tilt(t); if (a < 1e-5) return [t.x, t.z];
  const s = (t.body.h * Math.sin(Math.min(a, 1.3))) / a;
  return [t.x + t.tx * s, t.z + t.tz * s];
}

export class Engine {
  tops: Top[] = [];
  events: Ev[] = [];
  time = 0;
  acc = 0;
  r: () => number;
  pockets: number[];
  constructor(types: TopType[], public arena: Arena = ARENA_STD, seed = 1, models: string[] = []) {
    this.r = rng(seed);
    this.pockets = pocketAngles(arena);
    this.tops = types.map((type, i) => {
      const tip = TYPES[type], body = modelById(models[i] || "lebah");
      const m = body.mass + tip.mass;
      return {
        i, type, tip, body, m, I: body.k * m * body.R * body.R,
        x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, w: 0, w0: 0, tx: 0, tz: 0, spin: 0,
        state: "wait", t: 0, gauge: 0, sp: 0, lastHit: -1, lastHitT: -9, perfect: false, downT: 0, outT: 0, scrape: 0,
      } as Top;
    });
  }

  /** luncurkan gasing ke-i: posisi di tepi (ang), gaya luncur, kekuatan 0..1 */
  launch(i: number, L: Launch) {
    const t = this.tops[i]; if (!t || t.state !== "wait") return;
    const power = Math.max(0.05, Math.min(1, L.power)) * (L.foul ? 0.62 : 1);
    const perfect = !L.foul && L.power >= 0.93;
    const r0 = ARENA_R * (L.style === 2 ? 0.45 : L.style === 1 ? 0.6 : 0.66);
    const ca = Math.cos(L.ang), sa = Math.sin(L.ang);
    t.x = ca * r0; t.z = sa * r0;
    // kecepatan awal kecil (peluncur ditarik ke atas), miring awal tergantung gaya & mulusnya tarikan
    const inward = L.style === 0 ? 22 : L.style === 1 ? 10 : 6;
    const tang = L.style === 1 ? 34 : 0;
    t.vx = -ca * inward + sa * tang; t.vz = -sa * inward - ca * tang;
    const shake = (perfect ? 0.02 : 0.05 + (1 - power) * 0.12) + (L.foul ? 0.1 : 0);
    const ra = this.r() * Math.PI * 2;
    t.tx = Math.cos(ra) * shake; t.tz = Math.sin(ra) * shake;
    if (L.style === 1) { t.tx += ca * 0.3; t.tz += sa * 0.3; } // luncur miring: sumbu condong ke luar
    t.w0 = Math.min(W_MAX, 380 + 560 * power + (perfect ? 40 : 0) + (L.style === 2 ? 30 : 0));
    t.w = t.w0; t.y = 2.2; t.vy = 0;
    t.state = "spin"; t.t = 0; t.perfect = perfect; t.gauge = 0; t.sp = 0; t.scrape = 0;
    this.events.push({ k: "launch", a: i, perfect });
  }

  /** jurus khusus (meter penuh) */
  special(i: number) {
    const t = this.tops[i];
    if (!t || t.state !== "spin" || t.gauge < 1) return false;
    t.gauge = 0;
    if (t.type === "attack") {
      let best: Top | null = null, bd = 1e9;
      for (const o of this.tops) if (o !== t && o.state === "spin") { const d = Math.hypot(o.x - t.x, o.z - t.z); if (d < bd) { bd = d; best = o; } }
      const dx = best ? best.x - t.x : -t.x, dz = best ? best.z - t.z : -t.z, l = Math.hypot(dx, dz) || 1;
      t.vx += (dx / l) * 140; t.vz += (dz / l) * 140; t.sp = 1.3;
    } else if (t.type === "defense") { t.sp = 3.2; t.tx *= 0.3; t.tz *= 0.3; }
    else if (t.type === "stamina") { t.w = Math.min(t.w0, t.w + 140); t.tx *= 0.25; t.tz *= 0.25; t.sp = 1.2; }
    else { const l = Math.hypot(t.x, t.z) || 1; t.vx -= (t.x / l) * 60; t.vz -= (t.z / l) * 60; t.w = Math.min(t.w0, t.w + 60); t.tx *= 0.5; t.tz *= 0.5; t.sp = 2.2; }
    this.events.push({ k: "special", a: t.i, type: t.type });
    return true;
  }

  update(dt: number) {
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= DT) { this.acc -= DT; this.step(DT); }
  }

  private step(dt: number) {
    this.time += dt;
    const A = this.arena;
    for (const t of this.tops) {
      if (t.state === "wait") continue;
      t.t += dt;
      if (t.state === "out") { t.outT += dt; t.x += t.vx * dt; t.z += t.vz * dt; t.vy -= G * 0.25 * dt; t.y += t.vy * dt; t.spin += t.w * 0.04 * dt; t.w *= Math.exp(-0.6 * dt); continue; }
      if (t.state === "down") { this.downStep(t, dt); continue; }
      this.spinStep(t, dt, A);
    }
    // tabrakan (2 putaran supaya tumpukan tidak saling tembus)
    for (let it = 0; it < 2; it++) {
      const act = this.tops.filter((t) => t.state === "spin" || t.state === "down");
      for (let a = 0; a < act.length; a++) for (let b = a + 1; b < act.length; b++) this.collide(act[a], act[b], it === 0);
    }
  }

  private spinStep(t: Top, dt: number, A: Arena) {
    const tip = t.tip, b = t.body;
    const spec = t.sp > 0;
    if (t.y > 0) { t.vy -= G * 0.6 * dt; t.y = Math.max(0, t.y + t.vy * dt); if (t.y === 0) t.vy = 0; }
    const r = Math.hypot(t.x, t.z) || 1e-6, nx = t.x / r, nz = t.z / r;
    const sl = bowlSlope(r, A), sa = Math.atan(sl);
    // gravitasi di lereng: gasing yang tegak tetap meluncur ke bawah
    const gS = (G * sl) / Math.sqrt(1 + sl * sl);
    t.vx -= nx * gS * dt; t.vz -= nz * gS * dt;
    if (A.wind) { t.vx += Math.cos(this.time * 0.7) * A.wind * dt; t.vz += Math.sin(this.time * 0.9) * A.wind * dt; }
    // miring relatif terhadap normal lantai (lantai di lereng condong ke tengah)
    const rx = t.tx + nx * sa, rz = t.tz + nz * sa;
    // kecepatan titik kontak ujung: badan + putaran pada titik kontak yang bergeser
    const w = Math.max(0, t.w);
    const roll = w * tip.tipR;
    const sx = t.vx + roll * rz, sz = t.vz - roll * rx;
    const slip = Math.hypot(sx, sz);
    const mu = tip.mu * A.slick * (spec && t.type === "defense" ? 1.6 : 1);
    if (slip > 1e-4) {
      const dv = Math.min(slip, mu * G * 0.3 * dt);
      t.vx -= (sx / slip) * dv; t.vz -= (sz / slip) * dv;
    }
    // ujung karet lebar tidak pernah benar-benar stabil di satu orbit: ia "memotong" ke dalam mengejar lawan
    // (pola bunga). Ini meniru pantulan kecil ujung karet di punggung arena.
    if (tip.tipR > 0.3 && w > W_CRIT) {
      const agg = t.type === "attack" ? 150 : 70;
      let tg: Top | null = null, bd = 1e9;
      for (const o of this.tops) if (o !== t && (o.state === "spin")) { const d = Math.hypot(o.x - t.x, o.z - t.z); if (d < bd) { bd = d; tg = o; } }
      if (tg) { const k = agg * Math.min(1, w / 500) * A.slick; t.vx += ((tg.x - t.x) / bd) * k * dt; t.vz += ((tg.z - t.z) / bd) * k * dt; }
    }
    t.vx *= Math.exp(-0.08 * dt); t.vz *= Math.exp(-0.08 * dt);
    t.x += t.vx * dt; t.z += t.vz * dt;
    // putaran berkurang: gesekan ujung (lebih besar saat tergelincir), hambatan udara, cincin menggesek lantai
    const Im = t.I / t.m;
    let dw = (mu * G * (tip.tipR * 0.5 + 0.02) * (1 + Math.min(1, slip / 60))) / Im * 0.42 + tip.air * (0.016 * w + 5);
    const a = tilt(t);
    t.scrape = a > 0.48 ? Math.min(1, (a - 0.48) / 0.3) : 0;
    if (t.scrape > 0) { dw += 220 * t.scrape; const k = Math.exp(-2.5 * t.scrape * dt); t.vx *= k; t.vz *= k; }
    if (spec && t.type === "stamina") dw *= 0.3;
    t.w -= dw * dt;
    // giroskop: presesi (sumbu miring berputar searah putaran), lebih cepat saat putaran lambat
    const Wp = (G * H_COM) / (Im * Math.max(60, w));
    const c = Math.cos(Wp * dt), s = Math.sin(Wp * dt);
    const ntx = t.tx * c - t.tz * s, ntz = t.tx * s + t.tz * c; t.tx = ntx; t.tz = ntz;
    // berdiri tegak lagi saat cepat (gesekan ujung), atau makin miring saat di bawah putaran kritis
    if (w > W_CRIT) {
      const k = tip.rise * mu * 2.2 * Math.min(1, (w - W_CRIT) / 260);
      const f = Math.exp(-k * dt); t.tx *= f; t.tz *= f;
    } else {
      const g = Math.exp((1 - w / W_CRIT) * 5.5 * dt);
      if (a < 0.03) { const ra = this.r() * 6.2832; t.tx += Math.cos(ra) * 0.03; t.tz += Math.sin(ra) * 0.03; }
      t.tx *= g; t.tz *= g;
    }
    // getaran kecil (ujung tidak sempurna)
    t.tx += (this.r() - 0.5) * 0.04 * dt * (1 + 400 / Math.max(80, w)); t.tz += (this.r() - 0.5) * 0.04 * dt * (1 + 400 / Math.max(80, w));
    t.spin += Math.min(w, 900) * 0.045 * dt;
    if (t.sp > 0) t.sp = Math.max(0, t.sp - dt);
    t.gauge = Math.min(1, t.gauge + dt * 0.05);
    this.wall(t, true);
    if (t.state !== "spin") return;
    if (tilt(t) >= FALL || t.w <= 45) {
      t.state = "down"; t.downT = 0;
      if (tilt(t) < 0.2) { const ra = this.r() * 6.2832; t.tx = Math.cos(ra) * 0.2; t.tz = Math.sin(ra) * 0.2; }
      this.events.push({ k: "down", a: t.i, by: this.time - t.lastHitT < 2.5 ? t.lastHit : -1 });
    }
  }

  /** gasing jatuh: rebah ke samping, masih berputar pelan, tergelincir dan bisa terdorong */
  private downStep(t: Top, dt: number) {
    t.downT += dt;
    const a = tilt(t), target = 1.22;
    if (a < target) { const na = Math.min(target, a + dt * 4.5); const k = na / Math.max(1e-4, a); t.tx *= k; t.tz *= k; }
    const k = Math.exp(-3.2 * dt); t.vx *= k; t.vz *= k;
    const r = Math.hypot(t.x, t.z) || 1e-6, sl = bowlSlope(r, this.arena), gS = (G * sl) / Math.sqrt(1 + sl * sl) * 0.35;
    t.vx -= (t.x / r) * gS * dt; t.vz -= (t.z / r) * gS * dt;
    t.x += t.vx * dt; t.z += t.vz * dt;
    t.w *= Math.exp(-2.5 * dt); t.spin += t.w * 0.04 * dt;
    this.wall(t, false);
  }

  private wall(t: Top, alive: boolean) {
    const [cx, cz] = ringCenter(t);
    const r = Math.hypot(cx, cz), lim = ARENA_R - t.body.R * 0.9;
    if (r <= lim) return;
    const nx = cx / r, nz = cz / r, vr = t.vx * nx + t.vz * nz;
    const push = r - lim;
    if (vr <= 0) { t.x -= nx * push; t.z -= nz * push; return; }
    const A = this.arena, ang = Math.atan2(cz, cx);
    const inPocket = this.pockets.some((p) => Math.abs(angDiff(ang, p)) < A.pocketW);
    const shield = t.type === "defense" && t.sp > 0;
    const hitRecently = this.time - t.lastHitT < 1.3;
    if (alive && inPocket && !shield && t.t > 0.8 && (hitRecently ? vr > A.outSpeed : vr > A.outSpeed * 1.75)) {
      t.state = "out"; t.outT = 0; t.vy = 150 + vr * 0.6; t.y = Math.max(t.y, 1);
      const sp = Math.hypot(t.vx, t.vz) || 1; t.vx = (t.vx / sp) * Math.max(sp, 130); t.vz = (t.vz / sp) * Math.max(sp, 130);
      this.events.push({ k: "out", a: t.i, by: hitRecently ? t.lastHit : -1 });
      return;
    }
    t.x -= nx * push; t.z -= nz * push;
    const e = inPocket ? 0.22 : 0.42;
    const J = (1 + e) * vr * t.m;
    t.vx -= (J / t.m) * nx; t.vz -= (J / t.m) * nz;
    if (alive) {
      // dinding mendorong cincin: efek giroskopik + gesekan permukaan cincin dengan dinding
      this.gyroKick(t, -nx * J, -nz * J, 0.8);
      const tx = nz, tz = -nx, jt = Math.min(J * 0.25, t.w * t.body.R * t.m * 0.01);
      t.vx += tx * jt / t.m; t.vz += tz * jt / t.m;
      t.w -= (jt * t.body.R) / t.I * 0.6 + vr * 0.02;
      if (vr > 22) this.events.push({ k: "wall", a: t.i, x: cx + nx * t.body.R * 0.8, z: cz + nz * t.body.R * 0.8, s: vr });
    }
  }

  /** impuls horizontal (Jx,Jz) di ketinggian cincin → sumbu miring tegak lurus arah impuls (giroskop) */
  private gyroKick(t: Top, Jx: number, Jz: number, k = 1) {
    if (t.state !== "spin") return;
    const h = t.body.h, L = t.I * Math.max(90, t.w);
    t.tx += ((Jz * h) / L) * k * 1.05;
    t.tz += ((-Jx * h) / L) * k * 1.05;
  }

  private collide(A: Top, B: Top, events: boolean) {
    const [ax, az] = ringCenter(A), [bx, bz] = ringCenter(B);
    // gasing jatuh memakai badan yang lebih pipih
    const Ra = A.body.R * (A.state === "down" ? 0.95 : 1), Rb = B.body.R * (B.state === "down" ? 0.95 : 1);
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), min = Ra + Rb;
    if (d >= min) return;
    const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0, tx = nz, tz = -nx;
    const defA = A.type === "defense" && A.sp > 0 ? 2.1 : 1, defB = B.type === "defense" && B.sp > 0 ? 2.1 : 1;
    const mA = A.m * defA * (A.state === "down" ? 0.7 : 1), mB = B.m * defB * (B.state === "down" ? 0.7 : 1);
    const ia = 1 / mA, ib = 1 / mB, sum = ia + ib;
    // pisahkan sepenuhnya (tidak ada tumpang tindih)
    const pen = min - d;
    A.x -= nx * pen * (ia / sum); A.z -= nz * pen * (ia / sum);
    B.x += nx * pen * (ib / sum); B.z += nz * pen * (ib / sum);
    if (!events) return;
    const vn = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
    const bothSpin = A.state === "spin" && B.state === "spin";
    const smA = A.body.smash * A.tip.smash * (A.sp > 0 && (A.type === "attack" || A.type === "balance") ? 1.5 : 1);
    const smB = B.body.smash * B.tip.smash * (B.sp > 0 && (B.type === "attack" || B.type === "balance") ? 1.5 : 1);
    const recA = A.body.recoil * A.tip.rec, recB = B.body.recoil * B.tip.rec;
    const e = bothSpin ? Math.min(0.95, ((recA + recB) / 2) * (defA > 1 || defB > 1 ? 0.5 : 1) + 0.12) : 0.3;
    let jn = vn < 0 ? (-(1 + e) * vn * (0.6 + 0.55 * Math.max(smA, smB))) / sum : 0;
    // permukaan cincin di titik kontak bergerak berlawanan (putaran searah) → gesekan & dorongan kuat
    const uA = Math.max(0, A.w) * A.body.R, uB = Math.max(0, B.w) * B.body.R;
    const rel = uA + uB;
    const muC = 0.2 * (smA + smB) * 0.5 * (bothSpin ? 1 : 0.5);
    const grind = (rel * 1.1 * DT) / sum;              // gaya gesek selama bersentuhan (per langkah)
    jn += grind * 0.55 * ((recA + recB) / 2 + 0.4);
    const jt = Math.min(muC * (jn + grind), rel / sum * 0.5);
    // benturan nyata tidak pernah sama persis (sudut gerigi, getaran)
    const rj = 0.7 + this.r() * 0.6; jn *= rj;
    A.vx -= nx * jn * ia + tx * jt * ia; A.vz -= nz * jn * ia + tz * jt * ia;
    B.vx += nx * jn * ib + tx * jt * ib; B.vz += nz * jn * ib + tz * jt * ib;
    // kehilangan putaran dari gesekan (gerigi tajam menggigit lebih dalam)
    if (A.state === "spin") A.w -= ((jt * A.body.R) / A.I) * (smB / smA) * 1.8 + jn * 0.03 * smB;
    if (B.state === "spin") B.w -= ((jt * B.body.R) / B.I) * (smA / smB) * 1.8 + jn * 0.03 * smA;
    // giroskop: impuls pada cincin memiringkan sumbu
    this.gyroKick(A, -(nx * jn + tx * jt), -(nz * jn + tz * jt), smB);
    this.gyroKick(B, nx * jn + tx * jt, nz * jn + tz * jt, smA);
    const J = jn + jt;
    if (bothSpin) {
      A.lastHit = B.i; A.lastHitT = this.time; B.lastHit = A.i; B.lastHitT = this.time;
      A.gauge = Math.min(1, A.gauge + J * 0.0018); B.gauge = Math.min(1, B.gauge + J * 0.0018);
    }
    if (J > 6 && bothSpin) this.events.push({ k: "hit", a: A.i, b: B.i, x: ax + nx * Ra, z: az + nz * Ra, s: J * 1.6 });
  }

  alive() { return this.tops.filter((t) => t.state === "spin" || t.state === "wait"); }
}

export function angDiff(a: number, b: number) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

/** angka 0..1 untuk bar statistik di Garasi */
export function statBars(type: TopType, model: string) {
  const tp = TYPES[type], b = modelById(model), m = b.mass + tp.mass;
  return {
    power: Math.min(1, b.smash / 1.45),
    def: Math.min(1, (m * (1.1 - b.recoil * 0.6)) / 1.25),
    stam: Math.min(1, ((b.k / 0.64) * 0.45 + (1 - tp.mu / 0.62) * 0.55) * 1.05),
    weight: Math.min(1, m / 1.4),
    move: Math.min(1, tp.tipR / 0.42 * 0.85 + 0.1),
  };
}

/* ---------- ringkasan keadaan untuk online (tuan rumah → tamu) ---------- */
const STATES: TopState[] = ["wait", "spin", "down", "out"];
export const PACK_N = 12;
export function pack(e: Engine): number[] {
  const o: number[] = [Math.round(e.time * 100)];
  for (const t of e.tops) o.push(
    Math.round(t.x * 20), Math.round(t.z * 20), Math.round(t.vx * 2), Math.round(t.vz * 2), Math.round(t.y * 20),
    Math.round(t.w), Math.round(t.tx * 1000), Math.round(t.tz * 1000), STATES.indexOf(t.state),
    Math.round(t.gauge * 100), Math.round(t.sp * 10), Math.round(t.scrape * 100),
  );
  return o;
}
export function unpack(e: Engine, a: number[]) {
  if (!Array.isArray(a)) return;
  e.time = (a[0] || 0) / 100;
  e.tops.forEach((t, i) => {
    const b = 1 + i * PACK_N; if (a.length < b + PACK_N) return;
    t.x = a[b] / 20; t.z = a[b + 1] / 20; t.vx = a[b + 2] / 2; t.vz = a[b + 3] / 2; t.y = a[b + 4] / 20;
    t.w = a[b + 5]; t.tx = a[b + 6] / 1000; t.tz = a[b + 7] / 1000; t.state = STATES[a[b + 8]] || "wait";
    t.gauge = a[b + 9] / 100; t.sp = a[b + 10] / 10; t.scrape = a[b + 11] / 100;
  });
}
