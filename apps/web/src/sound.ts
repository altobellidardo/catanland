import type { Resource } from "@catan/game-core";

/**
 * Lightweight procedural Web Audio SFX + optional ocean breeze ambience (zero external audio files).
 */
let audioCtx: AudioContext | null = null;
let oceanNodes: {
  source: AudioBufferSourceNode;
  lfo: OscillatorNode;
  masterGain: GainNode;
} | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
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
  delay = 0,
  freqEnd?: number,
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, freqEnd),
      now + duration,
    );
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const ambientOcean = {
  start() {
    if (oceanNodes) return;
    const ctx = getCtx();
    if (!ctx) return;

    // 3-second looping soft noise buffer filtered into gentle coastal waves
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 2.8;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;

    const waveGain = ctx.createGain();
    waveGain.gain.value = 0.024;

    const lfo = ctx.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.16; // ~6s per gentle wave
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.014;
    lfo.connect(lfoGain);
    lfoGain.connect(waveGain.gain);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.6);

    source.connect(filter);
    filter.connect(waveGain);
    waveGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    source.start();
    lfo.start();
    oceanNodes = { source, lfo, masterGain };
  },

  stop() {
    if (!oceanNodes || !audioCtx) return;
    const { source, lfo, masterGain } = oceanNodes;
    oceanNodes = null;
    try {
      masterGain.gain.linearRampToValueAtTime(
        0.0001,
        audioCtx.currentTime + 0.25,
      );
      setTimeout(() => {
        try {
          source.stop();
          lfo.stop();
        } catch {
          // already stopped
        }
      }, 280);
    } catch {
      // ignore
    }
  },
};

export const sfx = {
  /** Soft wooden tap when previewing a placement on touch devices */
  select() {
    tone(330, 0.045, "triangle", 0.055, 0, 260);
  },
  /** Crisp wooden thud + subtle chime when placing a structure or road */
  build() {
    tone(145, 0.08, "triangle", 0.14, 0, 72);
    tone(290, 0.09, "triangle", 0.07, 0.045, 340);
  },
  dice() {
    tone(420, 0.05, "square", 0.035, 0);
    tone(520, 0.05, "square", 0.035, 0.06);
    tone(380, 0.06, "triangle", 0.055, 0.13);
    tone(460, 0.05, "triangle", 0.04, 0.2);
  },
  /** Distinct procedural timbre per collected resource */
  collect(resource: Resource) {
    if (resource === "wood") {
      tone(210, 0.08, "triangle", 0.09, 0, 165);
    } else if (resource === "clay") {
      tone(150, 0.1, "sine", 0.1, 0, 115);
    } else if (resource === "sheep") {
      tone(392, 0.11, "sine", 0.07, 0, 440);
    } else if (resource === "wheat") {
      tone(587.3, 0.1, "triangle", 0.065, 0, 659.25);
    } else {
      // ore: crisp metallic chime
      tone(880, 0.14, "sine", 0.06, 0, 1318.5);
    }
  },
  trade() {
    tone(523.25, 0.12, "sine", 0.08, 0);
    tone(659.25, 0.16, "sine", 0.08, 0.07);
    tone(783.99, 0.22, "sine", 0.07, 0.14);
  },
  achievement() {
    tone(440, 0.12, "triangle", 0.08, 0);
    tone(554.37, 0.12, "triangle", 0.08, 0.08);
    tone(659.25, 0.18, "triangle", 0.09, 0.16);
    tone(880, 0.28, "sine", 0.08, 0.25);
  },
  robber() {
    tone(140, 0.22, "sawtooth", 0.045, 0, 95);
    tone(105, 0.28, "triangle", 0.06, 0.08, 78);
  },
  error() {
    tone(160, 0.12, "square", 0.04, 0);
  },
  win() {
    tone(523.25, 0.16, "triangle", 0.09, 0);
    tone(659.25, 0.16, "triangle", 0.09, 0.12);
    tone(783.99, 0.2, "triangle", 0.09, 0.24);
    tone(1046.5, 0.36, "triangle", 0.1, 0.38);
  },
};
