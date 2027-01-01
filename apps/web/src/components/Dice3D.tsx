import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.25, 0.25],
    [0.5, 0.5],
    [0.75, 0.75],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
  6: [
    [0.27, 0.23],
    [0.73, 0.23],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.77],
    [0.73, 0.77],
  ],
};

function makeDieFaceTexture(value: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#f7efdc";
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "#d3bfa0";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  ctx.fillStyle = value === 1 ? "#b92d22" : "#2b2118";
  const r = value === 1 ? 14 : 11;
  for (const [px, py] of PIP_LAYOUTS[value] ?? []) {
    ctx.beginPath();
    ctx.arc(px * size, py * size, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

const FACE_UP_ROTATION: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [0, 0, Math.PI / 2],
  5: [0, 0, -Math.PI / 2],
  3: [-Math.PI / 2, 0, 0],
  4: [Math.PI / 2, 0, 0],
};

const _dieGeo = new THREE.BoxGeometry(0.78, 0.78, 0.78);

let _cachedDieMaterials: THREE.MeshStandardMaterial[] | null = null;
function getDieMaterials(): THREE.MeshStandardMaterial[] {
  if (!_cachedDieMaterials) {
    const faceOrder = [2, 5, 1, 6, 3, 4];
    _cachedDieMaterials = faceOrder.map(
      (n) =>
        new THREE.MeshStandardMaterial({
          map: makeDieFaceTexture(n),
          roughness: 0.42,
          metalness: 0.05,
        }),
    );
  }
  return _cachedDieMaterials;
}

function SingleDie({
  value,
  basePos,
  rollPulse,
  phase,
  materials,
  autoHide,
}: {
  value: number;
  basePos: [number, number, number];
  rollPulse: number;
  phase: number;
  materials: THREE.MeshStandardMaterial[];
  autoHide: boolean;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const progress = useRef(1);
  const restTime = useRef(0);
  const lastPulse = useRef(rollPulse);
  const lastAutoHide = useRef(autoHide);
  const settled = useRef(false);
  const initialized = useRef(false);

  useFrame((_, rawDelta) => {
    if (!ref.current) return;
    const dt = Math.min(rawDelta, 0.05);

    if (!initialized.current) {
      initialized.current = true;
      const [ix, iy, iz] = FACE_UP_ROTATION[value] ?? [0, 0, 0];
      ref.current.position.set(basePos[0], basePos[1], basePos[2]);
      ref.current.rotation.set(ix, iy, iz);
      if (rollPulse > 0) {
        lastPulse.current = rollPulse;
        progress.current = 0;
        restTime.current = 0;
        settled.current = false;
        ref.current.visible = true;
        ref.current.scale.setScalar(1);
      } else if (autoHide) {
        ref.current.visible = false;
        settled.current = true;
        return;
      }
    }

    if (rollPulse !== lastPulse.current && rollPulse > 0) {
      lastPulse.current = rollPulse;
      progress.current = 0;
      restTime.current = 0;
      settled.current = false;
      ref.current.visible = true;
      ref.current.scale.setScalar(1);
    }

    if (autoHide !== lastAutoHide.current) {
      lastAutoHide.current = autoHide;
      settled.current = false;
      if (!autoHide) {
        ref.current.visible = true;
        ref.current.scale.setScalar(1);
      } else if (rollPulse === 0) {
        ref.current.visible = false;
        settled.current = true;
        return;
      }
    }

    if (settled.current) return;

    const [tx, ty, tz] = FACE_UP_ROTATION[value] ?? [0, 0, 0];

    if (progress.current < 1) {
      progress.current = Math.min(1, progress.current + dt * 1.45);
      const p = progress.current;
      const ease = 1 - Math.pow(1 - p, 3);
      const remaining = 1 - ease;
      const bounce = Math.abs(Math.sin(p * Math.PI * 3.0)) * remaining * 1.8;

      ref.current.castShadow = false;
      ref.current.position.set(
        basePos[0] + Math.sin(p * Math.PI * 2 + phase) * remaining * 0.45,
        basePos[1] + bounce,
        basePos[2] + Math.cos(p * Math.PI * 2 + phase) * remaining * 0.35,
      );
      ref.current.rotation.set(
        tx + remaining * Math.PI * 4 + phase * remaining,
        ty + remaining * Math.PI * 3,
        tz + remaining * Math.PI * 2,
      );
      return;
    }

    ref.current.castShadow = true;
    ref.current.position.set(basePos[0], basePos[1], basePos[2]);
    ref.current.rotation.set(tx, ty, tz);

    if (autoHide) {
      restTime.current += dt;
      if (restTime.current >= 2.4) {
        const fade = Math.min(1, (restTime.current - 2.4) / 0.4);
        const s = Math.max(0.001, 1 - fade);
        ref.current.scale.setScalar(s);
        if (fade >= 1) {
          ref.current.visible = false;
          settled.current = true;
        }
      }
    } else {
      ref.current.visible = true;
      ref.current.scale.setScalar(1);
      settled.current = true;
    }
  });

  return (
    <mesh
      ref={ref}
      position={basePos}
      geometry={_dieGeo}
      material={materials}
      castShadow
      receiveShadow
    />
  );
}

/**
 * Pair of real 3D tumbling dice.
 * In orbital view they rest on the coast; in top-down view they drop inside the
 * visible frame and shrink away smoothly after ~2.4s so they never block hexes.
 */
export function Dice3D({
  die1,
  die2,
  rollPulse,
  topDown,
}: {
  die1: number;
  die2: number;
  rollPulse: number;
  topDown: boolean;
}) {
  const materials = getDieMaterials();
  const pos1: [number, number, number] = topDown
    ? [2.8, 1.35, 3.0]
    : [6.8, 0.38, 6.2];
  const pos2: [number, number, number] = topDown
    ? [3.95, 1.35, 2.55]
    : [7.95, 0.38, 5.75];

  return (
    <group>
      <SingleDie
        value={die1}
        basePos={pos1}
        rollPulse={rollPulse}
        phase={0.3}
        materials={materials}
        autoHide={topDown}
      />
      <SingleDie
        value={die2}
        basePos={pos2}
        rollPulse={rollPulse}
        phase={1.1}
        materials={materials}
        autoHide={topDown}
      />
    </group>
  );
}
