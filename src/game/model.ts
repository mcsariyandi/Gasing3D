/* Model gasing.
   - "lebah" (Lebah Perak): dari file 3MF yang diberikan (6 bagian, dirakit & diringankan jadi GLB ±57 rb segitiga).
   - Model lain dibuat prosedural dengan 6 bagian yang sama (ujung/dudukan, cincin putar, cakram, poros,
     cincin serang, pengunci), jadi semua skin bisa dipakai di semua model.
   - Ujung model prosedural mengikuti tipe: karet datar (Serang), bola (Bertahan), runcing (Tahan Lama), semi-datar (Seimbang).
   Normal dihitung ulang dengan batas sudut supaya permukaan halus tapi tepi gerigi tetap tajam. */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { toCreasedNormals, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PARTS, makeMat, type PartName, type Skin } from "./skins";
import { modelById, type TopType } from "./engine";

type Geo = Record<PartName, THREE.BufferGeometry>;
let glbP: Promise<Geo> | null = null;
function loadGlb() {
  if (!glbP) {
    glbP = new GLTFLoader().loadAsync("./models/gasing.glb").then((g) => {
      const out = {} as Geo;
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const name = (PARTS as readonly string[]).find((p) => m.name.startsWith(p) || m.parent?.name.startsWith(p)) as PartName | undefined;
        if (!name) return;
        let geo = m.geometry.clone();
        geo.applyMatrix4(m.matrixWorld);
        geo.scale(100, 100, 100); // meter → cm
        geo.deleteAttribute("normal");
        geo = toCreasedNormals(geo, (34 * Math.PI) / 180);
        geo.computeBoundingSphere();
        out[name] = geo;
      });
      for (const p of PARTS) if (!out[p]) throw new Error("bagian model hilang: " + p);
      return out;
    });
  }
  return glbP;
}
/** kompatibel lama: geometri model Lebah Perak */
export const loadTopGeometry = () => loadGlb();

const procCache = new Map<string, Geo>();
/** geometri 6 bagian untuk model & tipe tertentu */
export async function getTopGeometry(model: string, type: TopType = "balance"): Promise<Geo> {
  if (model === "lebah" || !modelById(model) || modelById(model).id === "lebah") return loadGlb();
  const key = model + "|" + type;
  let g = procCache.get(key);
  if (!g) { g = procedural(model, type); procCache.set(key, g); }
  return g;
}

/* ================= model prosedural ================= */
const finish = (g: THREE.BufferGeometry, angle = 32) => {
  g.deleteAttribute("normal"); g.deleteAttribute("uv");
  let o = mergeVertices(g, 1e-4);
  o = toCreasedNormals(o, (angle * Math.PI) / 180);
  o.computeBoundingSphere();
  return o;
};
const lathe = (pts: [number, number][], seg = 64) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), seg);

/** ujung + dudukan sesuai tipe */
function baseGeo(type: TopType) {
  let tip: [number, number][];
  if (type === "attack") tip = [[0.001, 0], [0.42, 0], [0.46, 0.08], [0.48, 0.32], [0.7, 0.5]];             // karet datar lebar
  else if (type === "stamina") tip = [[0.001, 0], [0.05, 0.05], [0.16, 0.42], [0.5, 0.75]];               // runcing
  else if (type === "defense") { tip = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); tip.push([Math.sin(a) * 0.48, 0.48 - Math.cos(a) * 0.48]); } tip.push([0.62, 0.62]); } // bola
  else tip = [[0.001, 0], [0.24, 0], [0.3, 0.12], [0.36, 0.42], [0.62, 0.62]];                            // semi-datar
  const body: [number, number][] = [[0.95, 0.95], [1.3, 1.1], [1.38, 1.22], [1.38, 1.42], [1.2, 1.5], [0.6, 1.52], [0.001, 1.52]];
  return finish(lathe([...tip, ...body]), 40);
}
function gearGeo() {
  const g = lathe([[1.05, 1.45], [1.34, 1.45], [1.36, 1.55], [1.36, 2.3], [1.3, 2.38], [1.05, 2.38], [1.05, 1.45]], 48);
  return finish(g, 40);
}
function coreGeo() { return finish(lathe([[0.001, 2.3], [0.58, 2.3], [0.6, 2.4], [0.6, 3.95], [0.5, 4.02], [0.001, 4.02]], 32), 40); }
function diskGeo(model: string) {
  const R = model === "piringan" ? 3.05 : model === "perisai" ? 2.55 : model === "sayap" ? 2.6 : 2.35;
  const pts: [number, number][] = model === "piringan"
    ? [[0.62, 2.35], [2.6, 2.35], [R, 2.45], [R + 0.08, 2.75], [R - 0.05, 2.9], [2.4, 2.92], [0.62, 2.92]] // cakram lebar, massa di tepi
    : [[0.62, 2.38], [R - 0.3, 2.38], [R, 2.52], [R, 2.78], [R - 0.2, 2.9], [0.62, 2.9]];
  const g = lathe(pts, 72);
  // alur miring di tepi cakram
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, z);
    if (r > R - 0.12 && y > 2.5 && y < 2.82) { const a = Math.atan2(z, x); const k = 1 + 0.035 * Math.sin(a * 18 + y * 9); pos.setXYZ(i, x * k, y, z * k); }
  }
  return finish(g, 36);
}
function capGeo(model: string) {
  const r = model === "mahkota" ? 1.15 : 1.0;
  const g = lathe([[0.001, 3.78], [r, 3.78], [r + 0.05, 3.88], [r, 4.22], [r * 0.7, 4.34], [r * 0.35, 4.42], [0.001, 4.44]], 40);
  return finish(g, 40);
}
/** garis luar cincin serang (polar), lalu diekstrusi */
function ringShape(model: string) {
  const sh = new THREE.Shape();
  const N = 360;
  const f = (a: number): number => {
    switch (model) {
      case "taring": { // 3 taring melengkung tajam
        const u = ((a / (Math.PI * 2)) * 3) % 1;
        const fang = u < 0.55 ? Math.pow(u / 0.55, 1.8) : Math.max(0, 1 - (u - 0.55) / 0.07);
        return 2.25 + fang * 0.85;
      }
      case "perisai": { // bulat tebal dengan 6 tonjolan halus
        return 2.95 + 0.2 * Math.pow(Math.max(0, Math.cos(a * 6)), 3);
      }
      case "piringan": return 3.35 - 0.03 * Math.cos(a * 24);
      case "bintang": { // bintang 5 sudut
        const u = Math.abs(((a / (Math.PI * 2)) * 5) % 1 - 0.5) * 2;
        return 2.15 + 0.9 * Math.pow(1 - u, 1.35);
      }
      case "sayap": { // 2 sayap panjang + sirip kecil
        const w = Math.pow(Math.abs(Math.cos(a)), 2.2) * 1.05;
        const fin = 0.18 * Math.pow(Math.max(0, Math.sin(a * 6)), 6);
        return 2.25 + w + fin;
      }
      case "mahkota": { // 8 gigi kecil
        const u = ((a / (Math.PI * 2)) * 8) % 1;
        return 2.62 + (u < 0.45 ? 0.38 : u < 0.55 ? 0.38 * (1 - (u - 0.45) / 0.1) : 0);
      }
    }
    return 3;
  };
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, r = f(a);
    if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.66, 0, Math.PI * 2, true); sh.holes.push(hole);
  return sh;
}
function ringGeo(model: string) {
  const thick = model === "piringan" ? 0.5 : model === "perisai" ? 0.95 : 0.8;
  const g = new THREE.ExtrudeGeometry(ringShape(model), { depth: thick, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2, curveSegments: 4, steps: 1 });
  g.rotateX(-Math.PI / 2);
  const y0 = model === "piringan" ? 2.98 : 2.92;
  g.translate(0, y0 + 0.12, 0);
  // permukaan atas sedikit miring ke tepi (seperti cincin cetak asli)
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, z); if (y > y0 + thick * 0.6) pos.setY(i, y - Math.max(0, r - 1.6) * 0.12); }
  return finish(g, 30);
}
function procedural(model: string, type: TopType): Geo {
  return { base: baseGeo(type), gear: gearGeo(), disk: diskGeo(model), core: coreGeo(), ring: ringGeo(model), cap: capGeo(model) };
}

/* ================= material & rakitan ================= */
const matCache = new Map<string, Record<PartName, THREE.MeshPhysicalMaterial>>();
export function skinMats(s: Skin, low: boolean) {
  const key = s.id + (s.id === "custom" ? JSON.stringify(s.parts) : "") + (low ? "L" : "");
  let m = matCache.get(key);
  if (!m) { m = {} as Record<PartName, THREE.MeshPhysicalMaterial>; for (const p of PARTS) m[p] = makeMat(s.parts[p], low); matCache.set(key, m); }
  return m;
}

/** cakram buram saat berputar cepat (seperti gasing asli yang terlihat menyatu) */
let blurTex: THREE.Texture | null = null;
function blurTexture() {
  if (blurTex) return blurTex;
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 10, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.42, "rgba(255,255,255,0.15)"); g.addColorStop(0.7, "rgba(255,255,255,0.55)"); g.addColorStop(0.9, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  blurTex = new THREE.CanvasTexture(c); return blurTex;
}

export type TopMesh = { root: THREE.Group; tilt: THREE.Group; spin: THREE.Group; blur: THREE.Mesh; parts: THREE.Mesh[]; h: number; R: number };
export function buildTop(geo: Geo, s: Skin, low: boolean, shadows: boolean, model = "lebah"): TopMesh {
  const b = modelById(model);
  const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  root.add(tilt); tilt.add(spin);
  const mats = skinMats(s, low);
  const parts: THREE.Mesh[] = [];
  for (const p of PARTS) {
    const m = new THREE.Mesh(geo[p], mats[p]);
    m.castShadow = shadows; m.receiveShadow = false; m.name = p;
    spin.add(m); parts.push(m);
  }
  const blur = new THREE.Mesh(new THREE.CircleGeometry(b.R * 1.05, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(s.blur), map: blurTexture(), transparent: true, opacity: 0, depthWrite: false }));
  blur.rotation.x = -Math.PI / 2; blur.position.y = b.h + 0.62; blur.renderOrder = 3;
  tilt.add(blur);
  return { root, tilt, spin, blur, parts, h: b.h, R: b.R };
}
/** tinggi cincin model bawaan (dipakai efek) */
export const RING_Y = 3.35;
