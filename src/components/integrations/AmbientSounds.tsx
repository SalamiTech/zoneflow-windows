import { useEffect, useRef } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useTimerStore } from "../../stores/timerStore";

// Web Audio API ambient sound generator
// Generates noise procedurally — no audio files needed

type NoiseType = "white" | "brown" | "pink";

function createNoiseNode(ctx: AudioContext, type: NoiseType): AudioBufferSourceNode {
  const bufferSize = 2 * ctx.sampleRate;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (type === "white") {
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  } else if (type === "brown") {
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (last + 0.02 * white) / 1.02;
      last = data[i];
      data[i] *= 3.5;
    }
  } else {
    // Pink noise (approximation)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      data[i] *= 0.11;
      b6 = white * 0.115926;
    }
  }

  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = true;
  return node;
}

function createFilteredNoise(ctx: AudioContext, frequency: number, q: number): { source: AudioBufferSourceNode; filter: BiquadFilterNode } {
  const source = createNoiseNode(ctx, "white");
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = q;
  source.connect(filter);
  return { source, filter };
}

export function AmbientSoundEngine() {
  const settings = useSettingsStore((s) => s.settings);
  const timerState = useTimerStore((s) => s.state);
  const timerMode = useTimerStore((s) => s.mode);
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const shouldPlay = settings.ambientSoundEnabled && timerState === "running" && timerMode === "focus";

  useEffect(() => {
    if (!shouldPlay) {
      // Stop
      sourcesRef.current.forEach((s) => { try { s.stop(); } catch {} });
      sourcesRef.current = [];
      return;
    }

    const ctx = ctxRef.current ?? new AudioContext();
    ctxRef.current = ctx;

    const gain = ctx.createGain();
    gain.gain.value = settings.ambientVolume * 0.3;
    gain.connect(ctx.destination);
    gainRef.current = gain;

    const sound = settings.ambientSound;
    const sources: AudioBufferSourceNode[] = [];

    if (sound === "white-noise" || sound === "brown-noise" || sound === "pink-noise") {
      const type = sound.replace("-noise", "") as NoiseType;
      const node = createNoiseNode(ctx, type);
      node.connect(gain);
      node.start();
      sources.push(node);
    } else if (sound === "rain") {
      // Simulate rain with filtered noise
      const { source, filter } = createFilteredNoise(ctx, 4000, 0.5);
      filter.connect(gain);
      source.start();
      sources.push(source);

      const { source: s2, filter: f2 } = createFilteredNoise(ctx, 800, 1);
      const g2 = ctx.createGain();
      g2.gain.value = 0.4;
      f2.connect(g2).connect(gain);
      s2.start();
      sources.push(s2);
    } else if (sound === "thunder") {
      // Rain base + low rumble
      const { source, filter } = createFilteredNoise(ctx, 3000, 0.5);
      filter.connect(gain);
      source.start();
      sources.push(source);

      const rumble = createNoiseNode(ctx, "brown");
      const rGain = ctx.createGain();
      rGain.gain.value = 0.6;
      rumble.connect(rGain).connect(gain);
      rumble.start();
      sources.push(rumble);
    } else if (sound === "ocean") {
      const node = createNoiseNode(ctx, "brown");
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.1;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.3;
      lfo.connect(lfoGain).connect(gain.gain);
      lfo.start();
      node.connect(gain);
      node.start();
      sources.push(node);
    } else if (sound === "forest") {
      const { source, filter } = createFilteredNoise(ctx, 6000, 2);
      const g = ctx.createGain();
      g.gain.value = 0.15;
      filter.connect(g).connect(gain);
      source.start();
      sources.push(source);
    } else if (sound === "coffee") {
      // Background murmur
      const node = createNoiseNode(ctx, "pink");
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1500;
      node.connect(lp).connect(gain);
      node.start();
      sources.push(node);
    } else {
      // Fallback to white noise
      const node = createNoiseNode(ctx, "white");
      node.connect(gain);
      node.start();
      sources.push(node);
    }

    sourcesRef.current = sources;

    return () => {
      sources.forEach((s) => { try { s.stop(); } catch {} });
    };
  }, [shouldPlay, settings.ambientSound]);

  // Update volume
  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = settings.ambientVolume * 0.3;
    }
  }, [settings.ambientVolume]);

  return null;
}
