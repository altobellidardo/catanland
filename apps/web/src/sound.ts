/**
 * Lightweight procedural Web Audio SFX (zero external audio files).
 */
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "triangle",
  gainPeak = 0.08,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  build() {
    tone(220, 0.09, "triangle", 0.11, 0);
    tone(330, 0.11, "triangle", 0.08, 0.045);
  },
  dice() {
    tone(420, 0.05, "square", 0.04, 0);
    tone(520, 0.05, "square", 0.04, 0.06);
    tone(380, 0.06, "triangle", 0.06, 0.13);
  },
  trade() {
    tone(523.25, 0.12, "sine", 0.08, 0);
    tone(659.25, 0.16, "sine", 0.08, 0.07);
    tone(783.99, 0.22, "sine", 0.07, 0.14);
  },
  robber() {
    tone(140, 0.22, "sawtooth", 0.05, 0);
    tone(105, 0.28, "triangle", 0.06, 0.08);
  },
  error() {
    tone(160, 0.12, "square", 0.04, 0);
  },
  win() {
    tone(523.25, 0.16, "triangle", 0.09, 0);
    tone(659.25, 0.16, "triangle", 0.09, 0.12);
    tone(783.99, 0.20, "triangle", 0.09, 0.24);
    tone(1046.5, 0.36, "triangle", 0.10, 0.38);
  },
};
