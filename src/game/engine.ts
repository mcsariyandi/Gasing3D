/* Fisika adu gasing (2,5D, deterministik, langkah tetap 1/120 dtk). Satuan: cm, detik, rad/dtk.
   - Arena berbentuk mangkuk: gravitasi di lereng menarik gasing ke tengah.
   - Ujung gasing (tipe) menentukan gerak: tipe Serang berlari memutar di tepi, tipe Tahan Lama diam di tengah.
   - Putaran berkurang pelan-pelan; di bawah batas tertentu gasing mulai goyang (presesi) lalu jatuh.
   - Tabrakan: pantulan + tendangan samping dari putaran kedua gasing (putaran searah = pantulan keras).
   - Dinding punya 3 celah: tabrakan keras di celah = gasing terlempar keluar arena. */

export type TopType = "attack" | "defense" | "stamina" | "balance";
export type TypeStats = { mass: number; grip: number; recoil: number; decay: number; smash: number; def: number };
export const TYPES: Record<TopType, TypeStats> = {
  attack: { mass: 1.05, grip: 1.0, recoil: 0.85, decay: 0.92, smash: 1.7, def: 0.95 },
  defense: { mass: 1.4, grip: 0.22, recoil: 0.4, decay: 0.84, smash: 0.85, def: 1.5 },
  stamina: { mass: 0.92, grip: 0.08, recoil: 0.65, decay: 0.68, smash: 0.7, def: 0.85 },
  balance: { mass: 1.18, grip: 0.36, recoil: 0.55, decay: 0.8, smash: 1.12, def: 1.22 },
};
export const TYPE_IDS: TopType[] = ["attack", "defense", "stamina", "balance"];

export const TOP_R = 3.0;          // jari-jari cincin serang (cm)
export const ARENA_R = 19;         // jari-jari dalam arena sampai dinding (cm)
export const W_MIN = 85;           // di bawah ini gasing jatuh
export const W_WOBBLE = 230;       // di bawah ini gasing mulai goyang
export const W_MAX = 960;
export const POCKETS = [Math.PI / 6, (5 * Math.PI) / 6, (3 * Math.PI) / 2];
export const POCKET_W = 0.24;      // setengah lebar celah (rad)
const G = 981;
const DT = 1 / 120;

export type Arena = { depth: number; pockets: boolean; pocketW: number; outSpeed: number; slick: number; wind?: number };
export const ARENA_STD: Arena = { depth: 4, pockets: true, pocketW: POCKET_W, outSpeed: 60, slick: 1 };

/** tinggi permukaan arena pada jari-jari r (0 = titik terendah di tengah) */
export function bowlY(r: number, a: Arena = ARENA_STD) {
  const u = Math.min(1, r / ARENA_R);
  return a.depth * (u * u * 0.85 + u * u * u * u * 0.15);
}
function bowlSlope(r: number, a: Arena) {
  const u = Math.min(1, r / ARENA_R);
  return (a.depth / ARENA_R) * (2 * u * 0.85 + 4 * u * u * u * 0.15);
}

export type Launch = { ang: number; style: 0 | 1 | 2; power: number; foul?: boolean };
export type TopState = "wait" | "spin" | "down" | "out";
export type Top = {
  i: number; type: TopType; st: TypeStats;
  x: number; z: number; vx: number; vz: number; y: number; vy: number;
  w: number; w0: number;          // putaran sekarang & awal
  wob: number; hitWob: number;    // goyang (0..1)
  phi: number;                    // arah presesi
  spin: number;                   // sudut putar tampilan
  state: TopState; t: number;     // waktu sejak meluncur
  gauge: number; sp: number;      // meter jurus (0..1), sisa waktu jurus aktif
  lastHit: number; lastHitT: number;
  perfect: boolean; downT: number; outT: number;
  fallDir: number;
};
export type Ev =
  | { k: "hit"; a: number; b: number; x: number; z: number; s: number }
  | { k: "wall"; a: number; x: number; z: number; s: number }
  | { k: "out"; a: number; by: number }
  | { k: "down"; a: number; by: number }
  | { k: "launch"; a: number; perfect: boolean }
  | { k: "special"; a: number; type: TopType };

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export class Engine {
  tops: Top[] = [];
  events: Ev[] = [];
  time = 0;
  acc = 0;
  r: () => number;
  constructor(types: TopType[], public arena: Arena = ARENA_STD, seed = 1) {
    this.r = rng(seed);
    this.tops = types.map((type, i) => ({
      i, type, st: TYPES[type], x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0, w: 0, w0: 0, wob: 0, hitWob: 0, phi: 0, spin: 0,
      state: "wait", t: 0, gauge: 0, sp: 0, lastHit: -1, lastHitT: -9, perfect: false, downT: 0, outT: 0, fallDir: 0,
    }));
  }

  /** luncurkan gasing ke-i: posisi di tepi (ang), gaya luncur, kekuatan tarikan 0..1 */
  launch(i: number, L: Launch) {
    const t = this.tops[i]; if (!t || t.state !== "wait") return;
    const power = Math.max(0.05, Math.min(1, L.power)) * (L.foul ? 0.62 : 1);
    const perfect = !L.foul && L.power >= 0.93;
    const r0 = ARENA_R * (L.style === 2 ? 0.5 : L.style === 1 ? 0.62 : 0.7);
    const ca = Math.cos(L.ang), sa = Math.sin(L.ang);
    t.x = ca * r0; t.z = sa * r0;
    const inward = L.style === 0 ? 30 : L.style === 1 ? 22 : 10;
    const tang = L.style === 1 ? 70 + power * 35 : L.style === 0 ? 12 : 0;
    // arah putar kanan: tangen searah jarum jam dilihat dari atas
    t.vx = -ca * inward + sa * tang; t.vz = -sa * inward - ca * tang;
    t.w0 = Math.min(W_MAX, 360 + 540 * power + (perfect ? 50 : 0) + (L.style === 2 ? 25 : 0));
    t.w = t.w0; t.y = 2.5; t.vy = 0;
    t.state = "spin"; t.t = 0; t.wob = 0.35; t.hitWob = 0.25; t.perfect = perfect;
    t.phi = this.r() * Math.PI * 2; t.gauge = 0; t.sp = 0;
    this.events.push({ k: "launch", a: i, perfect });
  }

  /** jurus khusus (meter penuh) */
  special(i: number) {
    const t = this.tops[i];
    if (!t || t.state !== "spin" || t.gauge < 1) return false;
    t.gauge = 0;
    if (t.type === "attack") {
      // serbuan: melesat ke lawan terdekat
      let best: Top | null = null, bd = 1e9;
      for (const o of this.tops) if (o !== t && o.state === "spin") { const d = Math.hypot(o.x - t.x, o.z - t.z); if (d < bd) { bd = d; best = o; } }
      const dx = best ? best.x - t.x : -t.x, dz = best ? best.z - t.z : -t.z, l = Math.hypot(dx, dz) || 1;
      t.vx += (dx / l) * 150; t.vz += (dz / l) * 150; t.sp = 1.3;
    } else if (t.type === "defense") { t.sp = 3.2; }
    else if (t.type === "stamina") { t.w = Math.min(t.w0, t.w + 150); t.hitWob = 0; t.sp = 1.2; }
    else { const l = Math.hypot(t.x, t.z) || 1; t.vx -= (t.x / l) * 70; t.vz -= (t.z / l) * 70; t.w = Math.min(t.w0, t.w + 70); t.sp = 2.2; }
    this.events.push({ k: "special", a: t.i, type: t.type });
    return true;
  }

  /** maju sejauh dt (dipecah ke langkah tetap) */
  update(dt: number) {
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= DT) { this.acc -= DT; this.step(DT); }
  }

  private step(dt: number) {
    this.time += dt;
    const A = this.arena;
    const live = this.tops.filter((t) => t.state === "spin");
    for (const t of this.tops) {
      if (t.state === "wait") continue;
      t.t += dt;
      if (t.state === "out") { t.outT += dt; t.x += t.vx * dt; t.z += t.vz * dt; t.vy -= G * 0.25 * dt; t.y += t.vy * dt; t.spin += t.w * 0.04 * dt; t.w *= Math.exp(-0.6 * dt); continue; }
      if (t.state === "down") {
        t.downT += dt;
        const k = Math.exp(-2.2 * dt); t.vx *= k; t.vz *= k; t.w *= Math.exp(-3 * dt);
        this.slope(t, dt, 0.35); t.x += t.vx * dt; t.z += t.vz * dt; this.wall(t, false);
        t.spin += t.w * 0.04 * dt; continue;
      }
      const s = t.st;
      const spec = t.sp > 0;
      // jatuh dari peluncur
      if (t.y > 0) { t.vy -= G * 0.6 * dt; t.y = Math.max(0, t.y + t.vy * dt); if (t.y === 0) { t.vy = 0; } }
      const r = Math.hypot(t.x, t.z) || 1e-6, nx = t.x / r, nz = t.z / r;
      const frac = Math.min(1, t.w / 600);
      this.slope(t, dt, 1);
      // gerak khas ujung gasing: lari memutar (searah putaran) + sedikit ke luar (tipe Serang)
      const grip = s.grip * A.slick;
      // ujung bercengkeram menggelinding: gasing melaju sendiri sambil berbelok searah putaran (pola bunga)
      // dan pelan-pelan membelok ke arah lawan terdekat
      if (grip > 0.12) {
        let sp0 = Math.hypot(t.vx, t.vz);
        let hx = sp0 > 1 ? t.vx / sp0 : -nx, hz = sp0 > 1 ? t.vz / sp0 : -nz;
        let turn = -grip * 1.7;
        let tg: Top | null = null, bd = 1e9;
        for (const o of live) if (o !== t) { const d = Math.hypot(o.x - t.x, o.z - t.z); if (d < bd) { bd = d; tg = o; } }
        if (tg && grip > 0.4) {
          const cross = hx * (tg.z - t.z) - hz * (tg.x - t.x);
          turn += Math.sign(cross) * (grip - 0.4) * 2.6;
        }
        const ca = Math.cos(turn * dt), sa = Math.sin(turn * dt);
        const vx2 = t.vx * ca - t.vz * sa, vz2 = t.vx * sa + t.vz * ca; t.vx = vx2; t.vz = vz2;
        const vt = grip * 125 * frac + 10;
        if (sp0 < vt && !(r > ARENA_R * 0.72 && hx * nx + hz * nz > 0.2)) { t.vx += hx * (vt - sp0) * 2.2 * dt; t.vz += hz * (vt - sp0) * 2.2 * dt; }
      }
      if (A.wind) { t.vx += Math.cos(this.time * 0.7) * A.wind * dt; t.vz += Math.sin(this.time * 0.9) * A.wind * dt; }
      // jitter kecil (ujung tidak sempurna)
      t.vx += (this.r() - 0.5) * 30 * (0.3 + t.wob) * dt; t.vz += (this.r() - 0.5) * 30 * (0.3 + t.wob) * dt;
      const damp = 0.75 + t.wob * 0.9;
      const k = Math.exp(-damp * dt); t.vx *= k; t.vz *= k;
      t.x += t.vx * dt; t.z += t.vz * dt;
      // putaran berkurang: gesekan dasar + gesekan gerak + goyang
      const sp = Math.hypot(t.vx, t.vz);
      let decay = (24 + sp * grip * 0.03 + t.wob * 38) * s.decay;
      if (spec && t.type === "stamina") decay *= 0.3;
      t.w -= decay * dt;
      t.hitWob *= Math.exp(-1.4 * dt);
      t.wob = Math.min(1, Math.max(0, (W_WOBBLE - t.w) / (W_WOBBLE - W_MIN)) * 0.85 + t.hitWob);
      t.phi += (2600 / Math.max(60, t.w)) * dt;
      t.spin += Math.min(t.w, 900) * 0.045 * dt;
      if (t.sp > 0) t.sp = Math.max(0, t.sp - dt);
      t.gauge = Math.min(1, t.gauge + dt * 0.055);
      this.wall(t, true);
      if (t.w <= W_MIN) {
        t.state = "down"; t.downT = 0; t.fallDir = Math.atan2(t.vz, t.vx) + (this.r() - 0.5);
        this.events.push({ k: "down", a: t.i, by: this.time - t.lastHitT < 2.5 ? t.lastHit : -1 });
      }
    }
    // tabrakan antar gasing
    for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) this.collide(live[a], live[b]);
    for (const t of this.tops) if (t.state === "down") for (const o of this.tops) if (o.state === "spin") this.collide(o, t, true);
  }

  private slope(t: Top, dt: number, k: number) {
    const r = Math.hypot(t.x, t.z); if (r < 1e-4) return;
    const sl = bowlSlope(r, this.arena), a = (G * sl) / Math.sqrt(1 + sl * sl) * 0.5 * k;
    t.vx -= (t.x / r) * a * dt; t.vz -= (t.z / r) * a * dt;
  }

  private wall(t: Top, alive: boolean) {
    const r = Math.hypot(t.x, t.z), lim = ARENA_R - TOP_R * 0.85;
    if (r <= lim) return;
    const nx = t.x / r, nz = t.z / r, vr = t.vx * nx + t.vz * nz;
    if (vr <= 0) { t.x = nx * lim; t.z = nz * lim; return; }
    const A = this.arena, ang = Math.atan2(t.z, t.x);
    const inPocket = A.pockets && POCKETS.some((p) => Math.abs(angDiff(ang, p)) < A.pocketW);
    const shield = t.type === "defense" && t.sp > 0;
    const hitRecently = this.time - t.lastHitT < 1.0;
    if (alive && inPocket && !shield && t.t > 0.8 && (hitRecently ? vr > A.outSpeed : vr > A.outSpeed * 1.7)) {
      t.state = "out"; t.outT = 0; t.vy = 160 + vr * 0.6; t.y = Math.max(t.y, 1);
      const sp = Math.hypot(t.vx, t.vz) || 1; t.vx = (t.vx / sp) * Math.max(sp, 140); t.vz = (t.vz / sp) * Math.max(sp, 140);
      this.events.push({ k: "out", a: t.i, by: this.time - t.lastHitT < 2.5 ? t.lastHit : -1 });
      return;
    }
    t.x = nx * lim; t.z = nz * lim;
    const e = inPocket ? 0.25 : 0.5;
    t.vx -= (1 + e) * vr * nx; t.vz -= (1 + e) * vr * nz;
    // dinding juga mengikis putaran & menggoyang
    if (alive) {
      t.w -= vr * 0.035; t.hitWob = Math.min(0.6, t.hitWob + vr * 0.0009);
      if (vr > 25) this.events.push({ k: "wall", a: t.i, x: t.x, z: t.z, s: vr });
    }
  }

  private collide(A: Top, B: Top, bDown = false) {
    const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), min = TOP_R * 2 * (bDown ? 0.9 : 1);
    if (d >= min || d < 1e-6) return;
    const nx = dx / d, nz = dz / d, tx = -nz, tz = nx;
    const mA = A.st.mass * (A.type === "defense" && A.sp > 0 ? 2.1 : 1);
    const mB = bDown ? 0.8 : B.st.mass * (B.type === "defense" && B.sp > 0 ? 2.1 : 1);
    // pisahkan
    const pen = min - d, ia = 1 / mA, ib = 1 / mB, sum = ia + ib;
    A.x -= nx * pen * (ia / sum); A.z -= nz * pen * (ia / sum);
    B.x += nx * pen * (ib / sum); B.z += nz * pen * (ib / sum);
    const vn = (B.vx - A.vx) * nx + (B.vz - A.vz) * nz;
    // tendangan dari putaran: permukaan kedua gasing yang berputar searah saling bergesekan berlawanan
    const surf = (Math.max(0, A.w) + Math.max(0, B.w)) * TOP_R * 0.01;
    const smA = A.st.smash * (A.sp > 0 && (A.type === "attack" || A.type === "balance") ? 1.5 : 1);
    const smB = bDown ? 0.5 : B.st.smash * (B.sp > 0 && (B.type === "attack" || B.type === "balance") ? 1.5 : 1);
    const rec = bDown ? 0.4 : (A.st.recoil + B.st.recoil) / 2 * (A.type === "defense" && A.sp > 0 ? 0.5 : 1) * (B.type === "defense" && B.sp > 0 ? 0.5 : 1);
    let jn = 0;
    if (vn < 0) jn = (-(1 + rec) * vn) / sum;
    const kick = surf * (0.55 + rec * 0.6) * (smA + smB) * 0.5;
    jn += kick * 0.8 * (smA + smB) * 0.5 / sum;
    const jt = kick * 0.75 / sum;
    A.vx -= nx * jn * ia + tx * jt * ia; A.vz -= nz * jn * ia + tz * jt * ia;
    B.vx += nx * jn * ib + tx * jt * ib; B.vz += nz * jn * ib + tz * jt * ib;
    const J = Math.abs(jn) + Math.abs(jt);
    if (!bDown) {
      // kehilangan putaran: makin keras pukulan lawan, makin besar; pertahanan meredam
      const lossA = J * 0.3 * Math.pow(smB, 1.5) / (A.st.def * mA), lossB = J * 0.3 * Math.pow(smA, 1.5) / (B.st.def * mB);
      A.w -= lossA; B.w -= lossB;
      A.hitWob = Math.min(0.75, A.hitWob + J * 0.0009 / A.st.def); B.hitWob = Math.min(0.75, B.hitWob + J * 0.0009 / B.st.def);
      A.lastHit = B.i; A.lastHitT = this.time; B.lastHit = A.i; B.lastHitT = this.time;
      A.gauge = Math.min(1, A.gauge + J * 0.0012); B.gauge = Math.min(1, B.gauge + J * 0.0012);
    }
    if (J > 6) this.events.push({ k: "hit", a: A.i, b: B.i, x: A.x + nx * TOP_R, z: A.z + nz * TOP_R, s: J });
  }

  /** gasing yang masih berputar */
  alive() { return this.tops.filter((t) => t.state === "spin" || t.state === "wait"); }
}

export function angDiff(a: number, b: number) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

/* ---------- ringkasan keadaan untuk online (tuan rumah → tamu) ---------- */
const STATES: TopState[] = ["wait", "spin", "down", "out"];
export function pack(e: Engine): number[] {
  const o: number[] = [Math.round(e.time * 100)];
  for (const t of e.tops) o.push(
    Math.round(t.x * 20), Math.round(t.z * 20), Math.round(t.vx * 2), Math.round(t.vz * 2), Math.round(t.y * 20),
    Math.round(t.w), Math.round(t.wob * 100), Math.round(((t.phi % 6.2832) + 6.2832) % 6.2832 * 100), STATES.indexOf(t.state),
    Math.round(t.gauge * 100), Math.round(t.sp * 10), Math.round(t.fallDir * 100),
  );
  return o;
}
export const PACK_N = 12;
export function unpack(e: Engine, a: number[]) {
  if (!Array.isArray(a)) return;
  e.time = (a[0] || 0) / 100;
  e.tops.forEach((t, i) => {
    const b = 1 + i * PACK_N; if (a.length < b + PACK_N) return;
    t.x = a[b] / 20; t.z = a[b + 1] / 20; t.vx = a[b + 2] / 2; t.vz = a[b + 3] / 2; t.y = a[b + 4] / 20;
    t.w = a[b + 5]; t.wob = a[b + 6] / 100; t.phi = a[b + 7] / 100; t.state = STATES[a[b + 8]] || "wait";
    t.gauge = a[b + 9] / 100; t.sp = a[b + 10] / 10; t.fallDir = a[b + 11] / 100;
  });
}
