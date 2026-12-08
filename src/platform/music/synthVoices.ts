import { noteToFreq } from './miniNotation';

export type ReverbPreset = 'room' | 'hall' | 'temple';

export interface TrackFxConfig {
  masterGain: number;
  fadeInSec?: number;
  reverb?: {
    preset: ReverbPreset;
    wet: number;
  };
  delay?: {
    time: number;
    feedback: number;
    wet: number;
    filterHz: number;
  };
}

export interface TrackBus {
  input: GainNode;
  delaySend: GainNode;
  reverbSend: GainNode;
  masterGain: GainNode;
  dispose: (fadeOutSec?: number) => void;
}

export type VoiceName =
  | 'rhodes'
  | 'marimba'
  | 'kalimba'
  | 'koto'
  | 'oud'
  | 'lute'
  | 'glass'
  | 'fmBell'
  | 'pad'
  | 'warmPad'
  | 'bass'
  | 'upright'
  | 'pulse'
  | 'arp'
  | 'breath'
  | 'flute'
  | 'bd'
  | 'sd'
  | 'brush'
  | 'hh'
  | 'oh'
  | 'rim'
  | 'wood'
  | 'clave'
  | 'shaker'
  | 'dum'
  | 'tek'
  | 'djembe'
  | 'gong'
  | 'tick';

export interface TriggerParams {
  gain: number;
  pan?: number;
  cutoff?: number;
  decay?: number;
  sustain?: number;
  delaySend?: number;
  reverbSend?: number;
}

interface SharedAudioResources {
  noiseBuffer: AudioBuffer;
  irCache: Partial<Record<ReverbPreset, AudioBuffer>>;
}

const CONTEXT_RESOURCES = new WeakMap<AudioContext, SharedAudioResources>();

function seededRand(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function getSharedResources(ctx: AudioContext): SharedAudioResources {
  let res = CONTEXT_RESOURCES.get(ctx);
  if (res) return res;

  const sampleRate = ctx.sampleRate || 44100;
  const noiseLen = Math.floor(sampleRate * 2);
  const noiseBuffer = ctx.createBuffer(1, noiseLen, sampleRate);
  const data = noiseBuffer.getChannelData(0);
  const rand = seededRand(918273);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < noiseLen; i++) {
    const white = rand() * 2 - 1;
    // Slight pink tilt for natural breath/brush texture
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.35) * 0.22;
  }

  res = { noiseBuffer, irCache: {} };
  CONTEXT_RESOURCES.set(ctx, res);
  return res;
}

function getImpulseResponse(ctx: AudioContext, preset: ReverbPreset): AudioBuffer {
  const res = getSharedResources(ctx);
  const cached = res.irCache[preset];
  if (cached) return cached;

  const sr = ctx.sampleRate || 44100;
  const spec =
    preset === 'room'
      ? { sec: 1.15, decay: 3.1, damp: 0.42, preDelay: 0.008 }
      : preset === 'hall'
        ? { sec: 2.2, decay: 2.4, damp: 0.3, preDelay: 0.018 }
        : { sec: 3.2, decay: 2.0, damp: 0.22, preDelay: 0.025 };

  const length = Math.max(1, Math.floor(sr * spec.sec));
  const ir = ctx.createBuffer(2, length, sr);
  const preSamples = Math.floor(sr * spec.preDelay);
  const rand = seededRand(preset === 'room' ? 101 : preset === 'hall' ? 202 : 303);

  for (let ch = 0; ch < 2; ch++) {
    const buf = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      if (i < preSamples) {
        buf[i] = 0;
        continue;
      }
      const t = (i - preSamples) / (length - preSamples);
      const env = Math.pow(1 - t, spec.decay) * (1 - Math.exp(-i / (sr * 0.004)));
      const white = rand() * 2 - 1;
      lp = lp * spec.damp + white * (1 - spec.damp);
      buf[i] = lp * env * 0.72;
    }
  }

  res.irCache[preset] = ir;
  return ir;
}

export function createTrackBus(ctx: AudioContext, fx: TrackFxConfig): TrackBus {
  const input = ctx.createGain();
  const delaySend = ctx.createGain();
  const reverbSend = ctx.createGain();

  const warmthFilter = ctx.createBiquadFilter();
  warmthFilter.type = 'lowpass';
  warmthFilter.frequency.value = 9500;
  warmthFilter.Q.value = 0.55;

  const fadeInSec = Math.max(0.05, fx.fadeInSec ?? 0.55);
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  masterGain.gain.linearRampToValueAtTime(
    Math.max(0.01, Math.min(0.85, fx.masterGain)),
    ctx.currentTime + fadeInSec
  );

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -12;
  compressor.knee.value = 24;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.012;
  compressor.release.value = 0.22;

  input.connect(warmthFilter);
  warmthFilter.connect(masterGain);
  masterGain.connect(compressor);
  compressor.connect(ctx.destination);

  const nodesToCleanup: AudioNode[] = [
    input,
    delaySend,
    reverbSend,
    warmthFilter,
    masterGain,
    compressor,
  ];

  if (fx.reverb && fx.reverb.wet > 0) {
    const convolver = ctx.createConvolver();
    convolver.buffer = getImpulseResponse(ctx, fx.reverb.preset);
    const revWet = ctx.createGain();
    revWet.gain.value = Math.min(0.95, fx.reverb.wet);
    reverbSend.connect(convolver);
    convolver.connect(revWet);
    revWet.connect(warmthFilter);
    nodesToCleanup.push(convolver, revWet);
  }

  if (fx.delay && fx.delay.wet > 0) {
    const dTime = Math.max(0.05, Math.min(0.95, fx.delay.time));
    const delayL = ctx.createDelay(1.2);
    const delayR = ctx.createDelay(1.2);
    delayL.delayTime.value = dTime;
    delayR.delayTime.value = Math.min(1.15, dTime * 1.48);

    const fbFilterL = ctx.createBiquadFilter();
    fbFilterL.type = 'lowpass';
    fbFilterL.frequency.value = fx.delay.filterHz;

    const fbFilterR = ctx.createBiquadFilter();
    fbFilterR.type = 'lowpass';
    fbFilterR.frequency.value = fx.delay.filterHz;

    const fbGain = ctx.createGain();
    fbGain.gain.value = Math.min(0.46, Math.max(0.05, fx.delay.feedback));

    const merger = ctx.createChannelMerger(2);
    const delayWet = ctx.createGain();
    delayWet.gain.value = Math.min(0.8, fx.delay.wet);

    delaySend.connect(delayL);
    delayL.connect(fbFilterL);
    fbFilterL.connect(delayR);
    delayR.connect(fbFilterR);
    fbFilterR.connect(fbGain);
    fbGain.connect(delayL);

    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(delayWet);
    delayWet.connect(warmthFilter);

    nodesToCleanup.push(delayL, delayR, fbFilterL, fbFilterR, fbGain, merger, delayWet);
  }

  let disposed = false;
  const dispose = (fadeOutSec = 0.45) => {
    if (disposed) return;
    disposed = true;
    const safeFade = Math.max(0.05, fadeOutSec);
    try {
      const now = ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + safeFade);
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      for (const n of nodesToCleanup) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    }, Math.ceil(safeFade * 1000) + 80);
  };

  return { input, delaySend, reverbSend, masterGain, dispose };
}

function connectVoiceOutput(
  ctx: AudioContext,
  bus: TrackBus,
  node: AudioNode,
  params: TriggerParams
): void {
  const panVal = Math.max(-0.95, Math.min(0.95, params.pan ?? 0));
  let panTarget: AudioNode = node;

  if (typeof ctx.createStereoPanner === 'function' && Math.abs(panVal) > 0.01) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = panVal;
    node.connect(panner);
    panTarget = panner;
  }

  panTarget.connect(bus.input);

  if (params.delaySend && params.delaySend > 0.001) {
    const ds = ctx.createGain();
    ds.gain.value = Math.min(1, params.delaySend);
    panTarget.connect(ds);
    ds.connect(bus.delaySend);
  }
  if (params.reverbSend && params.reverbSend > 0.001) {
    const rs = ctx.createGain();
    rs.gain.value = Math.min(1, params.reverbSend);
    panTarget.connect(rs);
    rs.connect(bus.reverbSend);
  }
}

export function isPercussionVoice(voice: VoiceName): boolean {
  return (
    voice === 'bd' ||
    voice === 'sd' ||
    voice === 'brush' ||
    voice === 'hh' ||
    voice === 'oh' ||
    voice === 'rim' ||
    voice === 'wood' ||
    voice === 'clave' ||
    voice === 'shaker' ||
    voice === 'dum' ||
    voice === 'tek' ||
    voice === 'djembe' ||
    voice === 'gong' ||
    voice === 'tick'
  );
}

/**
 * Schedules a single Web Audio voice event on the given AudioContext & TrackBus.
 */
export function triggerVoice(
  ctx: AudioContext,
  bus: TrackBus,
  voice: VoiceName,
  token: string,
  time: number,
  duration: number,
  params: TriggerParams
): void {
  const g = Math.max(0.001, Math.min(0.85, params.gain));
  const res = getSharedResources(ctx);

  // ---------------- PERCUSSION / NON-PITCHED VOICES ----------------
  if (voice === 'bd') {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.085);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(g * 1.05, time + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + 0.24);
    amp.gain.linearRampToValueAtTime(0, time + 0.255);
    osc.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    osc.start(time);
    osc.stop(time + 0.26);
    return;
  }

  if (voice === 'sd' || voice === 'brush') {
    const isBrush = voice === 'brush';
    const noise = ctx.createBufferSource();
    noise.buffer = res.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = isBrush ? 'bandpass' : 'highpass';
    filter.frequency.value = isBrush ? 2900 : 1700;
    filter.Q.value = isBrush ? 1.1 : 0.7;

    const amp = ctx.createGain();
    const attack = isBrush ? 0.022 : 0.003;
    const tail = isBrush ? 0.19 : 0.14;
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(g * (isBrush ? 0.45 : 0.65), time + attack);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);

    noise.connect(filter);
    filter.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    noise.start(time, (time * 0.71) % 1.2, tail + 0.04);

    if (!isBrush) {
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(185, time);
      body.frequency.exponentialRampToValueAtTime(110, time + 0.06);
      bodyGain.gain.setValueAtTime(0.0001, time);
      bodyGain.gain.linearRampToValueAtTime(g * 0.55, time + 0.003);
      bodyGain.gain.exponentialRampToValueAtTime(0.0002, time + 0.1);
      body.connect(bodyGain);
      connectVoiceOutput(ctx, bus, bodyGain, params);
      body.start(time);
      body.stop(time + 0.12);
    }
    return;
  }

  if (voice === 'hh' || voice === 'oh' || voice === 'shaker') {
    const tail = voice === 'oh' ? 0.22 : voice === 'shaker' ? 0.085 : 0.042;
    const noise = ctx.createBufferSource();
    noise.buffer = res.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = voice === 'shaker' ? 'bandpass' : 'highpass';
    filter.frequency.value = voice === 'shaker' ? 5400 : 7200;
    filter.Q.value = voice === 'shaker' ? 1.8 : 0.8;

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(
      g * (voice === 'shaker' ? 0.35 : 0.4),
      time + (voice === 'shaker' ? 0.018 : 0.002)
    );
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);
    noise.connect(filter);
    filter.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    noise.start(time, (time * 1.13) % 1.3, tail + 0.03);
    return;
  }

  if (voice === 'rim' || voice === 'clave' || voice === 'wood' || voice === 'tick') {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const amp = ctx.createGain();

    const baseHz =
      voice === 'clave'
        ? 2380
        : voice === 'wood'
          ? 760
          : voice === 'tick'
            ? 3200
            : 940;
    const ratio = voice === 'wood' ? 1.54 : 1.72;
    const tail = voice === 'tick' ? 0.025 : voice === 'wood' ? 0.075 : 0.05;

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(baseHz, time);
    osc2.frequency.setValueAtTime(baseHz * ratio, time);
    if (voice === 'wood') {
      osc.frequency.exponentialRampToValueAtTime(baseHz * 0.94, time + tail);
    }

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(g * 0.6, time + 0.002);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);

    osc.connect(amp);
    osc2.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    osc.start(time);
    osc2.start(time);
    osc.stop(time + tail + 0.02);
    osc2.stop(time + tail + 0.02);
    return;
  }

  if (voice === 'dum' || voice === 'tek' || voice === 'djembe') {
    const isTek = voice === 'tek';
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = isTek ? 'triangle' : 'sine';
    const startHz = isTek ? 520 : voice === 'djembe' ? 165 : 108;
    const endHz = isTek ? 310 : voice === 'djembe' ? 92 : 64;
    const tail = isTek ? 0.095 : 0.24;

    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.065);
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(g * (isTek ? 0.48 : 0.88), time + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);
    osc.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    osc.start(time);
    osc.stop(time + tail + 0.03);

    if (isTek) {
      const slap = ctx.createBufferSource();
      slap.buffer = res.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3400;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, time);
      sg.gain.linearRampToValueAtTime(g * 0.26, time + 0.002);
      sg.gain.exponentialRampToValueAtTime(0.0002, time + 0.045);
      slap.connect(hp);
      hp.connect(sg);
      connectVoiceOutput(ctx, bus, sg, params);
      slap.start(time, (time * 0.5) % 1.0, 0.07);
    }
    return;
  }

  if (voice === 'gong') {
    const base = noteToFreq(token) ?? 110;
    const ratios = [1, 1.47, 2.09, 2.86];
    const tail = Math.max(2.8, Math.min(5.5, duration * 0.95));
    const mix = ctx.createGain();
    mix.gain.setValueAtTime(0.0001, time);
    mix.gain.linearRampToValueAtTime(g * 0.48, time + 0.035);
    mix.gain.exponentialRampToValueAtTime(0.0002, time + tail);
    connectVoiceOutput(ctx, bus, mix, params);

    ratios.forEach((r, idx) => {
      const osc = ctx.createOscillator();
      const pg = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base * r, time);
      pg.gain.value = 1 / (idx + 1);
      osc.connect(pg);
      pg.connect(mix);
      osc.start(time);
      osc.stop(time + tail + 0.08);
    });
    return;
  }

  // ---------------- PITCHED MELODIC & HARMONIC VOICES ----------------
  const freq = noteToFreq(token);
  if (!freq) return;

  const decay = params.decay ?? Math.max(0.18, Math.min(3.5, duration));

  if (voice === 'rhodes') {
    const tail = Math.max(0.65, Math.min(3.2, decay));
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, time);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 3, time);

    modGain.gain.setValueAtTime(freq * 1.4, time);
    modGain.gain.exponentialRampToValueAtTime(0.01, time + 0.16);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(params.cutoff ?? 2400, time);

    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(g * 0.7, time + 0.016);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);
    amp.gain.linearRampToValueAtTime(0, time + tail + 0.03);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(filter);
    filter.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    mod.start(time);
    carrier.start(time);
    mod.stop(time + tail + 0.05);
    carrier.stop(time + tail + 0.05);
    return;
  }

  if (voice === 'marimba' || voice === 'kalimba') {
    const isKalimba = voice === 'kalimba';
    const tail = isKalimba ? Math.min(0.95, Math.max(0.32, decay)) : Math.min(0.62, Math.max(0.24, decay));
    const fund = ctx.createOscillator();
    const over = ctx.createOscillator();
    const overGain = ctx.createGain();
    const amp = ctx.createGain();

    fund.type = 'sine';
    fund.frequency.setValueAtTime(freq, time);
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * (isKalimba ? 2.75 : 4.0), time);

    overGain.gain.setValueAtTime(isKalimba ? 0.28 : 0.35, time);
    overGain.gain.exponentialRampToValueAtTime(0.001, time + (isKalimba ? 0.11 : 0.045));

    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(g * 0.76, time + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);
    amp.gain.linearRampToValueAtTime(0, time + tail + 0.025);

    fund.connect(amp);
    over.connect(overGain);
    overGain.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    fund.start(time);
    over.start(time);
    fund.stop(time + tail + 0.04);
    over.stop(time + tail + 0.04);
    return;
  }

  if (voice === 'koto' || voice === 'oud' || voice === 'lute') {
    const tail = Math.max(0.38, Math.min(2.2, decay));
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc1.type = voice === 'lute' ? 'triangle' : 'sawtooth';
    osc2.type = 'triangle';
    const startFreq = voice === 'koto' ? freq * 1.015 : freq;
    osc1.frequency.setValueAtTime(startFreq, time);
    osc2.frequency.setValueAtTime(freq * (voice === 'lute' ? 2 : 1.002), time);
    if (voice === 'koto') {
      osc1.frequency.exponentialRampToValueAtTime(freq, time + 0.04);
    }

    filter.type = voice === 'oud' ? 'lowpass' : 'lowpass';
    const peakCut = params.cutoff ?? (voice === 'koto' ? 2400 : voice === 'lute' ? 2100 : 1850);
    filter.frequency.setValueAtTime(peakCut, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.3), time + tail * 0.65);
    filter.Q.value = voice === 'koto' ? 1.3 : 1.1;

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = voice === 'lute' ? 0.22 : 0.36;

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(g * 0.54, time + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + tail + 0.05);
    osc2.stop(time + tail + 0.05);
    return;
  }

  if (voice === 'glass' || voice === 'fmBell') {
    const isGlass = voice === 'glass';
    const tail = Math.max(0.45, Math.min(2.6, decay));
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const amp = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, time);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * (isGlass ? 3.0 : 2.0), time);

    modGain.gain.setValueAtTime(freq * (isGlass ? 0.55 : 0.8), time);
    modGain.gain.exponentialRampToValueAtTime(0.01, time + tail * 0.4);

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(g * 0.52, time + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    mod.start(time);
    carrier.start(time);
    mod.stop(time + tail + 0.05);
    carrier.stop(time + tail + 0.05);
    return;
  }

  if (voice === 'pad' || voice === 'warmPad') {
    const isWarm = voice === 'warmPad';
    const tail = Math.max(0.9, duration * 1.15);
    const attack = Math.min(0.45, tail * 0.28);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc1.type = isWarm ? 'triangle' : 'sawtooth';
    osc2.type = isWarm ? 'sine' : 'sawtooth';
    osc1.frequency.setValueAtTime(freq * 0.996, time);
    osc2.frequency.setValueAtTime(freq * 1.004, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(params.cutoff ?? (isWarm ? 850 : 1350), time);
    filter.Q.value = 0.8;

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(g * 0.36, time + attack);
    amp.gain.setValueAtTime(g * 0.34, time + Math.max(attack, tail - 0.35));
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + tail + 0.08);
    osc2.stop(time + tail + 0.08);
    return;
  }

  if (voice === 'bass' || voice === 'upright') {
    const isUpright = voice === 'upright';
    const tail = Math.max(0.24, Math.min(1.35, duration * 0.95));
    const osc1 = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc1.type = isUpright ? 'triangle' : 'sawtooth';
    sub.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    const cut = params.cutoff ?? (isUpright ? 680 : 950);
    filter.frequency.setValueAtTime(cut, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.5), time + tail * 0.6);
    filter.Q.value = isUpright ? 1.2 : 2.1;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.7;

    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(g * 0.8, time + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);
    amp.gain.linearRampToValueAtTime(0, time + tail + 0.025);

    osc1.connect(filter);
    filter.connect(amp);
    sub.connect(subGain);
    subGain.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    osc1.start(time);
    sub.start(time);
    osc1.stop(time + tail + 0.04);
    sub.stop(time + tail + 0.04);
    return;
  }

  if (voice === 'pulse' || voice === 'arp') {
    const tail = Math.max(0.14, Math.min(0.65, decay));
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = voice === 'pulse' ? 'square' : 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const cut = params.cutoff ?? 2200;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cut, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, cut * 0.24), time + tail);
    filter.Q.value = 2.0;

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(g * 0.38, time + 0.009);
    amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);

    osc.connect(filter);
    filter.connect(amp);
    connectVoiceOutput(ctx, bus, amp, params);
    osc.start(time);
    osc.stop(time + tail + 0.04);
    return;
  }

  // 'breath' (shakuhachi) or 'flute'
  const isBreath = voice === 'breath';
  const tail = Math.max(0.35, Math.min(2.4, duration * 0.96));
  const attack = isBreath ? Math.min(0.22, tail * 0.3) : Math.min(0.09, tail * 0.2);

  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const amp = ctx.createGain();

  osc.type = isBreath ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(4.8, time);
  lfoGain.gain.setValueAtTime(0, time);
  lfoGain.gain.linearRampToValueAtTime(freq * 0.008, time + attack + 0.15);

  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(g * 0.48, time + attack);
  amp.gain.setValueAtTime(g * 0.42, time + Math.max(attack, tail - 0.14));
  amp.gain.exponentialRampToValueAtTime(0.0002, time + tail);

  osc.connect(amp);
  connectVoiceOutput(ctx, bus, amp, params);
  lfo.start(time);
  osc.start(time);
  lfo.stop(time + tail + 0.05);
  osc.stop(time + tail + 0.05);

  if (isBreath) {
    const air = ctx.createBufferSource();
    air.buffer = res.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(4500, freq * 2.2);
    bp.Q.value = 5;
    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, time);
    airGain.gain.linearRampToValueAtTime(g * 0.14, time + attack);
    airGain.gain.exponentialRampToValueAtTime(0.0002, time + Math.min(tail, attack + 0.45));
    air.connect(bp);
    bp.connect(airGain);
    connectVoiceOutput(ctx, bus, airGain, params);
    air.start(time, (time * 0.37) % 1.0, tail + 0.05);
  }
}
