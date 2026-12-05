/* Model gasing dari file 3MF yang diberikan (6 bagian, sudah dirakit & diringankan jadi GLB ±57 rb segitiga).
   Normal dihitung ulang dengan batas sudut supaya permukaan halus tapi tepi gerigi tetap tajam. */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PARTS, makeMat, type PartName, type Skin } from "./skins";

let geoP: Promise<Record<PartName, THREE.BufferGeometry>> | null = null;
export function loadTopGeometry() {
  if (!geoP) {
    geoP = new GLTFLoader().loadAsync("./models/gasing.glb").then((g) => {
      const out = {} as Record<PartName, THREE.BufferGeometry>;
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
  return geoP;
}
/** tinggi pusat cincin serang (cm) */
export const RING_Y = 3.35;
export const TOP_H = 4.55;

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

export type TopMesh = { root: THREE.Group; tilt: THREE.Group; spin: THREE.Group; blur: THREE.Mesh; parts: THREE.Mesh[] };
export function buildTop(geo: Record<PartName, THREE.BufferGeometry>, s: Skin, low: boolean, shadows: boolean): TopMesh {
  const root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group();
  root.add(tilt); tilt.add(spin);
  const mats = skinMats(s, low);
  const parts: THREE.Mesh[] = [];
  for (const p of PARTS) {
    const m = new THREE.Mesh(geo[p], mats[p]);
    m.castShadow = shadows; m.receiveShadow = false; m.name = p;
    spin.add(m); parts.push(m);
  }
  const blur = new THREE.Mesh(new THREE.CircleGeometry(3.15, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(s.blur), map: blurTexture(), transparent: true, opacity: 0, depthWrite: false }));
  blur.rotation.x = -Math.PI / 2; blur.position.y = RING_Y + 0.62; blur.renderOrder = 3;
  tilt.add(blur);
  return { root, tilt, spin, blur, parts };
}
export function setTopSkin(tm: TopMesh, s: Skin, low: boolean) {
  const mats = skinMats(s, low);
  for (const m of tm.parts) m.material = mats[m.name as PartName];
  (tm.blur.material as THREE.MeshBasicMaterial).color.set(s.blur);
}
