"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import { sceneState } from "@/lib/scene-state";

export const MODEL_URL = "/models/soma-head-sliced.glb";

type Pose = { x: number; y: number; z: number; ry: number; rz: number };

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Quatro composições, uma por capítulo. f = 0 (fatia do fundo) … 1 (fatia da frente).
 * c = distância ao plano médio do rosto (0 no centro, 1 nas bordas).
 */
function poseFor(chapter: number, f: number, c: number, baseZ: number, spread = 1): Pose {
  switch (chapter) {
    case 0: {
      // Composição aberta da referência: o rosto fica à direita e as fatias
      // de trás se abrem em leque para a esquerda, como fitas.
      const back = 1 - f;
      const e = Math.pow(back, 0.9);
      return {
        x: -e * 4.6 * spread,
        y: Math.sin(back * 4.2) * 0.14 - back * 0.1,
        z: baseZ * 1.5 - back * 1.4,
        ry: -0.25 - e * 1.05 + Math.sin(back * 7) * 0.12,
        rz: Math.sin(back * 5) * 0.08,
      };
    }
    case 1:
      // Reconstruída: a escuta devolve a forma inteira.
      return { x: 0, y: 0, z: baseZ, ry: 0, rz: 0 };
    case 2: {
      // Abertura em profundidade: revela os cortes.
      return { x: (f - 1) * 0.35, y: Math.sin(f * 6) * 0.03, z: baseZ * 4.4, ry: (1 - f) * 0.25, rz: 0 };
    }
    default: {
      const back = 1 - f;
      return { x: -back * 1.1, y: back * 0.04, z: baseZ * 1.8, ry: -back * 0.55, rz: back * 0.05 };
    }
  }
}

/** Giro do conjunto por capítulo: mais lateral quando a profundidade importa. */
const GROUP_YAW = [-0.38, -0.82, -1.12, -0.5];

function useCeramicMaterials() {
  const [rough, normal] = useTexture([
    "/textures/white_plaster_02_rough_1k.jpg",
    "/textures/white_plaster_02_nor_gl_1k.jpg",
  ]);
  return useMemo(() => {
    for (const tex of [rough, normal]) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1.6, 1.6);
      tex.anisotropy = 4;
    }
    const ceramic = new THREE.MeshStandardMaterial({
      name: "ceramica",
      color: new THREE.Color("#e7c6a6"),
      roughness: 1,
      roughnessMap: rough,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      metalness: 0,
    });
    const terracotta = new THREE.MeshStandardMaterial({
      name: "terracota",
      color: new THREE.Color("#b4532a"),
      roughness: 0.95,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      metalness: 0,
    });
    return { ceramic, terracotta };
  }, [rough, normal]);
}

function SlicedHead({ onReady }: { onReady: () => void }) {
  const { scene } = useGLTF(MODEL_URL);
  const { ceramic, terracotta } = useCeramicMaterials();
  const group = useRef<THREE.Group>(null);
  const { viewport, size } = useThree();

  const slices = useMemo(() => {
    // Cada fatia é um nó "slice_XX". Com dois materiais, o GLTFLoader cria um
    // Group com uma malha por material — por isso animamos o nó, não a malha.
    const nodes: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (/^slice_\d+$/.test(o.name)) nodes.push(o);
    });
    nodes.sort((a, b) => a.position.z - b.position.z);
    const n = nodes.length;
    return nodes.map((node, i) => {
      node.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const assign = (m: THREE.Material) => (/terra|cut|corte/i.test(m.name) ? terracotta : ceramic);
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(assign) : assign(mesh.material);
      });
      const f = n > 1 ? i / (n - 1) : 1;
      return { mesh: node, f, c: 1 - f, baseZ: node.position.z };
    });
  }, [scene, ceramic, terracotta]);

  useLayoutEffect(() => {
    onReady();
  }, [onReady]);

  const tilt = useRef({ x: 0, y: 0 });

  useFrame((_, dt) => {
    const s = sceneState;
    const story = s.reducedMotion ? Math.round(s.story) : s.story;
    const from = Math.min(3, Math.floor(story));
    const to = Math.min(3, from + 1);
    const k = smooth(Math.min(1, Math.max(0, story - from)));
    const intro = s.reducedMotion ? 1 : smooth(s.intro);
    const spread = size.width < 768 ? 0.5 : 1;

    for (const sl of slices) {
      const a = poseFor(from, sl.f, sl.c, sl.baseZ, spread);
      const b = poseFor(to, sl.f, sl.c, sl.baseZ, spread);
      // Entrada: peças chegam de mais longe e mais abertas.
      const scatter = (1 - intro) * (1 - sl.f * 0.6);
      sl.mesh.position.set(
        lerp(a.x, b.x, k) - scatter * 1.6,
        lerp(a.y, b.y, k) + scatter * (sl.c - 0.4) * 0.8,
        lerp(a.z, b.z, k) - scatter * 1.2,
      );
      sl.mesh.rotation.set(0, lerp(a.ry, b.ry, k) - scatter * 0.6, lerp(a.rz, b.rz, k));
    }

    const g = group.current;
    if (!g) return;
    const mobile = size.width < 768;
    // Enquadramento: à direita no desktop, centralizado e mais alto no celular.
    const targetX = mobile ? viewport.width * 0.2 : viewport.width * 0.24;
    const targetY = mobile ? viewport.height * 0.235 : viewport.height * 0.06;
    const scale = mobile
      ? Math.min(viewport.width / 4.1, viewport.height / 7.4)
      : Math.min(viewport.width / 7.2, viewport.height / 3.9);
    // Capítulos 2–3: a escultura recua para dar espaço ao texto.
    const shift = s.story > 1 ? Math.min(1, s.story - 1) : 0;
    const end = s.story > 2 ? Math.min(1, s.story - 2) : 0;
    g.position.set(targetX + (shift * 0.04 + (mobile ? 0 : end * 0.06)) * viewport.width, targetY, 0);
    g.scale.setScalar(scale * (1 - shift * 0.12 - end * (mobile ? 0 : 0.14)));

    const follow = s.reducedMotion ? 0 : 1;
    const damp = 1 - Math.exp(-dt * 3);
    tilt.current.x += (s.pointerY * 0.08 * follow - tilt.current.x) * damp;
    tilt.current.y += (s.pointerX * 0.14 * follow - tilt.current.y) * damp;
    const yaw = lerp(GROUP_YAW[from], GROUP_YAW[to], k);
    g.rotation.set(tilt.current.x, yaw + tilt.current.y, 0);
  });

  return (
    <group ref={group}>
      <primitive object={scene} />
    </group>
  );
}

function FrameloopGuard() {
  // Pausa a renderização quando a aba não está visível.
  const setFrameloop = useThree((s) => s.setFrameloop);
  useEffect(() => {
    const onVis = () => setFrameloop(document.hidden ? "never" : "always");
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [setFrameloop]);
  return null;
}

export default function SculptureScene({ onReady }: { onReady: () => void }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: false }}
      camera={{ position: [0, 0, 9], fov: 26, near: 0.1, far: 50 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
      aria-hidden
    >
      <FrameloopGuard />
      <ambientLight intensity={0.18} color="#f3dcc6" />
      <directionalLight position={[6, 4, 3]} intensity={2.4} color="#ffe2c4" />
      <directionalLight position={[-3, 3, 8]} intensity={1.1} color="#f6cfae" />
      <directionalLight position={[-3, -2, -6]} intensity={0.9} color="#d9773f" />
      <Suspense fallback={null}>
        <Environment files="/hdri/brown_photostudio_02_1k.hdr" environmentIntensity={0.4} />
        <SlicedHead onReady={onReady} />
        <ContactShadows position={[1.4, -2.15, 0]} scale={9} blur={2.8} opacity={0.32} far={4} color="#6b3a1e" resolution={256} />
      </Suspense>
    </Canvas>
  );
}

useGLTF.preload(MODEL_URL);
