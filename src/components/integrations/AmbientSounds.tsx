import { useEffect, useRef } from "react";
import { useSettingsStore } from "../../stores/settingsStore";
import { useTimerStore } from "../../stores/timerStore";

// Web Audio API ambient sound generator
// Matches AmbientSoundscapeService.swift: procedural noise, no audio files
// Focus volume: 0.6, Break volume: 0.3 (from macOS app)

const FOCUS_VOLUME = 0.6;
const BREAK_VOLUME = 0.3;

type NoiseType = "white" | "brown" | "pink";

function createNoiseBuffer(ctx: AudioContext, type: NoiseType): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const bufferSize = 2 * sampleRate; // 2-second buffer (matches macOS)
  const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
  const data = buffer.getChannelData(0);

  if (type === "white") {
    // Matches: random * 2 - 1, scaled by 0.3
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.3;
    }
  } else if (type === "brown") {
    // Matches: lastValue = (lastValue + 0.02 * white) / 1.02, scaled by 3.5 * 0.3
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5 * 0.3;
    }
  } else {
    // Pink noise: matches macOS approximation
    // lastValue = 0.99886 * lastValue + white * 0.0555179, scaled by 0.3
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = 0.99886 * last + white * 0.0555179;
      data[i] = last * 0.3;
    }
  }

  return buffer;
}

function createLoopingSource(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

function createFilteredNoise(
  ctx: AudioContext,
  frequency: number,
  q: number,
  gain: number
): { source: AudioBufferSourceNode; output: GainNode } {
  const buffer = createNoiseBuffer(ctx, "white");
  const source = createLoopingSource(ctx, buffer);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gNode = ctx.createGain();
  gNode.gain.value = gain;
  source.connect(filter).connect(gNode);
  return { source, output: gNode };
}

export function AmbientSoundEngine() {
  const settings = useSettingsStore((s) => s.settings);
  const timerState = useTimerStore((s) => s.state);
  const timerMode = useTimerStore((s) => s.mode);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const shouldPlay = settings.ambientSoundEnabled && timerState === "running";
  const targetVolume = timerMode === "focus" ? FOCUS_VOLUME : BREAK_VOLUME;

  useEffect(() => {
    if (!shouldPlay) {
      sourcesRef.current.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } });
      sourcesRef.current = [];
      return;
    }

    const ctx = ctxRef.current ?? new AudioContext();
    ctxRef.current = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = settings.ambientVolume * targetVolume;
    masterGain.connect(ctx.destination);
    masterGainRef.current = masterGain;

    const sound = settings.ambientSound;
    const sources: AudioBufferSourceNode[] = [];

    if (sound === "white-noise" || sound === "brown-noise" || sound === "pink-noise") {
      const type = sound.replace("-noise", "") as NoiseType;
      const buffer = createNoiseBuffer(ctx, type);
      const source = createLoopingSource(ctx, buffer);
      source.connect(masterGain);
      source.start();
      sources.push(source);
    } else if (sound === "rain") {
      // High-frequency filtered noise (rain drops) + mid-range (ambiance)
      const { source: s1, output: o1 } = createFilteredNoise(ctx, 4000, 0.5, 1.0);
      o1.connect(masterGain);
      s1.start();
      sources.push(s1);

      const { source: s2, output: o2 } = createFilteredNoise(ctx, 800, 1.0, 0.4);
      o2.connect(masterGain);
      s2.start();
      sources.push(s2);
    } else if (sound === "thunder") {
      // Rain base + low brown noise rumble
      const { source: s1, output: o1 } = createFilteredNoise(ctx, 3000, 0.5, 1.0);
      o1.connect(masterGain);
      s1.start();
      sources.push(s1);

      const brownBuffer = createNoiseBuffer(ctx, "brown");
      const rumble = createLoopingSource(ctx, brownBuffer);
      const rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.6;
      rumble.connect(rumbleGain).connect(masterGain);
      rumble.start();
      sources.push(rumble);
    } else if (sound === "ocean") {
      // Brown noise with LFO modulation for wave rhythm
      const brownBuffer = createNoiseBuffer(ctx, "brown");
      const source = createLoopingSource(ctx, brownBuffer);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.1; // Slow wave rhythm
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.3;
      lfo.connect(lfoGain);
      const waveGain = ctx.createGain();
      waveGain.gain.value = 1.0;
      lfoGain.connect(waveGain.gain);
      source.connect(waveGain).connect(masterGain);
      source.start();
      lfo.start();
      sources.push(source);
    } else if (sound === "forest") {
      // High-pitched filtered noise (birds/wind)
      const { source: s1, output: o1 } = createFilteredNoise(ctx, 6000, 2.0, 0.15);
      o1.connect(masterGain);
      s1.start();
      sources.push(s1);

      // Soft low rustle
      const { source: s2, output: o2 } = createFilteredNoise(ctx, 300, 0.8, 0.1);
      o2.connect(masterGain);
      s2.start();
      sources.push(s2);
    } else if (sound === "coffee") {
      // Low-pass filtered pink noise (background murmur)
      const pinkBuffer = createNoiseBuffer(ctx, "pink");
      const source = createLoopingSource(ctx, pinkBuffer);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1500;
      source.connect(lp).connect(masterGain);
      source.start();
      sources.push(source);
    } else {
      const buffer = createNoiseBuffer(ctx, "white");
      const source = createLoopingSource(ctx, buffer);
      source.connect(masterGain);
      source.start();
      sources.push(source);
    }

    sourcesRef.current = sources;

    return () => {
      sources.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } });
    };
  }, [shouldPlay, settings.ambientSound]);

  // Smoothly adjust volume when mode changes (focus vs break) or slider moves
  useEffect(() => {
    if (masterGainRef.current) {
      masterGainRef.current.gain.value = settings.ambientVolume * targetVolume;
    }
  }, [settings.ambientVolume, targetVolume]);

  return null;
}
