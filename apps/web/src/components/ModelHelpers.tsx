import * as THREE from "three";
import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";

/**
 * Clones a loaded GLTF scene with independent materials and optional PlayerColor tinting.
 */
export function useClonedModel(url: string, playerHex?: string) {
  const { scene } = useGLTF(url);

  return useMemo(() => {
    const cloned = scene.clone(true);
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const applyColor = (mat: THREE.Material) => {
          if (playerHex && mat.name === "PlayerColor") {
            const copy = mat.clone() as THREE.MeshStandardMaterial;
            copy.color.set(playerHex);
            return copy;
          }
          return mat;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map(applyColor);
        } else if (mesh.material) {
          mesh.material = applyColor(mesh.material);
        }
      }
    });
    return cloned;
  }, [scene, playerHex]);
}

interface PlacedModelProps {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  playerHex?: string;
}

export function PlacedModel({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  playerHex,
}: PlacedModelProps) {
  const obj = useClonedModel(url, playerHex);
  return <primitive object={obj} position={position} rotation={rotation} scale={scale} />;
}
