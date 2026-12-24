/**
 * Deterministic seeded PRNG (Mulberry32) so matches and dice rolls
 * are 100% reproducible across client, tests, and future server.
 */
export interface RngState {
  seed: number;
}

export function nextFloat(rng: RngState): { value: number; rng: RngState } {
  let t = (rng.seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, rng: { seed: (rng.seed + 0x6d2b79f5) | 0 } };
}

export function rollDie(rng: RngState): { value: number; rng: RngState } {
  const step = nextFloat(rng);
  return { value: Math.floor(step.value * 6) + 1, rng: step.rng };
}

export function rollDice(rng: RngState): {
  die1: number;
  die2: number;
  total: number;
  rng: RngState;
} {
  const d1 = rollDie(rng);
  const d2 = rollDie(d1.rng);
  return {
    die1: d1.value,
    die2: d2.value,
    total: d1.value + d2.value,
    rng: d2.rng,
  };
}
