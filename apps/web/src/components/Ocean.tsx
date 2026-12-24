import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export function Ocean({ animate = true }: { animate?: boolean }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const baseZ = useRef<Float32Array | null>(null);

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(80, 80, 20, 20);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    baseZ.current = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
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
        Math.sin(x * 0.42 + t * 0.55) * 0.018 +
        Math.cos(y * 0.36 + t * 0.45) * 0.014;
      pos.setZ(i, baseZ.current[i] + wave);
    }
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return (
    <group>
      <mesh
        ref={meshRef}
        geometry={geometry}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.20, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          color="#1f9eb5"
          roughness={0.62}
          metalness={0.04}
          flatShading
          side={THREE.FrontSide}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.19, 0]}>
        <ringGeometry args={[6.6, 9.5, 18]} />
        <meshBasicMaterial color="#67d5e8" transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </group>
  );
}
