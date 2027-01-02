import type { Resource } from "@catan/game-core";

export interface BannerEvent {
  id: number;
  title: string;
  subtitle?: string;
  accent?: string;
}

export interface CollectBurst {
  id: number;
  hexId: string;
  resource: Resource;
  amount: number;
}

export interface BuildFxEvent {
  id: number;
  /** vertexId or edgeId */
  targetId: string;
  kind: "settlement" | "city" | "road";
  pos: [number, number, number];
}

export interface CardGainPulse {
  id: number;
  gains: Partial<Record<Resource, number>>;
}

export interface CaravanTrip {
  id: number;
  from: [number, number];
  to: [number, number];
  waypoints?: [number, number][];
}

export interface PendingPlacement {
  kind: "vertex" | "edge";
  id: string;
  action: "settlement" | "city" | "road";
}

export interface VpSnapshot {
  turn: number;
  vps: number[];
}

export interface DebugActions {
  skipSetup: () => void;
  grantResources: () => void;
  forceRoll: (total: number) => void;
  moveRobberToMountain: () => void;
  nextPlayer: () => void;
  testBanner: () => void;
  testCollect: () => void;
  testCaravan: () => void;
  forceWin: () => void;
}
