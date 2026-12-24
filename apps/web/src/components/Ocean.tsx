import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export function Ocean({ animate = true }: { animate?: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const baseZ = useRef<Float32Array | null>(null);

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(70, 70, 32, 32);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    baseZ.current = new Float32Array(pos.array.length / 3);
    for (let i = 0; i < baseZ.current.length; i++) {
      baseZ.current[i] = pos.getZ(i);
    }
    return geo;
  }, []);

  useFrame(({ clock }) => {
    if (!animate || !meshRef.current || !baseZ.current) return;
    const t = clock.getElapsedTime();
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const wave =
        Math.sin(x * 0.45 + t * 1.1) * 0.06 +
        Math.cos(y * 0.38 + t * 0.85) * 0.05;
      pos.setZ(i, baseZ.current[i] + wave);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return (
    <group>
      {/* Main stylized low-poly ocean */}
      <mesh
        ref={meshRef}
        geometry={geometry}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.14, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#1f9eb5"
          roughness={0.32}
          metalness={0.08}
          flatShading
        />
      </mesh>
      {/* Subtle turquoise shallow coastal glow ring under the island */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.09, 0]}>
        <ringGeometry args={[5.8, 8.6, 12]} />
        <meshBasicMaterial color="#67d5e8" transparent opacity={0.38} />
      </mesh>
    </group>
  );
}
