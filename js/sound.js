// =========================================================
// Web Audio Procedural SFX Synthesizer (plush & rocker)
// Zero external audio files — synthesized live in browser
// =========================================================

(function () {
  const PLUSH = {
    duration: 0.15,
    seed: 16,
    loudness: -19,
    lowpass: 3200,
    reverb: { mix: 0.06, decay: 0.25, predelay: 0.01, damp: 3000 },
    layers: [
      {
        type: "tone",
        wave: "triangle",
        freq: { from: 290, to: 220, time: 0.03, curve: 3 },
        at: 0,
        gain: 0,
        env: { attack: 0.004, decay: 0.06, curve: 6 },
        filter: { type: "lowpass", freq: 1100, q: 0.6 }
      },
      {
        type: "noise",
        color: "pink",
        at: 0,
        gain: -15,
        punch: true,
        filter: [
          { type: "bandpass", freq: 600, q: 0.6 },
          { type: "lowpass", freq: 1560, q: 0.5 }
        ],
        env: { attack: 0.003, decay: 0.02, curve: 6 }
      },
      {
        type: "tone",
        wave: "triangle",
        freq: { from: 330, to: 400, time: 0.04, curve: 3 },
        at: 0.075,
        gain: -10,
        env: { attack: 0.006, decay: 0.05, curve: 6 },
        filter: { type: "lowpass", freq: 1400, q: 0.6 }
      }
    ]
  };

  const ROCKER = {
    duration: 0.1,
    seed: 36,
    loudness: -19.5,
    lowpass: 6000,
    reverb: { mix: 0.05, decay: 0.2, predelay: 0.01, damp: 5000 },
    layers: [
      {
        type: "noise",
        color: "pink",
        at: 0,
        gain: -9,
        punch: true,
        filter: [
          { type: "bandpass", freq: 700, q: 0.7 },
          { type: "lowpass", freq: 1820, q: 0.5 }
        ],
        env: { attack: 0.0015, decay: 0.012, curve: 6 }
      },
      {
        type: "tone",
        wave: "triangle",
        freq: { from: 240, to: 190, time: 0.012, curve: 3 },
        at: 0,
        gain: -6,
        env: { attack: 0.002, decay: 0.03, curve: 6 },
        filter: { type: "lowpass", freq: 1200, q: 0.6 }
      },
      {
        type: "noise",
        color: "pink",
        at: 0.032,
        gain: -12,
        punch: true,
        filter: [
          { type: "bandpass", freq: 1500, q: 0.9 },
          { type: "lowpass", freq: 3900, q: 0.5 }
        ],
        env: { attack: 0.001, decay: 0.006, curve: 6 }
      },
      {
        type: "tone",
        freq: { from: 820, to: 720, time: 0.01, curve: 3 },
        at: 0.032,
        gain: -14,
        env: { attack: 0.0015, decay: 0.02, curve: 6 }
      }
    ]
  };

  let audioCtx = null;
  const reverbCache = new Map();

  function getContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function dbToGain(db) {
    return Math.pow(10, db / 20);
  }

  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createPinkNoiseBuffer(ctx, duration, seed) {
    const length = Math.max(1, Math.ceil(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const rand = createRng(seed);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = rand() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  function getReverbBuffer(ctx, reverb, seed) {
    const key = `${reverb.decay}-${reverb.predelay}-${seed}`;
    if (reverbCache.has(key)) return reverbCache.get(key);

    const len = Math.max(1, Math.ceil(ctx.sampleRate * (reverb.predelay + reverb.decay)));
    const ir = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = ir.getChannelData(0);
    const rand = createRng(seed + 99);
    const preSamples = Math.floor(reverb.predelay * ctx.sampleRate);

    for (let i = preSamples; i < len; i++) {
      const t = (i - preSamples) / (len - preSamples);
      data[i] = (rand() * 2 - 1) * Math.pow(1 - t, 3.2);
    }

    reverbCache.set(key, ir);
    return ir;
  }

  function applyCurve(param, from, to, start, dur, curve) {
    const steps = 24;
    const values = new Float32Array(steps);
    for (let i = 0; i < steps; i++) {
      const p = i / (steps - 1);
      const shaped = 1 - Math.pow(1 - p, curve || 3);
      values[i] = from + (to - from) * shaped;
    }
    param.setValueAtTime(from, start);
    param.setValueCurveAtTime(values, start, Math.max(0.002, dur));
  }

  function buildFilterChain(ctx, filterSpec, inputNode) {
    if (!filterSpec) return inputNode;
    const list = Array.isArray(filterSpec) ? filterSpec : [filterSpec];
    let current = inputNode;
    list.forEach((f) => {
      const node = ctx.createBiquadFilter();
      node.type = f.type || "lowpass";
      node.frequency.value = f.freq || 1500;
      if (typeof f.q === "number") node.Q.value = f.q;
      current.connect(node);
      current = node;
    });
    return current;
  }

  function playPatch(patch) {
    const ctx = getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    // Boosted slightly above raw -19dB so it's clearly audible on laptop speakers
    masterGain.gain.value = dbToGain(patch.loudness + 12);

    const masterLp = ctx.createBiquadFilter();
    masterLp.type = "lowpass";
    masterLp.frequency.value = patch.lowpass || 4000;

    masterLp.connect(masterGain);

    if (patch.reverb && patch.reverb.mix > 0) {
      const dry = ctx.createGain();
      dry.gain.value = 1 - patch.reverb.mix;
      masterGain.connect(dry);
      dry.connect(ctx.destination);

      const wet = ctx.createGain();
      wet.gain.value = patch.reverb.mix;
      const damp = ctx.createBiquadFilter();
      damp.type = "lowpass";
      damp.frequency.value = patch.reverb.damp || 3000;
      const convolver = ctx.createConvolver();
      convolver.buffer = getReverbBuffer(ctx, patch.reverb, patch.seed || 1);

      masterGain.connect(convolver);
      convolver.connect(damp);
      damp.connect(wet);
      wet.connect(ctx.destination);
    } else {
      masterGain.connect(ctx.destination);
    }

    patch.layers.forEach((layer, idx) => {
      const start = now + (layer.at || 0);
      const attack = layer.env?.attack ?? 0.003;
      const decay = layer.env?.decay ?? 0.04;
      const curve = layer.env?.curve ?? 6;
      const layerPeak = dbToGain(layer.gain ?? 0);

      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(0.0001, start);
      envGain.gain.linearRampToValueAtTime(layerPeak, start + attack);

      const decayValues = new Float32Array(24);
      for (let i = 0; i < 24; i++) {
        const p = i / 23;
        decayValues[i] = Math.max(0.0001, layerPeak * Math.pow(1 - p, curve));
      }
      envGain.gain.setValueCurveAtTime(decayValues, start + attack, Math.max(0.004, decay));

      let source;
      const stopAt = start + attack + decay + 0.02;

      if (layer.type === "tone") {
        source = ctx.createOscillator();
        source.type = layer.wave || "sine";
        if (layer.freq && typeof layer.freq === "object") {
          applyCurve(
            source.frequency,
            layer.freq.from,
            layer.freq.to,
            start,
            layer.freq.time || 0.02,
            layer.freq.curve || 3
          );
        } else {
          source.frequency.setValueAtTime(layer.freq || 300, start);
        }
      } else {
        source = ctx.createBufferSource();
        source.buffer = createPinkNoiseBuffer(
          ctx,
          Math.max(0.05, attack + decay + 0.03),
          (patch.seed || 1) + idx * 17
        );
      }

      const filtered = buildFilterChain(ctx, layer.filter, source);
      filtered.connect(envGain);
      envGain.connect(masterLp);

      source.start(start);
      source.stop(stopAt);
    });
  }

  window.playPlushSound = () => playPatch(PLUSH);
  window.playRockerSound = () => playPatch(ROCKER);
})();
