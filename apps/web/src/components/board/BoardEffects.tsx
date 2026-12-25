import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Resource } from "@catan/game-core";
import { PlacedModel } from "../ModelHelpers";

const _dustPuffGeo = new THREE.IcosahedronGeometry(0.11, 0);
const _hexFlashGeo = new THREE.RingGeometry(1.12, 1.44, 6);

const RESOURCE_BADGE_COLOR: Record<Resource, string> = {
  wood: "#3e7a48",
  clay: "#cc593c",
  sheep: "#8ab65b",
  wheat: "#e5a934",
  ore: "#738294",
};

const _collectTexCache = new Map<string, THREE.CanvasTexture>();
function getCollectTexture(
  resource: Resource,
  amount: number,
): THREE.CanvasTexture {
  const key = `${resource}:${amount}`;
  const existing = _collectTexCache.get(key);
  if (existing) return existing;

  const w = 160;
  const h = 80;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "rgba(26, 18, 13, 0.92)";
  ctx.beginPath();
  ctx.roundRect(4, 8, w - 8, h - 16, 32);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = RESOURCE_BADGE_COLOR[resource];
  ctx.stroke();

  ctx.fillStyle = "#ffe596";
  ctx.font = "bold 40px Alegreya, Georgia, serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`+${amount}`, 78, h / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const img = new Image();
  img.src = `/ui/icons/${resource}.webp`;
  img.onload = () => {
    ctx.drawImage(img, 20, 16, 48, 48);
    tex.needsUpdate = true;
  };

  _collectTexCache.set(key, tex);
  return tex;
}

/** Straight vertical drop + micro-settle animation when placing a structure or road. */
export function DropInPiece({
  url,
  position,
  rotation = [0, 0, 0],
  scale = 1,
  playerHex,
  animateDrop,
}: {
  url: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  playerHex?: string;
  animateDrop: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const progress = useRef(animateDrop ? 0 : 1);
  const settled = useRef(!animateDrop);

  useFrame((_, rawDelta) => {
    if (settled.current || !groupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    progress.current = Math.min(1, progress.current + dt * 3.4);
    const p = progress.current;

    if (p < 0.72) {
      const t = p / 0.72;
      const dropY = (1 - t * t) * 1.45;
      groupRef.current.position.set(
        position[0],
        position[1] + dropY,
        position[2],
      );
      groupRef.current.scale.set(1, 1, 1);
    } else {
      const t = (p - 0.72) / 0.28;
      const squash = Math.sin(t * Math.PI) * 0.14;
      groupRef.current.position.set(position[0], position[1], position[2]);
      groupRef.current.scale.set(
        1 + squash * 0.5,
        1 - squash,
        1 + squash * 0.5,
      );
    }

    if (p >= 1) {
      groupRef.current.position.set(position[0], position[1], position[2]);
      groupRef.current.scale.set(1, 1, 1);
      settled.current = true;
    }
  });

  return (
    <group
      ref={groupRef}
      position={[
        position[0],
        position[1] + (animateDrop ? 1.45 : 0),
        position[2],
      ]}
    >
      <PlacedModel
        url={url}
        rotation={rotation}
        scale={scale}
        playerHex={playerHex}
      />
    </group>
  );
}

/** Expanding ring of low-poly dust/smoke puffs at the base when a piece lands. */
export function DustPuffRing({ pos }: { pos: [number, number, number] }) {
  const puffs = useRef<Array<THREE.Mesh | null>>([]);
  const clock = useRef(0);
  const done = useRef(false);

  const puffMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#ece2ce",
        roughness: 1,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => () => puffMat.dispose(), [puffMat]);

  const dirs = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        return [Math.cos(a), Math.sin(a)] as const;
      }),
    [],
  );

  useFrame((_, rawDelta) => {
    if (done.current) return;
    clock.current += Math.min(rawDelta, 0.05);
    const localT = (clock.current - 0.18) / 0.55;
    if (localT < 0) return;

    if (localT >= 1) {
      done.current = true;
      for (const m of puffs.current) {
        if (m) m.visible = false;
      }
      return;
    }

    const ease = 1 - Math.pow(1 - localT, 2);
    const radius = 0.12 + ease * 0.48;
    const height = 0.05 + ease * 0.24;
    const scale = Math.sin(localT * Math.PI) * 1.15;
    puffMat.opacity = (1 - localT) * 0.72;

    puffs.current.forEach((m, i) => {
      if (!m) return;
      m.visible = true;
      const [dx, dz] = dirs[i];
      m.position.set(dx * radius, height, dz * radius);
      m.scale.setScalar(Math.max(0.01, scale));
    });
  });

  return (
    <group position={pos}>
      {dirs.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
          geometry={_dustPuffGeo}
          material={puffMat}
          visible={false}
        />
      ))}
    </group>
  );
}

/** Golden pulsing hex-rim flash when a hex produces resources. */
export function HexProduceFlash({
  position,
}: {
  position: [number, number, number];
}) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const elapsed = useRef(0);
  const done = useRef(false);

  useFrame((_, rawDelta) => {
    if (done.current || !matRef.current || !meshRef.current) return;
    elapsed.current += Math.min(rawDelta, 0.05);
    const t = elapsed.current / 1.15;
    if (t >= 1) {
      done.current = true;
      meshRef.current.visible = false;
      return;
    }
    const pulse = Math.sin(t * Math.PI);
    matRef.current.opacity = pulse * 0.72;
    meshRef.current.scale.setScalar(0.95 + t * 0.12);
  });

  return (
    <mesh
      ref={meshRef}
      position={[position[0], position[1] + 0.06, position[2]]}
      rotation={[-Math.PI / 2, 0, Math.PI / 6]}
      geometry={_hexFlashGeo}
      renderOrder={9}
    >
      <meshBasicMaterial
        ref={matRef}
        color="#ffe27a"
        transparent
        opacity={0}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Floating +1/+2 resource sprite rising above a producing hex. */
export function FloatingResourceSprite({
  position,
  resource,
  amount,
}: {
  position: [number, number, number];
  resource: Resource;
  amount: number;
}) {
  const spriteRef = useRef<THREE.Sprite>(null);
  const matRef = useRef<THREE.SpriteMaterial>(null);
  const elapsed = useRef(0);
  const done = useRef(false);
  const tex = useMemo(
    () => getCollectTexture(resource, amount),
    [resource, amount],
  );

  useFrame((_, rawDelta) => {
    if (done.current || !spriteRef.current || !matRef.current) return;
    elapsed.current += Math.min(rawDelta, 0.05);
    const t = elapsed.current / 1.35;
    if (t >= 1) {
      done.current = true;
      spriteRef.current.visible = false;
      return;
    }
    const ease = 1 - Math.pow(1 - t, 2);
    spriteRef.current.position.set(
      position[0],
      position[1] + 0.55 + ease * 1.55,
      position[2],
    );
    matRef.current.opacity = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
  });

  return (
    <sprite
      ref={spriteRef}
      position={[position[0], position[1] + 0.55, position[2]]}
      scale={[1.25, 0.62, 1]}
      renderOrder={20}
    >
      <spriteMaterial
        ref={matRef}
        map={tex}
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </sprite>
  );
}
