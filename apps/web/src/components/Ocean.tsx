import { memo } from "react";
import * as THREE from "three";

export const Ocean = memo(function Ocean(_props: { animate?: boolean }) {
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.2, 0]}
        receiveShadow
      >
        <planeGeometry args={[80, 80, 1, 1]} />
        <meshStandardMaterial
          color="#1f9eb5"
          roughness={0.55}
          metalness={0.05}
          side={THREE.FrontSide}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.19, 0]}>
        <ringGeometry args={[6.6, 9.5, 24]} />
        <meshBasicMaterial
          color="#67d5e8"
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
});
