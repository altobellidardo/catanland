import { memo, useMemo } from "react";
import * as THREE from "three";
import { HEX_HEIGHT, axialToWorld } from "@catan/shared";

const _robberTargetGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.45, 6);
const _robberTargetMat = new THREE.MeshBasicMaterial({
  color: "#eab952",
  transparent: true,
  opacity: 0.28,
});
const _tokenCircleGeo = new THREE.CircleGeometry(0.42, 20);
const _robberTokenRingGeo = new THREE.RingGeometry(0.41, 0.51, 28);
const _robberTokenRingMat = new THREE.MeshBasicMaterial({
  color: "#d13a2e",
  depthTest: false,
  depthWrite: false,
});

const PROB_DOTS: Record<number, number> = {
  2: 1,
  12: 1,
  3: 2,
  11: 2,
  4: 3,
  10: 3,
  5: 4,
  9: 4,
  6: 5,
  8: 5,
};

function makeTokenTexture(value: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const isRed = value === 6 || value === 8;

  ctx.fillStyle = isRed ? "#f6e5c4" : "#f4ead2";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 13;
  ctx.strokeStyle = isRed ? "#8c231b" : "#5c402b";
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.strokeStyle = isRed
    ? "rgba(197, 155, 71, 0.7)"
    : "rgba(197, 155, 71, 0.55)";
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 15, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = isRed ? "#b92d22" : "#2b2118";
  ctx.font = "bold 54px Alegreya, Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(value), size / 2, size / 2 - 6);

  const dots = PROB_DOTS[value] ?? 0;
  const spacing = 14;
  const startX = size / 2 - ((dots - 1) * spacing) / 2;
  ctx.fillStyle = isRed ? "#b92d22" : "#5c402b";
  for (let i = 0; i < dots; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * spacing, size / 2 + 30, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

const _tokenTexCache = new Map<number, THREE.CanvasTexture>();
function getTokenTexture(value: number): THREE.CanvasTexture {
  if (!_tokenTexCache.has(value)) {
    _tokenTexCache.set(value, makeTokenTexture(value));
  }
  return _tokenTexCache.get(value)!;
}

export const NumberToken = memo(function NumberToken({
  coord,
  token,
  isRobber,
  canSelectRobber,
  onSelectHex,
}: {
  coord: { q: number; r: number };
  token: number | null;
  isRobber: boolean;
  canSelectRobber: boolean;
  onSelectHex: () => void;
}) {
  const [x, z] = axialToWorld(coord);
  const surfaceY = HEX_HEIGHT * 0.86;
  const tex = useMemo(
    () => (token !== null ? getTokenTexture(token) : null),
    [token],
  );

  return (
    <group position={[x, surfaceY, z]}>
      {canSelectRobber && !isRobber && (
        <mesh
          position={[0, 0.25, 0]}
          geometry={_robberTargetGeo}
          material={_robberTargetMat}
          onClick={(e) => {
            e.stopPropagation();
            onSelectHex();
          }}
        />
      )}

      {token !== null && tex && (
        <group position={[isRobber ? 0.32 : 0, 0.08, 0.58]}>
          {isRobber && (
            <mesh
              position={[0, -0.005, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={_robberTokenRingGeo}
              material={_robberTokenRingMat}
              renderOrder={10}
            />
          )}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={_tokenCircleGeo}
            renderOrder={11}
          >
            <meshBasicMaterial
              map={tex}
              color={isRobber ? "#f29b90" : "#ffffff"}
              transparent={isRobber}
              opacity={isRobber ? 0.95 : 1}
              depthTest={false}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
});
