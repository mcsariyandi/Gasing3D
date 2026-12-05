/* Tampilan 3D: arena mangkuk plastik di atas meja, pantulan lingkungan ruangan, gasing PBR dari model asli,
   bayangan kontak, buram putaran, jejak, aura, percikan, dan kamera orbit yang nyaman untuk layar portrait. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ARENA_R, pocketAngles, bowlY, ringCenter, type Arena, type Engine, type TopType } from "./engine";
import { arenaById, makeMat, shaderTime, type Skin, type ArenaSkin } from "./skins";
import { buildTop, getTopGeometry, RING_Y, type TopMesh } from "./model";
import { Particles, Trail, Bolts, Rings, emitAura, sparks, softDot, pillar } from "./fx";

export type Quality = "high" | "med" | "low";
const WALL_H = 3.2, RIM_W = 4.5;

type TV = { tm: TopMesh; skin: Skin; trail: Trail | null; acc: { v: number }; acc2: { v: number }; bolts: Bolts | null; shadow: THREE.Mesh; glow: THREE.Mesh | null; lastPos: THREE.Vector3; fall: number; hidden: boolean; marker: THREE.Mesh };

export class View {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  tops: TV[] = [];
  ps: Particles;
  hitPs: Particles;
  rings = new Rings();
  cam = { yaw: 0, pitch: 0.98, dist: 70, tx: 0, ty: 0, tz: 0 };
  goal: Partial<typeof this.cam> = {};
  shake = 0;
  pillars: { m: THREE.Mesh; t: number }[] = [];
  low: boolean;
  arenaGroup = new THREE.Group();
  private clock = new THREE.Clock();
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(public canvas: HTMLCanvasElement, public quality: Quality, public arenaCfg: Arena, public arenaSkin: string) {
    this.low = quality === "low";
    const r = new THREE.WebGLRenderer({ canvas, antialias: quality !== "low", powerPreference: "high-performance" });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === "high" ? 2 : quality === "med" ? 1.5 : 1));
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = quality !== "low"; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;
    this.camera = new THREE.PerspectiveCamera(46, 1, 1, 900);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.6;
    this.scene.background = new THREE.Color(0x0c0e13);
    this.scene.fog = new THREE.Fog(0x0c0e13, 260, 600);
    // lampu sorot atas arena + lampu isi
    const key = new THREE.DirectionalLight(0xfff2e0, 1.9);
    key.position.set(22, 80, 30); key.castShadow = quality !== "low";
    key.shadow.mapSize.set(quality === "high" ? 2048 : 1024, quality === "high" ? 2048 : 1024);
    const sc = key.shadow.camera as THREE.OrthographicCamera; sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 20; sc.far = 160;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 4;
    this.scene.add(key);
    const fill = new THREE.HemisphereLight(0xbfd6ff, 0x1a1410, 0.3); this.scene.add(fill);
    const rim = new THREE.DirectionalLight(0x9fc4ff, 0.7); rim.position.set(-40, 30, -50); this.scene.add(rim);
    this.ps = new Particles(quality === "low" ? 500 : 1400);
    this.hitPs = new Particles(500);
    this.scene.add(this.ps.pts, this.hitPs.pts, this.rings.group, this.arenaGroup);
    this.buildArena(arenaById(arenaSkin));
    this.buildRoom();
    this.resize();
  }

  /* ---------------- arena ---------------- */
  buildArena(sk: ArenaSkin) {
    const g = this.arenaGroup; g.clear();
    const A = this.arenaCfg, R = ARENA_R;
    // mangkuk: profil lathe dari tengah sampai kaki dinding
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 48; i++) { const r = (i / 48) * R; pts.push(new THREE.Vector2(r, bowlY(r, A))); }
    const bowlGeo = new THREE.LatheGeometry(pts, 96);
    // lathe menghadap ke dalam; balik normal agar sisi atas terlihat
    const idx = bowlGeo.index!; for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i); idx.setX(i, idx.getX(i + 2)); idx.setX(i + 2, a); }
    bowlGeo.computeVertexNormals();
    const bowlMat = makeMat(sk.bowl, this.low);
    const nm = grooveNormal(); bowlMat.normalMap = nm; bowlMat.normalScale.set(0.35, 0.35);
    // UV lathe: u = sudut, v = jari-jari → alur melingkar halus
    const bowl = new THREE.Mesh(bowlGeo, bowlMat); bowl.receiveShadow = true; g.add(bowl);
    // lingkaran tengah (stiker logo arena)
    const center = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), new THREE.MeshPhysicalMaterial({ map: centerLogo(sk.neon || "#f0b45a"), roughness: 0.35, clearcoat: 0.6, transparent: true }));
    center.rotation.x = -Math.PI / 2; center.position.y = 0.03; center.receiveShadow = true; g.add(center);
    // dinding dengan 3 celah
    const wallTop = bowlY(R, A) + WALL_H, rimMat = makeMat(sk.rim, this.low);
    const POCKETS = pocketAngles(A);
    const pw = POCKETS.length ? A.pocketW : 0;
    const segs: [number, number][] = [];
    if (pw > 0) {
      const sorted = [...POCKETS].sort((a, b) => a - b);
      const n = sorted.length;
      for (let i = 0; i < n; i++) { const a0 = sorted[i] + pw, a1 = (i < n - 1 ? sorted[i + 1] : sorted[0] + Math.PI * 2) - pw; segs.push([a0, a1]); }
    } else segs.push([0, Math.PI * 2]);
    for (const [a0, a1] of segs) {
      const shape = new THREE.Shape(); // penampang dinding (r, y)
      const yb = bowlY(R, A) - 0.4;
      shape.moveTo(R, yb); shape.lineTo(R, wallTop - 0.4); shape.quadraticCurveTo(R, wallTop, R + 0.6, wallTop);
      shape.lineTo(R + RIM_W, wallTop); shape.lineTo(R + RIM_W + 0.8, wallTop - 1); shape.lineTo(R + RIM_W + 1.2, -2.6); shape.lineTo(R + 1, -2.6); shape.lineTo(R + 1, yb);
      const pts2 = shape.getPoints(6).map((p) => new THREE.Vector2(p.x, p.y));
      const lg = new THREE.LatheGeometry(pts2, Math.max(8, Math.round((a1 - a0) * 26)), -a1 + Math.PI / 2, a1 - a0);
      const wall = new THREE.Mesh(lg, rimMat); wall.castShadow = !this.low; wall.receiveShadow = true; g.add(wall);
    }
    if (pw > 0) for (const p of POCKETS) {
      // celah: jalur miring keluar + bak penampung
      const lip = new THREE.Mesh(new THREE.BoxGeometry(RIM_W + 1.5, 0.8, 2 * Math.sin(pw) * R * 0.98), rimMat);
      const cx = Math.cos(p) * (R + (RIM_W + 1.5) / 2 - 0.5), cz = Math.sin(p) * (R + (RIM_W + 1.5) / 2 - 0.5);
      lip.position.set(cx, bowlY(R, A) - 0.2, cz); lip.rotation.y = -p; lip.receiveShadow = true; g.add(lip);
      const tr = R + RIM_W + 4.2;
      const tray = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 2 * Math.sin(pw) * R * 1.1), rimMat);
      tray.position.set(Math.cos(p) * tr, -1.9, Math.sin(p) * tr); tray.rotation.y = -p; tray.receiveShadow = true; tray.castShadow = !this.low; g.add(tray);
      const trayIn = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 2 * Math.sin(pw) * R * 0.95), new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 0.9 }));
      trayIn.position.set(Math.cos(p) * tr, -1.05, Math.sin(p) * tr); trayIn.rotation.y = -p; trayIn.receiveShadow = true; g.add(trayIn);
    }
    if (sk.neon) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R + RIM_W + 0.5, 0.18, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(sk.neon).multiplyScalar(2.2) }));
      ring.rotation.x = Math.PI / 2; ring.position.y = wallTop - 0.9; g.add(ring);
      const ring2 = ring.clone(); ring2.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(sk.id === "neon" ? "#ff2fd6" : sk.neon).multiplyScalar(2) }); ring2.scale.setScalar((R + 0.2) / (R + RIM_W + 0.5)); ring2.position.y = wallTop + 0.05; g.add(ring2);
    }
  }

  private buildRoom() {
    // meja lebar & gelap di bawah arena
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const x = c.getContext("2d")!, gr = x.createRadialGradient(256, 256, 30, 256, 256, 256);
    gr.addColorStop(0, "#262b33"); gr.addColorStop(0.45, "#15181e"); gr.addColorStop(1, "#0a0c10");
    x.fillStyle = gr; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`; x.fillRect(Math.random() * 512, Math.random() * 512, 1, 1); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(220, 64), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2.62; floor.receiveShadow = true;
    this.scene.add(floor);
    // cahaya sorot lembut di lantai
    const spot = new THREE.Mesh(new THREE.CircleGeometry(48, 48), new THREE.MeshBasicMaterial({ map: softDot(), color: 0x6a7a90, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    spot.rotation.x = -Math.PI / 2; spot.position.y = -2.58; this.scene.add(spot);
  }

  /* ---------------- gasing ---------------- */
  async addTops(skins: Skin[], models: string[] = [], types: TopType[] = []) {
    const geos = await Promise.all(skins.map((_, i) => getTopGeometry(models[i] || "lebah", types[i] || "balance")));
    const shadowTex = softDot();
    skins.forEach((s, i) => {
      const tm = buildTop(geos[i], s, this.low, this.quality === "high", models[i] || "lebah");
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(4.2, 32), new THREE.MeshBasicMaterial({ map: shadowTex, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 2;
      let glow: THREE.Mesh | null = null;
      if (s.fx.glow) {
        glow = new THREE.Mesh(new THREE.CircleGeometry(8, 32), new THREE.MeshBasicMaterial({ map: shadowTex, color: new THREE.Color(s.fx.glow), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
        glow.rotation.x = -Math.PI / 2; glow.renderOrder = 2; this.scene.add(glow);
      }
      const trail = s.fx.trail && !(this.low && s.tier < 3) ? new Trail(s.fx.trail, s.fx.trail2, s.fx.trailW || 1) : null;
      if (trail) this.scene.add(trail.mesh);
      const bolts = s.fx.aura === "bolt" ? new Bolts(s.fx.auraColor || "#9fe9ff") : null;
      if (bolts) this.scene.add(bolts.lines);
      // penanda warna pemain (cincin tipis di bawah gasing)
      const marker = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.1, 48), new THREE.MeshBasicMaterial({ color: PLAYER_COLORS[i % 4], transparent: true, opacity: 0.0, depthWrite: false }));
      marker.rotation.x = -Math.PI / 2; marker.renderOrder = 2; this.scene.add(marker);
      tm.root.visible = false; shadow.visible = false;
      this.scene.add(tm.root, shadow);
      this.tops[i] = { tm, skin: s, trail, acc: { v: 0 }, acc2: { v: 0 }, bolts, shadow, glow, lastPos: new THREE.Vector3(), fall: 0, hidden: true, marker };
    });
  }

  /** ganti model/tipe/skin satu gasing (saat bidik) */
  async replaceTop(i: number, s: Skin, model: string, type: TopType) {
    const v = this.tops[i]; if (!v) return;
    const geo = await getTopGeometry(model, type);
    const tm = buildTop(geo, s, this.low, this.quality === "high", model);
    tm.root.visible = false;
    this.scene.remove(v.tm.root); this.scene.add(tm.root);
    v.tm = tm; v.skin = s;
  }

  /** samakan tampilan dengan keadaan fisika */
  sync(e: Engine, dt: number, markers: boolean) {
    shaderTime.value += dt;
    const P = new THREE.Vector3(), V = new THREE.Vector3();
    e.tops.forEach((t, i) => {
      const v = this.tops[i]; if (!v) return;
      const vis = t.state !== "wait" && !(t.state === "out" && t.outT > 2.2);
      v.tm.root.visible = vis; v.shadow.visible = vis && t.state !== "out";
      if (v.glow) v.glow.visible = vis && t.state === "spin";
      v.marker.visible = vis && markers && t.state === "spin";
      if (!vis) { v.trail?.reset(); if (v.trail) v.trail.mesh.visible = false; if (v.bolts) v.bolts.lines.visible = false; return; }
      const r = Math.hypot(t.x, t.z), gy = t.state === "out" ? bowlY(ARENA_R, this.arenaCfg) : bowlY(Math.min(r, ARENA_R), this.arenaCfg);
      const y = gy + t.y;
      v.tm.root.position.set(t.x, y, t.z);
      // sumbu miring langsung dari fisika (presesi, goyang, jatuh)
      let a = Math.hypot(t.tx, t.tz), dx = a > 1e-5 ? t.tx / a : 1, dz = a > 1e-5 ? t.tz / a : 0;
      if (t.state === "out") { a = Math.min(1.4, a + t.outT * 2.5); const sp = Math.hypot(t.vx, t.vz) || 1; dx = t.vx / sp; dz = t.vz / sp; }
      a = Math.min(a, 1.4);
      v.tm.tilt.quaternion.setFromAxisAngle(new THREE.Vector3(dz, 0, -dx), a);
      // gasing berputar di ujungnya: angkat bila tepi cincin akan menembus lantai
      v.tm.tilt.position.y = Math.max(0, v.tm.R * 0.98 * Math.sin(a) - v.tm.h * Math.cos(a) + 0.35 * Math.sin(a));
      v.tm.spin.rotation.y = -t.spin;
      const frac = t.state === "spin" ? Math.min(1, t.w / 650) : t.state === "down" ? Math.max(0, Math.min(0.2, t.w / 900)) : 0.2;
      (v.tm.blur.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (frac - 0.15) * 0.62);
      const [cx, cz] = ringCenter(t);
      v.shadow.position.set(cx + 0.6, gy + 0.06, cz + 0.4);
      v.shadow.scale.setScalar(1 + Math.min(0.35, a * 0.3));
      (v.shadow.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.max(0.2, 1 - t.y / 6);
      v.marker.position.set(t.x, gy + 0.08, t.z); (v.marker.material as THREE.MeshBasicMaterial).opacity = 0.75;
      if (v.glow) { v.glow.position.set(cx, gy + 0.08, cz); (v.glow.material as THREE.MeshBasicMaterial).opacity = 0.18 + 0.32 * frac; }
      const ry = y + v.tm.h * Math.cos(Math.min(a, 1.4)) + v.tm.tilt.position.y;
      P.set(cx, ry, cz); V.set(t.vx, 0, t.vz);
      if (v.trail) { v.trail.mesh.visible = t.state === "spin"; v.trail.push(new THREE.Vector3(cx, ry - 0.2, cz), Math.min(1, frac * 1.3)); }
      // cincin menggesek lantai saat hampir jatuh: percikan
      if (t.state === "spin" && t.scrape > 0.1 && Math.random() < dt * 40 * t.scrape) {
        const ex = cx + dx * v.tm.R * 0.9, ez = cz + dz * v.tm.R * 0.9;
        for (let k = 0; k < 3; k++) { const q = Math.random() * 6.28; this.hitPs.add({ x: ex, y: gy + 0.2, z: ez, vx: Math.cos(q) * 30 - dz * 40, vy: 8 + Math.random() * 14, vz: Math.sin(q) * 30 + dx * 40, max: 0.25, size: 0.6, r: 1, g: 0.8, b: 0.5, grav: 140, drag: 2 }); }
      }
      if (t.state === "spin" && v.skin.fx.aura) {
        const lvl = frac + (t.sp > 0 ? 0.8 : 0);
        emitAura(this.ps, v.skin.fx.aura === "bolt" ? "bolt" : v.skin.fx.aura, v.skin.fx.auraColor || "#ffffff", P, V, lvl, dt * (this.low ? 0.5 : 1), v.acc);
        if (v.skin.fx.aura2) emitAura(this.ps, v.skin.fx.aura2, v.skin.fx.auraColor || "#ffffff", P, V, lvl * 0.6, dt * (this.low ? 0.5 : 1), v.acc2);
      }
      if (v.bolts) { v.bolts.lines.visible = t.state === "spin"; if (t.state === "spin") v.bolts.update(dt, P, frac + (t.sp > 0 ? 1 : 0)); }
      // jurus aktif: kilau di sekitar gasing
      if (t.sp > 0 && t.state === "spin" && Math.random() < dt * 30) {
        const col = v.skin.fx.auraColor || v.skin.fx.clash || "#ffe0a0";
        const c = new THREE.Color(col);
        const a = Math.random() * 6.28;
        this.ps.add({ x: t.x + Math.cos(a) * 3.5, y: y + 1 + Math.random() * 3, z: t.z + Math.sin(a) * 3.5, vx: Math.sin(a) * 18, vy: 6, vz: -Math.cos(a) * 18, max: 0.4, size: 1.6, r: c.r, g: c.g, b: c.b, drag: 2 });
      }
      v.lastPos.copy(P);
    });
  }

  /** efek peristiwa fisika */
  burst(kind: "hit" | "wall" | "launch" | "out" | "special" | "down", x: number, z: number, s: number, color = "#ffd59a", big = false) {
    const y = bowlY(Math.min(Math.hypot(x, z), ARENA_R), this.arenaCfg) + RING_Y; // RING_Y: tinggi cincin rata-rata
    if (kind === "hit") { sparks(this.hitPs, x, y, z, s, color); if (s > 90) { this.rings.add(x, y - 1.5, z, color, 1, 7 + s * 0.02, 0.35); this.shake = Math.min(1, this.shake + s / 260); } }
    else if (kind === "wall") sparks(this.hitPs, x, y - 1, z, s * 0.5, "#ffd9a0");
    else if (kind === "launch") { this.rings.add(x, y - 3, z, color, 1, big ? 22 : 8, big ? 0.8 : 0.45); if (big) { this.rings.add(x, y - 2.5, z, "#ffffff", 1, 14, 0.6); for (let i = 0; i < 50; i++) { const a = Math.random() * 6.28, sp = 30 + Math.random() * 50; const c = new THREE.Color(color); this.ps.add({ x, y, z, vx: Math.cos(a) * sp, vy: 10 + Math.random() * 25, vz: Math.sin(a) * sp, max: 0.6 + Math.random() * 0.4, size: 1.4, r: c.r, g: c.g, b: c.b, drag: 2.2, grav: 20 }); } } }
    else if (kind === "out") { this.rings.add(x, y, z, "#ffffff", 2, 16, 0.6); sparks(this.hitPs, x, y, z, 180, "#ffffff"); this.shake = 1; }
    else if (kind === "special") { this.rings.add(x, y - 2, z, color, 2, 14, 0.55); this.rings.add(x, y - 2, z, color, 1, 9, 0.4); }
    else if (kind === "down") { for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; this.hitPs.add({ x, y: y - 2.5, z, vx: Math.cos(a) * 12, vy: 4, vz: Math.sin(a) * 12, max: 0.5, size: 2.4, r: 0.4, g: 0.4, b: 0.45, drag: 3 }); } }
  }
  winPillar(i: number, e: Engine) {
    const v = this.tops[i]; const t = e.tops[i]; if (!v || !t) return;
    const m = pillar(v.skin.fx.glow || v.skin.fx.trail || "#ffffff");
    m.position.set(t.x, bowlY(Math.hypot(t.x, t.z), this.arenaCfg), t.z);
    this.scene.add(m); this.pillars.push({ m, t: 0 });
    this.burst("launch", t.x, t.z, 0, v.skin.fx.glow || "#ffffff", true);
  }

  /* ---------------- penanda posisi luncur ---------------- */
  private ghostMap = new Map<number, { g: THREE.Group; arrow: THREE.Mesh; ring: THREE.Mesh }>();
  setGhost(i: number, on: boolean, ang = 0, style = 0, r = 17, color = "#ffd48c") {
    let G = this.ghostMap.get(i);
    if (!on) { if (G) G.g.visible = false; return; }
    if (!G) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.3, 4.0, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      const shape = new THREE.Shape(); shape.moveTo(-0.9, 0); shape.lineTo(0.9, 0); shape.lineTo(0.9, 5); shape.lineTo(2.2, 5); shape.lineTo(0, 8); shape.lineTo(-2.2, 5); shape.lineTo(-0.9, 5); shape.closePath();
      const arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
      arrow.rotation.x = -Math.PI / 2; arrow.position.y = 0.05;
      const ag = new THREE.Group(); ag.add(arrow);
      g.add(ring, ag); g.renderOrder = 8;
      this.scene.add(g);
      G = { g, arrow, ring }; this.ghostMap.set(i, G);
    }
    G.g.visible = true;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r;
    G.g.position.set(x, bowlY(r, this.arenaCfg) + 0.12, z);
    // arah awal: ke tengah (lurus/lembut) atau menyamping (miring)
    const inward = Math.atan2(-z, -x), side = style === 1 ? 1.3 : style === 2 ? 0 : 0.38;
    G.arrow.parent!.rotation.y = -Math.PI / 2 - (inward + side); // panah menunjuk -z lokal → putar ke arah luncur
    G.arrow.scale.setScalar(style === 2 ? 0.6 : 1);
    G.ring.scale.setScalar(1 + Math.sin(performance.now() / 180) * 0.06);
  }

  /** titik di lantai arena dari koordinat layar */
  pickArena(cx: number, cy: number) {
    const rc = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector2(((cx - rc.left) / rc.width) * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(this.plane, p) ? p : null;
  }
  /** posisi layar (px) dari titik dunia */
  toScreen(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    const rc = this.canvas.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * rc.width, y: (-v.y * 0.5 + 0.5) * rc.height, vis: v.z < 1 };
  }

  /* ---------------- kamera ---------------- */
  fitDist() {
    const a = this.camera.aspect, half = ARENA_R + RIM_W + 4;
    const vf = (this.camera.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * a);
    return Math.max(half / Math.tan(hf / 2), (half * 0.85) / Math.tan(vf / 2)) * 1.02;
  }
  resetCamera(yaw = 0, pitch = 0.98) { this.goal = { yaw, pitch, dist: this.fitDist() * (pitch > 1.3 ? 0.92 : 1), tx: 0, tz: 0 }; }
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.ps.setScale(h); this.hitPs.setScale(h);
    if (!this.goal.dist) this.cam.dist = this.fitDist();
  }

  render() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const c = this.cam;
    for (const k of Object.keys(this.goal) as (keyof typeof c)[]) {
      const g = this.goal[k]!;
      if (k === "yaw") { let d = g - c.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; c.yaw += d * Math.min(1, dt * 4); if (Math.abs(d) < 0.002) delete this.goal[k]; }
      else { c[k] += (g - c[k]) * Math.min(1, dt * 4); if (Math.abs(g - c[k]) < 0.01) delete this.goal[k]; }
    }
    c.pitch = Math.max(0.3, Math.min(1.45, c.pitch));
    c.dist = Math.max(30, Math.min(320, c.dist));
    const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.8 : 0, sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 0.8 : 0;
    this.shake = Math.max(0, this.shake - dt * 3);
    const cp = Math.cos(c.pitch);
    // yaw 0 = pemain di bawah layar (arah +z)
    this.camera.position.set(c.tx + Math.sin(c.yaw) * cp * c.dist + sx, c.ty + Math.sin(c.pitch) * c.dist + sy, c.tz + Math.cos(c.yaw) * cp * c.dist);
    this.camera.lookAt(c.tx, c.ty - 2, c.tz);
    this.ps.update(dt); this.hitPs.update(dt); this.rings.update(dt);
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const p = this.pillars[i]; p.t += dt;
      (p.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(1, p.t * 3) * (1 - Math.max(0, p.t - 1.6) / 1.2));
      p.m.rotation.y += dt * 2;
      if (p.t > 2.8) { this.scene.remove(p.m); this.pillars.splice(i, 1); }
    }
    this.renderer.render(this.scene, this.camera);
    return dt;
  }
  destroy() {
    this.renderer.dispose();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry && !(m.parent && (m.parent as any).isGroup && m.name)) m.geometry.dispose?.(); });
  }
}

export const PLAYER_COLORS = ["#ffd04a", "#4ab8ff", "#ff5f6d", "#7dea6b"];

function easeOutBounce(x: number) {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
}

/** normal map alur melingkar halus (bekas cetakan plastik) untuk mangkuk */
let grooveTex: THREE.Texture | null = null;
function grooveNormal() {
  if (grooveTex) return grooveTex;
  const W = 8, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!, d = x.createImageData(W, H);
  for (let j = 0; j < H; j++) {
    const v = j / H, s = Math.sin(v * Math.PI * 2 * 46) * 0.5 + (Math.sin(v * Math.PI * 2 * 7) * 0.2);
    const ny = Math.max(-1, Math.min(1, s * 0.6));
    for (let i = 0; i < W; i++) { const k = (j * W + i) * 4; d.data[k] = 128; d.data[k + 1] = 128 + ny * 90; d.data[k + 2] = 235; d.data[k + 3] = 255; }
  }
  x.putImageData(d, 0, 0);
  grooveTex = new THREE.CanvasTexture(c); grooveTex.wrapS = grooveTex.wrapT = THREE.RepeatWrapping;
  return grooveTex;
}
/** lingkaran tengah arena: cincin & motif gasing sederhana */
const logoCache = new Map<string, THREE.Texture>();
function centerLogo(col: string) {
  const have = logoCache.get(col); if (have) return have;
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d")!;
  x.translate(256, 256);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 256); g.addColorStop(0, "#22262d"); g.addColorStop(1, "#14171c");
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, 250, 0, Math.PI * 2); x.fill();
  x.strokeStyle = col; x.lineWidth = 10; x.beginPath(); x.arc(0, 0, 232, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 3; x.globalAlpha = 0.6; x.beginPath(); x.arc(0, 0, 212, 0, Math.PI * 2); x.stroke(); x.globalAlpha = 1;
  // motif pusaran 3 lengan
  x.fillStyle = col;
  for (let k = 0; k < 3; k++) {
    x.save(); x.rotate((k * Math.PI * 2) / 3);
    x.beginPath(); x.moveTo(0, -40); x.quadraticCurveTo(120, -140, 170, -20); x.quadraticCurveTo(110, -70, 30, -10); x.closePath(); x.fill();
    x.restore();
  }
  x.beginPath(); x.arc(0, 0, 34, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#14171c"; x.beginPath(); x.arc(0, 0, 16, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  logoCache.set(col, t); return t;
}
