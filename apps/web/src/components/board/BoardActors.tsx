import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { HEX_HEIGHT, MODEL_PATHS, type Biome } from "@catan/shared";
import type { CaravanTrip } from "../../fx";
import { PlacedModel, useMergedModel } from "../ModelHelpers";
import { DustPuffRing } from "./BoardEffects";

/** Offset per biome so the robber stands beside the token on clear ground without clipping. */
export const ROBBER_BIOME_OFFSET: Record<Biome, [number, number]> = {
  mountain: [-0.62, 0.56],
  wheat: [-0.62, 0.54],
  forest: [-0.62, 0.54],
  pasture: [-0.62, 0.52],
  clay: [-0.62, 0.54],
  desert: [0.0, 0.0],
};

/** Robber that leaps in a smooth parabolic arc when moved, and gently looks around while idle. */
export function AnimatedRobber({
  targetPos,
  animate,
}: {
  targetPos: [number, number, number];
  animate: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const fromPos = useRef<[number, number, number]>(targetPos);
  const currTarget = useRef<[number, number, number]>(targetPos);
  const progress = useRef(1);

  if (
    targetPos[0] !== currTarget.current[0] ||
    targetPos[1] !== currTarget.current[1] ||
    targetPos[2] !== currTarget.current[2]
  ) {
    fromPos.current = groupRef.current
      ? [
          groupRef.current.position.x,
          groupRef.current.position.y,
          groupRef.current.position.z,
        ]
      : currTarget.current;
    currTarget.current = targetPos;
    progress.current = 0;
  }

  useFrame(({ clock }, rawDelta) => {
    if (!groupRef.current) return;

    if (progress.current < 1) {
      progress.current = Math.min(
        1,
        progress.current + Math.min(rawDelta, 0.05) * 1.9,
      );
      const t = progress.current;
      const ease = 1 - Math.pow(1 - t, 3);
      const [fx, fy, fz] = fromPos.current;
      const [tx, ty, tz] = currTarget.current;
      const arcY = Math.sin(t * Math.PI) * 1.75;
      groupRef.current.position.set(
        THREE.MathUtils.lerp(fx, tx, ease),
        THREE.MathUtils.lerp(fy, ty, ease) + arcY,
        THREE.MathUtils.lerp(fz, tz, ease),
      );
      groupRef.current.rotation.set(0, 0.25 + (1 - ease) * Math.PI * 1.5, 0);
      groupRef.current.scale.set(1, 1, 1);
      return;
    }

    if (!animate) return;

    const t = clock.getElapsedTime();
    const [tx, ty, tz] = currTarget.current;
    const breathe = 1 + Math.sin(t * 2.2) * 0.028;
    const lookAround = Math.sin(t * 0.75) * 0.38 + Math.sin(t * 1.9) * 0.06;
    const sway = Math.sin(t * 1.15) * 0.032;

    groupRef.current.position.set(tx, ty, tz);
    groupRef.current.rotation.set(0, 0.25 + lookAround, sway);
    groupRef.current.scale.set(
      1 / Math.sqrt(breathe),
      breathe,
      1 / Math.sqrt(breathe),
    );
  });

  return (
    <group ref={groupRef} position={targetPos} rotation={[0, 0.25, 0]}>
      <PlacedModel
        url={MODEL_PATHS.robber}
        scale={0.44}
        doubleSidedMats={["Robber_Cloak"]}
      />
    </group>
  );
}

/** Animated merchant caravan travelling from settlement to partner/harbor with smooth pop-in/out + dust. */
export function TradeCaravan({ trip }: { trip: CaravanTrip | null }) {
  const ref = useRef<THREE.Group>(null);
  const cartObj = useMergedModel(MODEL_PATHS.cart);
  const progress = useRef(1);
  const lastId = useRef<number>(0);

  const curve = useMemo(() => {
    if (!trip) return null;
    const [fx, fz] = trip.from;
    const [tx, tz] = trip.to;
    const mx = (fx + tx) * 0.5;
    const mz = (fz + tz) * 0.5;
    const dx = tx - fx;
    const dz = tz - fz;
    const len = Math.hypot(dx, dz) || 1;
    const bow = Math.min(1.6, len * 0.22);
    const cx = mx - (dz / len) * bow;
    const cz = mz + (dx / len) * bow;
    return { fx, fz, cx, cz, tx, tz };
  }, [trip]);

  useFrame((_, rawDelta) => {
    if (trip && trip.id !== lastId.current) {
      lastId.current = trip.id;
      progress.current = 0;
    }
    if (!ref.current || !curve) return;
    if (progress.current >= 1) {
      ref.current.visible = false;
      return;
    }
    progress.current = Math.min(
      1,
      progress.current + Math.min(rawDelta, 0.05) * 0.52,
    );
    const p = progress.current;
    const inv = 1 - p;

    const x = inv * inv * curve.fx + 2 * inv * p * curve.cx + p * p * curve.tx;
    const z = inv * inv * curve.fz + 2 * inv * p * curve.cz + p * p * curve.tz;
    const dx = 2 * inv * (curve.cx - curve.fx) + 2 * p * (curve.tx - curve.cx);
    const dz = 2 * inv * (curve.cz - curve.fz) + 2 * p * (curve.tz - curve.cz);

    let scaleFactor = 1;
    if (p < 0.15) {
      const t = p / 0.15;
      scaleFactor = 1 - Math.pow(1 - t, 3);
    } else if (p > 0.85) {
      const t = (1 - p) / 0.15;
      scaleFactor = t * t;
    }

    const y =
      HEX_HEIGHT * 0.9 +
      Math.abs(Math.sin(p * Math.PI * 10)) * 0.04 * scaleFactor;
    ref.current.visible = true;
    ref.current.position.set(x, y, z);
    ref.current.scale.setScalar(Math.max(0.001, 0.44 * scaleFactor));
    ref.current.rotation.y = Math.atan2(dx, dz);
  });

  const surfaceY = HEX_HEIGHT * 0.84;

  return (
    <group>
      <group ref={ref} scale={0.44} visible={false}>
        <primitive object={cartObj} />
      </group>
      {trip && (
        <DustPuffRing
          key={`caravan-start-${trip.id}`}
          pos={[trip.from[0], surfaceY, trip.from[1]]}
        />
      )}
    </group>
  );
}
