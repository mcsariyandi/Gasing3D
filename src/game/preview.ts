/* Gambar toko dibuat dari model 3D asli dengan material yang sama persis seperti saat bermain,
   dan pratinjau hidup (gasing berputar + jejak + aura) sebelum membeli. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildTop, getTopGeometry, RING_Y } from "./model";
import type { TopType } from "./engine";
import { makeMat, shaderTime, type Skin, type ArenaSkin } from "./skins";
import { Particles, Trail, Bolts, emitAura, softDot } from "./fx";

let R: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null;
function shared() {
  if (R) return R;
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(256, 256, false);
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(10, 20, 14); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc4ff, 0.8); rim.position.set(-12, 8, -10); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x302820, 0.25));
  const cam = new THREE.PerspectiveCamera(30, 1, 1, 200);
  R = { r, scene, cam };
  return R;
}
let queue = Promise.resolve();
const cache = new Map<string, string>();
/** gambar 3/4 gasing (dataURL), diantrekan supaya tidak berebut renderer */
export function topThumb(s: Skin, model = "lebah", type: TopType = "balance"): Promise<string> {
  const key = s.id + (s.id === "custom" ? JSON.stringify(s.parts) : "") + "|" + model + (model === "lebah" ? "" : type);
  const have = cache.get(key); if (have) return Promise.resolve(have);
  const job = queue.then(async () => {
    const hv = cache.get(key); if (hv) return hv;
    const geo = await getTopGeometry(model, type);
    const { r, scene, cam } = shared();
    const tm = buildTop(geo, s, false, false, model);
    tm.spin.rotation.y = 0.5; tm.tilt.rotation.z = 0.08;
    scene.add(tm.root);
    let glow: THREE.Mesh | null = null;
    if (s.fx.glow || s.tier >= 3) {
      glow = new THREE.Mesh(new THREE.CircleGeometry(7, 32), new THREE.MeshBasicMaterial({ map: softDot(), color: new THREE.Color(s.fx.glow || s.fx.trail || "#ffffff"), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.set(0, 2.4, -3); scene.add(glow);
    }
    cam.position.set(0, 11.5, 14.5); cam.lookAt(0, 2.0, 0);
    shaderTime.value = 3.7;
    r.setClearColor(0x000000, 0);
    r.render(scene, cam);
    const url = r.domElement.toDataURL("image/png");
    scene.remove(tm.root); if (glow) scene.remove(glow);
    cache.set(key, url);
    return url;
  });
  queue = job.then(() => undefined, () => undefined);
  return job;
}
export function arenaThumb(a: ArenaSkin): Promise<string> {
  const key = "arena-" + a.id;
  const have = cache.get(key); if (have) return Promise.resolve(have);
  const job = queue.then(() => {
    const { r, scene, cam } = shared();
    const g = new THREE.Group();
    const pts: THREE.Vector2[] = []; for (let i = 0; i <= 24; i++) { const rr = (i / 24) * 10; pts.push(new THREE.Vector2(rr, (rr / 10) ** 2 * 2)); }
    pts.push(new THREE.Vector2(10, 3.4), new THREE.Vector2(12, 3.4), new THREE.Vector2(12.4, 0));
    const lg = new THREE.LatheGeometry(pts, 64); const idx = lg.index!; for (let i = 0; i < idx.count; i += 3) { const x = idx.getX(i); idx.setX(i, idx.getX(i + 2)); idx.setX(i + 2, x); } lg.computeVertexNormals();
    g.add(new THREE.Mesh(lg, makeMat(a.bowl)));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(11, 0.9, 12, 64), makeMat(a.rim)); rim.rotation.x = Math.PI / 2; rim.position.y = 3.2; g.add(rim);
    if (a.neon) { const n = new THREE.Mesh(new THREE.TorusGeometry(12.1, 0.12, 6, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(a.neon).multiplyScalar(2) })); n.rotation.x = Math.PI / 2; n.position.y = 3.2; g.add(n); }
    scene.add(g);
    cam.position.set(0, 21, 21); cam.lookAt(0, 0.5, 0);
    r.setClearColor(0x000000, 0); r.render(scene, cam);
    const url = r.domElement.toDataURL("image/png");
    scene.remove(g);
    cache.set(key, url); return url;
  });
  queue = job.then(() => undefined, () => undefined);
  return job;
}

/** pratinjau hidup di toko: gasing berputar mengelilingi alas kecil, lengkap dengan efeknya */
export class LivePreview {
  r: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(34, 1, 1, 300);
  raf = 0;
  yaw = 0.4; drag: { x: number; yaw: number } | null = null;
  t = 0;
  ps = new Particles(600);
  trail: Trail | null = null;
  bolts: Bolts | null = null;
  acc = { v: 0 }; acc2 = { v: 0 };
  top: Awaited<ReturnType<typeof buildTop>> | null = null;
  constructor(public canvas: HTMLCanvasElement, public skin: Skin, public model = "lebah", public type: TopType = "balance") {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
    this.r = r;
    this.scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(10, 30, 14); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 0.8); rim.position.set(-12, 10, -14); this.scene.add(rim);
    this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x302820, 0.25));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.2, 1.2, 64), new THREE.MeshPhysicalMaterial({ color: 0x20252d, roughness: 0.35, clearcoat: 0.6 }));
    base.position.y = -0.6; this.scene.add(base);
    const sh = new THREE.Mesh(new THREE.CircleGeometry(4, 32), new THREE.MeshBasicMaterial({ map: softDot(), color: 0, transparent: true, opacity: 0.6, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; sh.name = "sh"; this.scene.add(sh);
    this.scene.add(this.ps.pts);
    if (skin.fx.trail) { this.trail = new Trail(skin.fx.trail, skin.fx.trail2, skin.fx.trailW || 1); this.scene.add(this.trail.mesh); }
    if (skin.fx.aura === "bolt") { this.bolts = new Bolts(skin.fx.auraColor || "#9fe9ff"); this.scene.add(this.bolts.lines); }
    getTopGeometry(model, type).then((geo) => { this.top = buildTop(geo, skin, false, false, model); this.scene.add(this.top.root); });
    const down = (e: PointerEvent) => { this.drag = { x: e.clientX, yaw: this.yaw }; };
    const move = (e: PointerEvent) => { if (this.drag) this.yaw = this.drag.yaw - (e.clientX - this.drag.x) * 0.01; };
    const up = () => { this.drag = null; };
    canvas.addEventListener("pointerdown", down); window.addEventListener("pointermove", move); window.addEventListener("pointerup", up);
    this.cleanup = () => { canvas.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    const loop = () => { this.raf = requestAnimationFrame(loop); this.frame(); };
    loop();
  }
  cleanup = () => {};
  frame() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(w * this.r.getPixelRatio())) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.ps.setScale(h); }
    const dt = 1 / 60; this.t += dt; shaderTime.value += dt;
    if (!this.drag) this.yaw += dt * 0.15;
    this.cam.position.set(Math.sin(this.yaw) * 21, 13, Math.cos(this.yaw) * 21); this.cam.lookAt(0, 2.2, 0);
    if (this.top) {
      const a = this.t * 1.6, rr = 3.6, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      this.top.root.position.set(x, 0, z);
      this.top.spin.rotation.y = -this.t * 32;
      this.top.tilt.quaternion.setFromAxisAngle(new THREE.Vector3(Math.sin(this.t * 3), 0, -Math.cos(this.t * 3)), 0.05);
      (this.top.blur.material as THREE.MeshBasicMaterial).opacity = 0.32;
      this.scene.getObjectByName("sh")!.position.set(x + 0.5, 0.02, z + 0.3);
      const P = new THREE.Vector3(x, RING_Y, z), V = new THREE.Vector3(-Math.sin(a) * rr * 1.6, 0, Math.cos(a) * rr * 1.6);
      this.trail?.push(new THREE.Vector3(x, RING_Y - 0.2, z), 1);
      const s = this.skin;
      if (s.fx.aura) emitAura(this.ps, s.fx.aura, s.fx.auraColor || "#fff", P, V, 0.9, dt, this.acc);
      if (s.fx.aura2) emitAura(this.ps, s.fx.aura2, s.fx.auraColor || "#fff", P, V, 0.6, dt, this.acc2);
      this.bolts?.update(dt, P, 1);
    }
    this.ps.update(dt);
    this.r.render(this.scene, this.cam);
  }
  destroy() { cancelAnimationFrame(this.raf); this.cleanup(); this.r.dispose(); this.r.forceContextLoss(); }
}
