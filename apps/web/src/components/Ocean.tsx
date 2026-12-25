import { memo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export type LightingPreset = "day" | "sunset" | "night";

const OCEAN_COLORS: Record<LightingPreset, { water: string; foam: string }> = {
  day: { water: "#1f9eb5", foam: "#8be4f2" },
  sunset: { water: "#276e86", foam: "#f5c299" },
  night: { water: "#0f3147", foam: "#5c9ab8" },
};

export const Ocean = memo(function Ocean({
  animate = true,
  lighting = "day",
}: {
  animate?: boolean;
  lighting?: LightingPreset;
}) {
  const foamInnerRef = useRef<THREE.Mesh>(null);
  const foamOuterRef = useRef<THREE.Mesh>(null);
  const foamInnerMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const foamOuterMatRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.getElapsedTime();

    // Two gentle pulsing coastal foam rings (0 extra draw calls beyond 2 tiny rings)
    const p1 = (t * 0.22) % 1;
    const p2 = (t * 0.22 + 0.5) % 1;

    if (foamInnerRef.current && foamInnerMatRef.current) {
      foamInnerRef.current.scale.setScalar(0.96 + p1 * 0.12);
      foamInnerMatRef.current.opacity = Math.sin(p1 * Math.PI) * 0.32;
    }
    if (foamOuterRef.current && foamOuterMatRef.current) {
      foamOuterRef.current.scale.setScalar(0.96 + p2 * 0.12);
      foamOuterMatRef.current.opacity = Math.sin(p2 * Math.PI) * 0.24;
    }
  });

  const colors = OCEAN_COLORS[lighting];

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.2, 0]}
        receiveShadow
      >
        <planeGeometry args={[80, 80, 1, 1]} />
        <meshStandardMaterial
          color={colors.water}
          roughness={0.55}
          metalness={0.05}
          side={THREE.FrontSide}
        />
      </mesh>
      <mesh
        ref={foamInnerRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.19, 0]}
      >
        <ringGeometry args={[6.5, 8.2, 28]} />
        <meshBasicMaterial
          ref={foamInnerMatRef}
          color={colors.foam}
          transparent
          opacity={0.26}
          depthWrite={false}
        />
      </mesh>
      <mesh
        ref={foamOuterRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.185, 0]}
      >
        <ringGeometry args={[7.4, 9.6, 28]} />
        <meshBasicMaterial
          ref={foamOuterMatRef}
          color={colors.foam}
          transparent
          opacity={0.18}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
});
