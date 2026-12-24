import * as THREE from "three";
import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function normalizeForMerge(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  for (const attr of Object.keys(geo.attributes)) {
    if (attr !== "position" && attr !== "normal") {
      geo.deleteAttribute(attr);
    }
  }
  return geo;
}

/**
 * Merges all static child meshes of a GLTF scene grouped by material name.
 * Dramatically cuts CPU draw calls while enforcing FrontSide backface culling.
 */
export function useMergedModel(
  url: string,
  playerHex?: string,
  doubleSidedMats?: string[]
) {
  const { scene } = useGLTF(url);

  return useMemo(() => {
    scene.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
    const relMatrix = new THREE.Matrix4();
    const buckets = new Map<
      string,
      { mat: THREE.Material; geos: THREE.BufferGeometry[] }
    >();

    scene.traverse((child) => {
      if (!(child as THREE.Mesh).isMesh) return;
      const mesh = child as THREE.Mesh;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (!mat || !mesh.geometry) return;

      const matKey = mat.name || mat.uuid;
      const g = normalizeForMerge(mesh.geometry);
      relMatrix.multiplyMatrices(rootInv, mesh.matrixWorld);
      g.applyMatrix4(relMatrix);

      if (!buckets.has(matKey)) {
        const cloned = mat.clone() as THREE.MeshStandardMaterial;
        cloned.side =
          doubleSidedMats && doubleSidedMats.includes(cloned.name)
            ? THREE.DoubleSide
            : THREE.FrontSide;
        if (playerHex && cloned.name === "PlayerColor" && cloned.color) {
          cloned.color.set(playerHex);
        }
        // Boost warm glowing cabin windows & forge fire for Nordic dusk contrast
        if (cloned.name === "Window_Glow") {
          cloned.emissive = new THREE.Color("#ffb84d");
          cloned.emissiveIntensity = 1.65;
        }
        if (cloned.name === "Forge_Fire" || cloned.name === "Forge_Ember") {
          cloned.emissive = new THREE.Color("#ff6a1a");
          cloned.emissiveIntensity = 2.0;
        }
        buckets.set(matKey, { mat: cloned, geos: [] });
      }
      buckets.get(matKey)!.geos.push(g);
    });

    const group = new THREE.Group();
    for (const [key, { mat, geos }] of buckets) {
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `Merged_${key}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }, [scene, playerHex, doubleSidedMats?.join(",")]);
}

/**
 * Clones a loaded GLTF scene keeping hierarchy intact for animated parts
 * (e.g. windmill blades, sheep legs).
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

        const prepMat = (mat: THREE.Material) => {
          const copy = mat.clone() as THREE.MeshStandardMaterial;
          copy.side = THREE.FrontSide;
          if (playerHex && copy.name === "PlayerColor" && copy.color) {
            copy.color.set(playerHex);
          }
          return copy;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map(prepMat);
        } else if (mesh.material) {
          mesh.material = prepMat(mesh.material);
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
  doubleSidedMats?: string[];
}

export function PlacedModel({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  playerHex,
  doubleSidedMats,
}: PlacedModelProps) {
  const obj = useMergedModel(url, playerHex, doubleSidedMats);
  return (
    <primitive object={obj} position={position} rotation={rotation} scale={scale} />
  );
}
