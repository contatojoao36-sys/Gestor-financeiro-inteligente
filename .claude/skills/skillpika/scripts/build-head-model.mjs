/**
 * Gera public/models/soma-head-sliced.glb — escultura provisória.
 *
 * Constrói um perfil de rosto feminino (voltado para +X) e o divide em 11 fatias
 * verticais paralelas ao plano do perfil, do plano médio do rosto (fatia mais
 * próxima da câmera, com nariz e lábios) até a lateral da cabeça. Cada fatia:
 *   - é uma malha independente (slice_00 … slice_10);
 *   - tem espessura real e faces de corte fechadas (extrusão com tampas);
 *   - tem o pivô no eixo central da cabeça (x=0, y=0), deslocada só em Z.
 *
 * Materiais: "ceramica" (faces de corte, acabamento fosco) e "terracota"
 * (bordas/espessura). O site aplica a microtextura White Plaster 02 em tempo real.
 *
 * Quando o modelo esculpido no Blender (base Sketchfab) ficar pronto, basta
 * substituir o arquivo mantendo os nomes slice_XX — ver docs/ASSETS.md.
 *
 * Uso: npm run model
 */
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// GLTFExporter (modo binário) usa FileReader, que o Node não tem.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = `data:${blob.type};base64,${Buffer.from(buf).toString("base64")}`;
      this.onloadend?.();
    });
  }
};

const SLICES = 11;
const SLICE_DEPTH = 0.072;
const GAP = 0.004;
const SAMPLES = 180;

// Perfil sagital (sentido horário a partir da nuca). Unidades ≈ 1 = meia altura da cabeça.
const PROFILE = [
  [-0.5, -1.5], [-0.56, -1.05], [-0.7, -0.62], [-0.95, -0.2], [-1.04, 0.3],
  [-0.86, 0.8], [-0.4, 1.1], [0.15, 1.1], [0.52, 0.88], [0.7, 0.5],
  [0.76, 0.22], [0.735, 0.1], [0.76, 0.0], [0.86, -0.17], [0.97, -0.33],
  [0.99, -0.38], [0.91, -0.43], [0.83, -0.45], [0.86, -0.53], [0.875, -0.57],
  [0.83, -0.615], [0.86, -0.66], [0.845, -0.7], [0.77, -0.77], [0.8, -0.86],
  [0.79, -0.95], [0.68, -1.03], [0.42, -1.07], [0.28, -1.17], [0.3, -1.5],
].map(([x, y]) => new THREE.Vector3(x, y, 0));

const curve = new THREE.CatmullRomCurve3(PROFILE, true, "centripetal", 0.5);
const base = curve.getSpacedPoints(SAMPLES).slice(0, SAMPLES);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (e0, e1, v) => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

/** Plano facial "liso": o que o rosto vira longe do centro (sem nariz, lábios, queixo). */
function faceFlatX(y) {
  if (y > 0.25) return Infinity;
  if (y < -1.0) return 0.55;
  return 0.72 - 0.17 * smooth(-0.3, -1.0, y);
}

/** Contorno da fatia na posição lateral t ∈ [-1, 1] (0 = plano médio do rosto). */
function sliceOutline(t) {
  const a = Math.abs(t);
  const features = 1 - smooth(0.0, 0.42, a); // nariz/lábios somem fora do centro
  const scale = Math.sqrt(Math.max(0.05, 1 - Math.pow(a * 0.9, 2.2)));
  const neckFade = smooth(0.55, 1.0, a);
  return base.map((p) => {
    let { x, y } = p;
    const flat = faceFlatX(y);
    if (x > flat) x = flat + (x - flat) * features;
    // o rosto recua nas laterais (forma oval da cabeça)
    if (x > 0.2) x -= 0.22 * a * a * smooth(0.2, 0.8, x);
    // pescoço estreita e encurta nas bordas
    if (y < -1.0) y = -1.0 + (y + 1.0) * (1 - 0.7 * neckFade);
    const cx = -0.12;
    const cy = -0.05;
    return new THREE.Vector2(cx + (x - cx) * scale, cy + (y - cy) * scale);
  });
}

const ceramic = new THREE.MeshStandardMaterial({ name: "ceramica", color: 0xe6cdb4, roughness: 0.92, metalness: 0 });
const terracotta = new THREE.MeshStandardMaterial({ name: "terracota", color: 0xb8653a, roughness: 0.85, metalness: 0 });

const root = new THREE.Group();
root.name = "soma_head";

for (let i = 0; i < SLICES; i++) {
  const t = -i / (SLICES - 1); // 0 = plano médio do rosto … -1 = lateral
  const shape = new THREE.Shape(sliceOutline(t));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: SLICE_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.translate(0, 0, -SLICE_DEPTH / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, [ceramic, terracotta]);
  mesh.name = `slice_${String(i).padStart(2, "0")}`;
  mesh.position.z = -i * (SLICE_DEPTH + GAP);
  mesh.userData = { index: i, lateral: t };
  root.add(mesh);
}

root.updateMatrixWorld(true);
const exporter = new GLTFExporter();
const glb = await exporter.parseAsync(root, { binary: true });
const out = resolve(dirname(fileURLToPath(import.meta.url)), "../public/models/soma-head-sliced.glb");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.from(glb));
console.log(`ok: ${out} (${(glb.byteLength / 1024).toFixed(0)} KB)`);
