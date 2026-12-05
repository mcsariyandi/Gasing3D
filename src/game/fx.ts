/* Efek visual: jejak cahaya (pita yang memudar), aura partikel per gasing, percikan benturan,
   busur petir, gelombang kejut (luncur, benturan keras, keluar arena), dan pilar cahaya kemenangan.
   Semua partikel memakai satu tekstur bulat lembut + blending aditif supaya ringan di HP. */
import * as THREE from "three";
import type { Aura } from "./skins";

let dotTex: THREE.Texture | null = null;
export function softDot() {
  if (dotTex) return dotTex;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,0.75)"); g.addColorStop(0.6, "rgba(255,255,255,0.18)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c); return dotTex;
}

/* ---------------- partikel (Points dengan ukuran & warna per titik) ---------------- */
const PVS = `attribute float aSize; attribute vec4 aCol; varying vec4 vCol; uniform float uScale;
void main(){ vCol = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`;
const PFS = `uniform sampler2D uTex; varying vec4 vCol; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vCol.rgb, vCol.a * t.a); if (gl_FragColor.a < 0.004) discard; }`;

type P = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; r: number; g: number; b: number; drag: number; grav: number; tw: number };
export class Particles {
  pts: THREE.Points;
  list: P[] = [];
  geo = new THREE.BufferGeometry();
  pos: Float32Array; col: Float32Array; size: Float32Array;
  constructor(public max: number, blending: THREE.Blending = THREE.AdditiveBlending) {
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aCol", new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({ vertexShader: PVS, fragmentShader: PFS, uniforms: { uTex: { value: softDot() }, uScale: { value: 400 } }, transparent: true, depthWrite: false, blending });
    this.pts = new THREE.Points(this.geo, mat); this.pts.frustumCulled = false; this.pts.renderOrder = 5;
  }
  setScale(h: number) { (this.pts.material as THREE.ShaderMaterial).uniforms.uScale.value = h * 0.9; }
  add(p: Partial<P> & { x: number; y: number; z: number }) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ vx: 0, vy: 0, vz: 0, life: 0, max: 0.6, size: 1, r: 1, g: 1, b: 1, drag: 1, grav: 0, tw: 0, ...p });
  }
  update(dt: number) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.life += dt;
      if (p.life >= p.max) { L.splice(i, 1); continue; }
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; p.vy -= p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05 && p.grav > 0) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
    }
    const n = Math.min(L.length, this.max);
    for (let i = 0; i < n; i++) {
      const p = L[i], u = p.life / p.max, a = (1 - u) * (u < 0.1 ? u / 0.1 : 1) * (p.tw ? 0.55 + 0.45 * Math.sin(p.life * p.tw) : 1);
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.col[i * 4] = p.r; this.col[i * 4 + 1] = p.g; this.col[i * 4 + 2] = p.b; this.col[i * 4 + 3] = a;
      this.size[i] = p.size * (1 - u * 0.4);
    }
    this.geo.setDrawRange(0, n);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aCol as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
  }
}

/* ---------------- jejak cahaya ---------------- */
const TVS = `attribute float aA; attribute vec3 aC; varying float vA; varying vec3 vC; varying float vS; attribute float aS;
void main(){ vA = aA; vC = aC; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const TFS = `varying float vA; varying vec3 vC; varying float vS; void main(){ float e = 1.0 - abs(vS*2.0 - 1.0); gl_FragColor = vec4(vC, vA * pow(e, 1.5)); }`;
export class Trail {
  n = 46;
  pts: THREE.Vector3[] = [];
  mesh: THREE.Mesh;
  geo = new THREE.BufferGeometry();
  pos: Float32Array; a: Float32Array; c: Float32Array; s: Float32Array;
  c1: THREE.Color; c2: THREE.Color;
  constructor(col: string, col2: string | undefined, public width = 1) {
    const v = this.n * 2;
    this.pos = new Float32Array(v * 3); this.a = new Float32Array(v); this.c = new Float32Array(v * 3); this.s = new Float32Array(v);
    const idx: number[] = [];
    for (let i = 0; i < this.n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aA", new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aC", new THREE.BufferAttribute(this.c, 3));
    this.geo.setAttribute("aS", new THREE.BufferAttribute(this.s, 1));
    this.c1 = new THREE.Color(col); this.c2 = new THREE.Color(col2 || col);
    for (let i = 0; i < this.n; i++) {
      const k = i / (this.n - 1), cc = this.c1.clone().lerp(this.c2, k);
      for (let j = 0; j < 2; j++) { const q = i * 2 + j; this.c[q * 3] = cc.r; this.c[q * 3 + 1] = cc.g; this.c[q * 3 + 2] = cc.b; this.s[q] = j; }
    }
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ vertexShader: TVS, fragmentShader: TFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  reset() { this.pts = []; }
  push(p: THREE.Vector3, strength: number) {
    const last = this.pts[0];
    if (last && last.distanceToSquared(p) > 64) this.pts = []; // lompatan besar (ronde baru / layar tertunda): mulai ulang
    if (!this.pts[0] || this.pts[0].distanceToSquared(p) > 0.04) { this.pts.unshift(p.clone()); if (this.pts.length > this.n) this.pts.pop(); }
    else this.pts[0].copy(p);
    const P = this.pts, w = 1.25 * this.width;
    for (let i = 0; i < this.n; i++) {
      const q = P[Math.min(i, P.length - 1)] || p, nx = P[Math.min(i + 1, P.length - 1)] || q;
      let dx = q.x - nx.x, dz = q.z - nx.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const k = i / (this.n - 1), ww = w * (1 - k * 0.7);
      const ex = -dz * ww, ez = dx * ww;
      this.pos.set([q.x + ex, q.y, q.z + ez], i * 6); this.pos.set([q.x - ex, q.y, q.z - ez], i * 6 + 3);
      const al = i < P.length ? Math.pow(1 - k, 1.6) * 0.85 * strength : 0;
      this.a[i * 2] = al; this.a[i * 2 + 1] = al;
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aA as THREE.BufferAttribute).needsUpdate = true;
  }
}

/* ---------------- busur petir ---------------- */
export class Bolts {
  lines: THREE.LineSegments;
  geo = new THREE.BufferGeometry();
  pos = new Float32Array(6 * 3 * 10);
  t = 0;
  constructor(color: string) {
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(this.geo, new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lines.frustumCulled = false;
  }
  update(dt: number, c: THREE.Vector3, power: number) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.045 + Math.random() * 0.05;
    let k = 0;
    const arcs = power > 0.2 ? 3 : 0;
    for (let a = 0; a < 3; a++) {
      const a0 = Math.random() * Math.PI * 2, r0 = 2.6 + Math.random() * 0.8;
      let px = c.x + Math.cos(a0) * r0, py = c.y + 0.5 + Math.random() * 1.5, pz = c.z + Math.sin(a0) * r0;
      for (let s = 0; s < 6; s++) {
        const a1 = a0 + (s + 1) * (0.25 + Math.random() * 0.2), r1 = 3 + Math.random() * 2.2 * power;
        const nx = c.x + Math.cos(a1) * r1, ny = c.y + Math.random() * 3.2, nz = c.z + Math.sin(a1) * r1;
        if (a < arcs) { this.pos.set([px, py, pz, nx, ny, nz], k); } else this.pos.fill(0, k, k + 6);
        k += 6; px = nx; py = ny; pz = nz;
      }
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.lines.material as THREE.LineBasicMaterial).opacity = 0.4 + Math.random() * 0.6;
  }
}

/* ---------------- gelombang kejut & pilar ---------------- */
export class Rings {
  group = new THREE.Group();
  list: { m: THREE.Mesh; life: number; max: number; r0: number; r1: number }[] = [];
  geo = new THREE.RingGeometry(0.82, 1, 64);
  add(x: number, y: number, z: number, color: string, r0: number, r1: number, max = 0.5) {
    const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 6;
    this.group.add(m); this.list.push({ m, life: 0, max, r0, r1 });
  }
  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i]; o.life += dt; const u = o.life / o.max;
      if (u >= 1) { this.group.remove(o.m); (o.m.material as THREE.Material).dispose(); this.list.splice(i, 1); continue; }
      const s = o.r0 + (o.r1 - o.r0) * (1 - Math.pow(1 - u, 3)); o.m.scale.set(s, s, s);
      (o.m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - u);
    }
  }
}
export function pillar(color: string) {
  const g = new THREE.CylinderGeometry(3.2, 4.5, 70, 32, 1, true); g.translate(0, 35, 0);
  const c = document.createElement("canvas"); c.width = 4; c.height = 128;
  const x = c.getContext("2d")!, gr = x.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.4, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.4), map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 7;
  return m;
}

/* ---------------- pemancar aura ---------------- */
const C = new THREE.Color();
/** pancarkan partikel aura di sekitar gasing (pos = pusat cincin), level 0..1 */
export function emitAura(ps: Particles, kind: Aura, color: string, pos: THREE.Vector3, vel: THREE.Vector3, level: number, dt: number, acc: { v: number }) {
  const rate = (kind === "petal" ? 16 : kind === "frost" ? 30 : kind === "star" ? 26 : kind === "flame" ? 70 : kind === "ember" ? 40 : kind === "shadow" ? 34 : kind === "prism" ? 34 : 30) * (0.35 + level * 0.9);
  acc.v += rate * dt;
  C.set(color);
  while (acc.v >= 1) {
    acc.v -= 1;
    const a = Math.random() * Math.PI * 2, r = 2.4 + Math.random() * 1.2;
    const x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r, y = pos.y + (Math.random() - 0.3) * 1.6;
    // tangensial (ikut putaran)
    const tx = Math.sin(a), tz = -Math.cos(a);
    const sp = 6 + level * 16;
    switch (kind) {
      case "spark": ps.add({ x, y, z, vx: tx * sp * 1.6 + vel.x * 0.4, vy: 6 + Math.random() * 10, vz: tz * sp * 1.6 + vel.z * 0.4, max: 0.35 + Math.random() * 0.3, size: 0.9, r: C.r, g: C.g, b: C.b * 0.8, grav: 60, drag: 1.5, tw: 40 }); break;
      case "ember": ps.add({ x, y, z, vx: tx * 3 + (Math.random() - 0.5) * 4, vy: 8 + Math.random() * 8, vz: tz * 3 + (Math.random() - 0.5) * 4, max: 0.7 + Math.random() * 0.6, size: 1.1, r: 1, g: 0.35 + Math.random() * 0.35, b: 0.05, drag: 1.2, grav: -4 }); break;
      case "flame": ps.add({ x: pos.x + Math.cos(a) * 1.8, y: pos.y + 0.5, z: pos.z + Math.sin(a) * 1.8, vx: tx * 8 - vel.x * 0.3, vy: 14 + Math.random() * 10, vz: tz * 8 - vel.z * 0.3, max: 0.32 + Math.random() * 0.25, size: 3.2 + Math.random() * 1.5, r: 1, g: 0.32 + Math.random() * 0.25, b: 0.05, drag: 2.5 }); break;
      case "frost": ps.add({ x, y: y + 1, z, vx: tx * 2, vy: -1 - Math.random() * 3, vz: tz * 2, max: 0.9 + Math.random() * 0.6, size: 0.7 + Math.random() * 0.5, r: C.r, g: C.g, b: C.b, drag: 0.8, tw: 18 }); break;
      case "petal": ps.add({ x, y: y + 2, z, vx: tx * 7 + vel.x * 0.3, vy: 2 + Math.random() * 3, vz: tz * 7 + vel.z * 0.3, max: 1.4 + Math.random() * 0.8, size: 1.5, r: 1, g: 0.66 + Math.random() * 0.15, b: 0.82, drag: 1.0, grav: 3, tw: 9 }); break;
      case "shadow": ps.add({ x, y, z, vx: tx * 4 - vel.x * 0.4, vy: 4 + Math.random() * 3, vz: tz * 4 - vel.z * 0.4, max: 0.8 + Math.random() * 0.5, size: 3 + Math.random() * 2, r: C.r * 0.6, g: C.g * 0.4, b: C.b, drag: 1.4 }); break;
      case "star": ps.add({ x: pos.x + Math.cos(a) * (r + 1.5), y: y + 1, z: pos.z + Math.sin(a) * (r + 1.5), vx: tx * 9, vy: (Math.random() - 0.5) * 3, vz: tz * 9, max: 0.8 + Math.random() * 0.6, size: 0.8 + Math.random() * 0.8, r: C.r, g: C.g, b: C.b, drag: 1.2, tw: 25 }); break;
      case "prism": { const h = Math.random(); C.setHSL(h, 1, 0.6); ps.add({ x, y, z, vx: tx * sp, vy: 4 + Math.random() * 5, vz: tz * sp, max: 0.6 + Math.random() * 0.4, size: 1.1, r: C.r, g: C.g, b: C.b, drag: 1.6, tw: 30 }); C.set(color); break; }
      case "bolt": ps.add({ x, y, z, vx: tx * sp * 2, vy: 5 + Math.random() * 8, vz: tz * sp * 2, max: 0.18 + Math.random() * 0.15, size: 0.7, r: C.r, g: C.g, b: 1, drag: 2, tw: 60 }); break;
    }
  }
}

/** semburan percikan benturan */
export function sparks(ps: Particles, x: number, y: number, z: number, s: number, color: string) {
  C.set(color);
  const n = Math.min(36, 6 + Math.round(s / 10));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 25 + Math.random() * (30 + s * 0.4);
    ps.add({ x, y, z, vx: Math.cos(a) * sp, vy: 10 + Math.random() * 30, vz: Math.sin(a) * sp, max: 0.25 + Math.random() * 0.35, size: 0.6 + Math.random() * 0.6, r: C.r, g: C.g * (0.8 + Math.random() * 0.2), b: C.b * 0.8, grav: 160, drag: 2.2 });
  }
  ps.add({ x, y, z, max: 0.12, size: 5 + s * 0.02, r: C.r, g: C.g, b: C.b });
}
