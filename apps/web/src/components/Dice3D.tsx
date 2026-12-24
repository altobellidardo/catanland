import { useMemo, useRef } from "react";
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

  // Warm ivory bone die background
  ctx.fillStyle = "#f7efdc";
  ctx.fillRect(0, 0, size, size);

  // Subtle carved border bevel
  ctx.strokeStyle = "#d3bfa0";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  // Pips (crimson on 1 for tabletop charm, dark espresso on 2-6)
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

/**
 * Target Euler rotation so face `value` points straight up (+Y) in BoxGeometry material order:
 * 0:+X (2), 1:-X (5), 2:+Y (1), 3:-Y (6), 4:+Z (3), 5:-Z (4)
 */
const FACE_UP_ROTATION: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  6: [Math.PI, 0, 0],
  2: [0, 0, Math.PI / 2],
  5: [0, 0, -Math.PI / 2],
  3: [-Math.PI / 2, 0, 0],
  4: [Math.PI / 2, 0, 0],
};

function SingleDie({
  value,
  basePos,
  rollPulse,
  phase,
  materials,
}: {
  value: number;
  basePos: [number, number, number];
  rollPulse: number;
  phase: number;
  materials: THREE.MeshStandardMaterial[];
}) {
  const ref = useRef<THREE.Mesh>(null);
  const progress = useRef(1);
  const lastPulse = useRef(rollPulse);

  useFrame((_, rawDelta) => {
    if (!ref.current) return;
    if (rollPulse !== lastPulse.current && rollPulse > 0) {
      lastPulse.current = rollPulse;
      progress.current = 0;
    }

    const [tx, ty, tz] = FACE_UP_ROTATION[value] ?? [0, 0, 0];

    if (progress.current < 1) {
      progress.current = Math.min(1, progress.current + Math.min(rawDelta, 0.05) * 1.45);
      const p = progress.current;
      // Smooth cubic ease-out deceleration
      const ease = 1 - Math.pow(1 - p, 3);
      const remaining = 1 - ease;
      const bounce = Math.abs(Math.sin(p * Math.PI * 3.0)) * remaining * 1.8;

      ref.current.position.set(
        basePos[0] + Math.sin(p * Math.PI * 2 + phase) * remaining * 0.45,
        basePos[1] + bounce,
        basePos[2] + Math.cos(p * Math.PI * 2 + phase) * remaining * 0.35
      );
      ref.current.rotation.set(
        tx + remaining * Math.PI * 4 + phase * remaining,
        ty + remaining * Math.PI * 3,
        tz + remaining * Math.PI * 2
      );
    } else {
      ref.current.position.set(basePos[0], basePos[1], basePos[2]);
      ref.current.rotation.set(tx, ty, tz);
    }
  });

  return (
    <mesh
      ref={ref}
      position={basePos}
      material={materials}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[0.78, 0.78, 0.78]} />
    </mesh>
  );
}

/**
 * Pair of real 3D tumbling dice resting near the island coast.
 * Lands showing the exact deterministic numbers rolled by @catan/game-core.
 */
export function Dice3D({
  die1,
  die2,
  rollPulse,
}: {
  die1: number;
  die2: number;
  rollPulse: number;
}) {
  const materials = useMemo(() => {
    const faceOrder = [2, 5, 1, 6, 3, 4];
    return faceOrder.map(
      (n) =>
        new THREE.MeshStandardMaterial({
          map: makeDieFaceTexture(n),
          roughness: 0.42,
          metalness: 0.05,
        })
    );
  }, []);

  if (rollPulse === 0) return null;

  return (
    <group>
      <SingleDie
        value={die1}
        basePos={[6.8, 0.38, 6.2]}
        rollPulse={rollPulse}
        phase={0.3}
        materials={materials}
      />
      <SingleDie
        value={die2}
        basePos={[7.95, 0.38, 5.75]}
        rollPulse={rollPulse}
        phase={1.1}
        materials={materials}
      />
    </group>
  );
}
