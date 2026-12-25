import * as THREE from "three";
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

interface MergedPart {
  name: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

const _mergedPartsCache = new Map<string, MergedPart[]>();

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

function getOrBuildMergedParts(
  cacheKey: string,
  scene: THREE.Object3D,
  playerHex?: string,
  doubleSidedMats?: string[],
): MergedPart[] {
  const cached = _mergedPartsCache.get(cacheKey);
  if (cached) return cached;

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
      buckets.set(matKey, { mat: cloned, geos: [] });
    }
    buckets.get(matKey)!.geos.push(g);
  });

  const parts: MergedPart[] = [];
  for (const [key, { mat, geos }] of buckets) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    parts.push({ name: `Merged_${key}`, geometry: merged, material: mat });
  }

  _mergedPartsCache.set(cacheKey, parts);
  return parts;
}

/**
 * Merges all static child meshes of a GLTF scene grouped by material name
 * and shares the merged BufferGeometry + Material across all instances.
 */
export function useMergedModel(
  url: string,
  playerHex?: string,
  doubleSidedMats?: string[],
) {
  const { scene } = useGLTF(url);
  const doubleKey = doubleSidedMats?.join(",") ?? "";

  return useMemo(() => {
    const cacheKey = `${url}|${playerHex ?? ""}|${doubleKey}`;
    const parts = getOrBuildMergedParts(
      cacheKey,
      scene,
      playerHex,
      doubleSidedMats,
    );
    const group = new THREE.Group();
    for (const part of parts) {
      const mesh = new THREE.Mesh(part.geometry, part.material);
      mesh.name = part.name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }, [url, scene, playerHex, doubleKey]);
}

/**
 * Clones a loaded GLTF scene keeping hierarchy intact for animated parts
 * (e.g. windmill blades, sheep legs), disposing cloned materials on unmount.
 */
export function useClonedModel(url: string, playerHex?: string) {
  const { scene } = useGLTF(url);

  const { cloned, ownedMaterials } = useMemo(() => {
    const mats: THREE.Material[] = [];
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const prepMat = (mat: THREE.Material) => {
          const matCopy = mat.clone() as THREE.MeshStandardMaterial;
          matCopy.side = THREE.FrontSide;
          if (playerHex && matCopy.name === "PlayerColor" && matCopy.color) {
            matCopy.color.set(playerHex);
          }
          mats.push(matCopy);
          return matCopy;
        };

        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map(prepMat);
        } else if (mesh.material) {
          mesh.material = prepMat(mesh.material);
        }
      }
    });
    return { cloned: copy, ownedMaterials: mats };
  }, [scene, playerHex]);

  useEffect(() => {
    return () => {
      for (const m of ownedMaterials) m.dispose();
    };
  }, [ownedMaterials]);

  return cloned;
}

interface PlacedModelProps {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  playerHex?: string;
  doubleSidedMats?: string[];
}

export const PlacedModel = memo(function PlacedModel({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  playerHex,
  doubleSidedMats,
}: PlacedModelProps) {
  const obj = useMergedModel(url, playerHex, doubleSidedMats);
  return (
    <primitive
      object={obj}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
});

export interface InstanceTransform {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}

/**
 * Renders many static copies of a merged GLTF model using GPU InstancedMesh
 * (1 draw call per material instead of 1 per instance).
 */
export const InstancedModelBatch = memo(function InstancedModelBatch({
  url,
  transforms,
}: {
  url: string;
  transforms: InstanceTransform[];
}) {
  const { scene } = useGLTF(url);
  const parts = useMemo(
    () => getOrBuildMergedParts(`${url}||`, scene),
    [url, scene],
  );
  const meshRefs = useRef<Array<THREE.InstancedMesh | null>>([]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    for (const mesh of meshRefs.current) {
      if (!mesh) continue;
      transforms.forEach((t, i) => {
        dummy.position.set(t.position[0], t.position[1], t.position[2]);
        dummy.rotation.set(0, t.rotationY ?? 0, 0);
        dummy.scale.setScalar(t.scale ?? 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }, [transforms, parts]);

  if (transforms.length === 0) return null;

  return (
    <group>
      {parts.map((part, idx) => (
        <instancedMesh
          key={`${part.name}-${transforms.length}`}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          args={[part.geometry, part.material, transforms.length]}
          castShadow
          receiveShadow
        />
      ))}
    </group>
  );
});
