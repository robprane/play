import { PatternFn, every, fast, mini, rev, shift, slow, stack } from './miniNotation';
import { ReverbPreset, VoiceName } from './synthVoices';

export interface PatternLayer {
  voice: VoiceName;
  pattern: PatternFn;
  gain: number;
  pan?: number | ((cycle: number, eventIndex: number) => number);
  cutoff?: number | ((cycle: number) => number);
  decay?: number;
  sustain?: number;
  delaySend?: number;
  reverbSend?: number;
  /** Optional phrase muting: return true to skip this layer on `cycle` */
  muteEvery?: (cycle: number) => boolean;
}

export interface PatternTrack {
  id: string;
  cps: number;
  swing?: number;
  masterGain: number;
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
  layers: PatternLayer[];
}

export const TRACK_DEFINITIONS: Record<string, PatternTrack> = {
  /**
   * MENU / LOBBY — Warm Lo-Fi Rhodes Café
   * Lush Neo-Soul Maj9 voicings, upright bass, brushed drums, gentle marimba answers
   */
  lobby: {
    id: 'lobby',
    cps: 0.34,
    swing: 0.14,
    masterGain: 0.28,
    reverb: { preset: 'room', wet: 0.34 },
    delay: { time: 0.37, feedback: 0.26, wet: 0.16, filterHz: 1800 },
    layers: [
      {
        voice: 'rhodes',
        pattern: mini(
          '< [[f3,a3,c4,e4,g4]@3 [e4,g4]] [e3,g3,b3,d4] [d3,f3,a3,c4,e4] [g2,f3,a3,b3,e4] [[c3,e3,g3,b3,d4]@3 [d4,g4]] [a2,g3,c#4,e4] [d3,f3,a3,c4] [[g2,f3,a3,c4]@3 [g2,f3,ab3,b3]] >'
        ),
        gain: 0.2,
        pan: -0.15,
        cutoff: 2200,
        decay: 2.3,
        reverbSend: 0.45,
        delaySend: 0.2,
      },
      {
        voice: 'upright',
        pattern: mini(
          '< [f2 ~ c2 f2] [e2 ~ b1 e2] [d2 ~ a1 d2] [g1 ~ d2 ~] [c2 ~ g1 c2] [a1 ~ e2 a1] [d2 ~ f2 d2] [g1 ~ d2 g2] >'
        ),
        gain: 0.24,
        pan: 0.05,
        cutoff: 650,
      },
      {
        voice: 'marimba',
        pattern: every(
          4,
          rev,
          mini('~ ~ [e5 g5] ~ [d5 c5] ~ a4?0.7 ~')
        ),
        gain: 0.11,
        pan: 0.35,
        delaySend: 0.42,
        reverbSend: 0.35,
        muteEvery: (c) => c % 8 < 2,
      },
      {
        voice: 'bd',
        pattern: mini('bd ~ ~ [~ bd?0.5] ~ ~ bd?0.4 ~'),
        gain: 0.19,
      },
      {
        voice: 'brush',
        pattern: mini('~ ~ brush ~ ~ ~ brush [~ brush?0.3]'),
        gain: 0.12,
        pan: -0.18,
        reverbSend: 0.22,
      },
      {
        voice: 'shaker',
        pattern: mini('shaker(5,8)'),
        gain: 0.07,
        pan: 0.25,
      },
    ],
  },

  /**
   * FOUR IN A ROW — Sunlit Balearic Marimba & Kalimba
   * Upbeat D Lydian interlocking wooden mallets, bouncy calypso bass, crisp rim & shaker
   */
  coastal: {
    id: 'coastal',
    cps: 0.44,
    swing: 0.06,
    masterGain: 0.27,
    reverb: { preset: 'room', wet: 0.28 },
    delay: { time: 0.28, feedback: 0.31, wet: 0.22, filterHz: 3400 },
    layers: [
      {
        voice: 'marimba',
        pattern: mini(
          '< [[d4,f#4,a4] ~ [d4,f#4,a4] [e4,g#4,b4] ~ [d4,f#4,a4] ~ ~] [[b3,d4,f#4] ~ [b3,d4,f#4] [d4,f#4,a4] ~ [b3,d4,f#4] ~ ~] [[g3,b3,d4,f#4] ~ [g3,b3,d4] [a3,c#4,e4] ~ [g3,b3,d4] ~ ~] [[a3,c#4,e4,g#4] ~ [a3,c#4,e4] ~ [b3,d4,f#4] ~ [a3,c#4,e4] ~] >'
        ),
        gain: 0.16,
        pan: -0.22,
        reverbSend: 0.28,
        delaySend: 0.18,
      },
      {
        voice: 'kalimba',
        pattern: every(
          4,
          rev,
          mini('< a4 f#5 e5 d5 b4 g#5 f#5 e5 >(7,16)')
        ),
        gain: 0.14,
        pan: (c, idx) => Math.sin((c * 7 + idx) * 0.7) * 0.45,
        delaySend: 0.38,
        reverbSend: 0.3,
      },
      {
        voice: 'bass',
        pattern: mini(
          '< [d2 ~ a1 d2 ~ a1 ~] [b1 ~ f#1 b1 ~ f#1 ~] [g1 ~ d2 g1 ~ d2 ~] [a1 ~ e2 a1 ~ g#1 ~] >'
        ),
        gain: 0.22,
        cutoff: 880,
      },
      {
        voice: 'bd',
        pattern: mini('bd(3,8)'),
        gain: 0.17,
      },
      {
        voice: 'clave',
        pattern: mini('clave(3,8,1)'),
        gain: 0.09,
        pan: 0.28,
        reverbSend: 0.25,
      },
      {
        voice: 'shaker',
        pattern: mini('shaker*8'),
        gain: 0.06,
        pan: -0.25,
      },
    ],
  },

  /**
   * RENEGADE — Nocturnal Jazz-Noir Trip-Hop
   * Moody E Dorian walking upright, dub-delayed Rhodes stabs, swung beat & distant FM bell
   */
  emerald: {
    id: 'emerald',
    cps: 0.36,
    swing: 0.18,
    masterGain: 0.28,
    reverb: { preset: 'hall', wet: 0.4 },
    delay: { time: 0.46, feedback: 0.36, wet: 0.26, filterHz: 1550 },
    layers: [
      {
        voice: 'upright',
        pattern: mini(
          '< [e2 ~ g2 [a2 b2] ~ d2 b1 ~] [c2 ~ g1 c2 ~ d2 e2 ~] [a1 ~ e2 g2 ~ f#2 d2 ~] [b1 ~ f#2 a2 ~ g2 f#2 d2] >'
        ),
        gain: 0.24,
        cutoff: 620,
      },
      {
        voice: 'rhodes',
        pattern: mini(
          '< [~ [e3,g3,b3,d4,f#4] ~ ~] [~ [c3,e3,g3,b3,d4] ~ ~] [~ [a2,c3,e3,g3,b3] ~ ~] [~ [b2,d3,f#3,a3] ~ [d3,f#3,a3,c4]?0.6] >'
        ),
        gain: 0.18,
        pan: -0.2,
        cutoff: 1750,
        decay: 1.8,
        delaySend: 0.46,
        reverbSend: 0.45,
      },
      {
        voice: 'fmBell',
        pattern: every(
          3,
          shift(0.25),
          mini('~ b5 ~ [a5 g5?0.6] ~ f#5?0.7 ~ d5')
        ),
        gain: 0.09,
        pan: 0.38,
        decay: 1.9,
        delaySend: 0.42,
        reverbSend: 0.65,
        muteEvery: (c) => c % 8 < 4,
      },
      {
        voice: 'bd',
        pattern: mini('bd ~ ~ bd?0.5 ~ ~ [bd ~] ~'),
        gain: 0.2,
      },
      {
        voice: 'rim',
        pattern: mini('~ ~ ~ ~ rim ~ ~ [rim?0.4 ~]'),
        gain: 0.12,
        pan: -0.15,
        delaySend: 0.3,
      },
      {
        voice: 'hh',
        pattern: stack(mini('hh*8'), mini('~ ~ ~ ~ ~ ~ oh?0.35 ~')),
        gain: 0.075,
        pan: 0.22,
      },
    ],
  },

  /**
   * MANCALA — 12/8 Desert Courtyard Oud & Darbuka
   * D Hijaz (Phrygian Dominant) plucked oud, interlocking seed-drop kalimba & compound hand drums
   */
  oasis: {
    id: 'oasis',
    cps: 0.4,
    swing: 0.0,
    masterGain: 0.27,
    reverb: { preset: 'hall', wet: 0.42 },
    delay: { time: 0.31, feedback: 0.29, wet: 0.2, filterHz: 2300 },
    layers: [
      {
        voice: 'warmPad',
        pattern: slow(2, mini('< [d2,a2] [eb2,bb2] [c2,g2] [d2,a2] >')),
        gain: 0.16,
        cutoff: 720,
        reverbSend: 0.65,
      },
      {
        voice: 'oud',
        pattern: every(
          4,
          rev,
          mini(
            '< [d3@2 f#3 g3 a3 ~ bb3 a3 g3 f#3 eb3 d3] [d3@2 eb3 f#3 g3 a3 ~ c4 bb3 a3 g3 f#3] [c3@2 eb3 g3 bb3 a3 g3 f#3 eb3 d3 ~ ~] [d3 ~ a3 g3 f#3 eb3 d3 ~ a2 c3 d3 ~] >'
          )
        ),
        gain: 0.17,
        pan: -0.18,
        cutoff: 2250,
        decay: 0.85,
        delaySend: 0.28,
        reverbSend: 0.45,
      },
      {
        voice: 'kalimba',
        pattern: mini('< a4 g4 f#4 eb4 d4 >(7,12)'),
        gain: 0.11,
        pan: 0.42,
        delaySend: 0.35,
        reverbSend: 0.35,
        muteEvery: (c) => c % 8 === 0 || c % 8 === 7,
      },
      {
        voice: 'dum',
        pattern: mini('dum ~ ~ ~ dum ~ ~ dum ~ ~ ~ ~'),
        gain: 0.2,
      },
      {
        voice: 'tek',
        pattern: mini('~ ~ tek ~ ~ tek ~ ~ tek ~ tek?0.7 ~'),
        gain: 0.12,
        pan: 0.18,
        reverbSend: 0.25,
      },
      {
        voice: 'shaker',
        pattern: mini('shaker(9,12)'),
        gain: 0.055,
        pan: -0.28,
      },
    ],
  },

  /**
   * ULTIMATE TIC-TAC-TOE — Polyrhythmic IDM / Strudel Synth-Matrix
   * 3-vs-4 & 5-vs-8 F Minor arpeggiated pulses, sweeping cutoff filter & crisp micro-glitch beat
   */
  indigo: {
    id: 'indigo',
    cps: 0.48,
    swing: 0.0,
    masterGain: 0.26,
    reverb: { preset: 'room', wet: 0.3 },
    delay: { time: 0.26, feedback: 0.35, wet: 0.24, filterHz: 4100 },
    layers: [
      {
        voice: 'pad',
        pattern: slow(
          2,
          mini('< [f2,c3,ab3,g4] [db2,ab2,f3,eb4] [eb2,bb2,g3,f4] [c2,g2,eb3,d4] >')
        ),
        gain: 0.15,
        cutoff: 1350,
        reverbSend: 0.55,
      },
      {
        voice: 'arp',
        pattern: every(
          4,
          fast(2),
          mini('< [f4 c5 ab4] [db4 ab4 f5] [eb4 bb4 g5] [c4 g4 eb5] >(5,8)')
        ),
        gain: 0.13,
        pan: (c, idx) => (((c + idx) % 2 === 0 ? -1 : 1) * 0.35),
        cutoff: (c) => 1300 + 1700 * (0.5 - 0.5 * Math.cos(c * 0.45)),
        decay: 0.28,
        delaySend: 0.42,
        reverbSend: 0.25,
      },
      {
        voice: 'pulse',
        pattern: mini('< c4 f4 g4 ab4 eb4 >(3,8)'),
        gain: 0.09,
        pan: 0.28,
        cutoff: (c) => 1100 + 1200 * (0.5 + 0.5 * Math.sin(c * 0.35)),
        decay: 0.22,
        delaySend: 0.35,
        muteEvery: (c) => c % 8 < 2,
      },
      {
        voice: 'bass',
        pattern: mini('< [f2 ~ f2 c2] [db2 ~ db2 ab1] [eb2 ~ eb2 bb1] [c2 ~ c2 g1] >'),
        gain: 0.21,
        cutoff: 920,
      },
      {
        voice: 'bd',
        pattern: mini('bd ~ [~ bd?0.5] ~ ~ bd ~ ~'),
        gain: 0.18,
      },
      {
        voice: 'sd',
        pattern: mini('~ ~ ~ ~ sd ~ ~ [~ sd?0.35]'),
        gain: 0.12,
        reverbSend: 0.2,
      },
      {
        voice: 'hh',
        pattern: mini('hh(9,16)'),
        gain: 0.065,
        pan: -0.22,
      },
      {
        voice: 'tick',
        pattern: mini('tick(5,12)'),
        gain: 0.065,
        pan: (c, idx) => ((c + idx) % 2 === 0 ? 0.48 : -0.48),
        delaySend: 0.28,
      },
    ],
  },

  /**
   * GOMOKU — Japanese In-Sen Koto, Shakuhachi & Bamboo Garden
   * Drumless tranquil meditation in A In-Sen (a, bb, d, e, g) with spacious temple reverb
   */
  zen: {
    id: 'zen',
    cps: 0.27,
    swing: 0.0,
    masterGain: 0.27,
    reverb: { preset: 'temple', wet: 0.58 },
    delay: { time: 0.55, feedback: 0.31, wet: 0.22, filterHz: 1850 },
    layers: [
      {
        voice: 'warmPad',
        pattern: slow(2, mini('< [a1,e2] [a1,e2] [d2,a2] [e2,b2] >')),
        gain: 0.17,
        cutoff: 680,
        reverbSend: 0.72,
      },
      {
        voice: 'koto',
        pattern: slow(
          2,
          mini(
            '< [a3 ~ e4 d4 ~ bb3 a3 ~] [~ d4 e4 g4 ~ e4 d4 ~] [a4 ~ g4 e4 ~ d4 bb3 ~] [e4 ~ d4 bb3 a3 ~ ~ ~] >'
          )
        ),
        gain: 0.18,
        pan: -0.18,
        cutoff: 2700,
        decay: 1.75,
        delaySend: 0.35,
        reverbSend: 0.62,
      },
      {
        voice: 'breath',
        pattern: slow(
          2,
          mini('< [e5 ~ ~ ~] [~ ~ d5@2] [~ bb4 a4@2] [~ ~ ~ ~] >')
        ),
        gain: 0.12,
        pan: 0.25,
        delaySend: 0.3,
        reverbSend: 0.75,
        muteEvery: (c) => c % 8 < 2,
      },
      {
        voice: 'wood',
        pattern: mini('~ ~ ~ wood?0.55 ~ ~ ~ ~'),
        gain: 0.1,
        pan: 0.42,
        reverbSend: 0.7,
        delaySend: 0.25,
      },
      {
        voice: 'gong',
        pattern: slow(8, mini('a1')),
        gain: 0.14,
        reverbSend: 0.85,
      },
    ],
  },

  /**
   * HEX — Crystalline Steve Reich × Strudel Glass Phasing
   * Interlocking 5-step vs 7-step geometric phasing in Eb Lydian over floating harmonic pads
   */
  prism: {
    id: 'prism',
    cps: 0.5,
    swing: 0.0,
    masterGain: 0.26,
    reverb: { preset: 'hall', wet: 0.46 },
    delay: { time: 0.3, feedback: 0.34, wet: 0.24, filterHz: 4900 },
    layers: [
      {
        voice: 'pad',
        pattern: slow(
          2,
          mini('< [eb2,bb2,g3,d4] [c2,g2,eb3,d4] [ab1,eb2,c3,g3] [bb1,f2,d3,f3] >')
        ),
        gain: 0.15,
        cutoff: 1200,
        reverbSend: 0.65,
      },
      {
        voice: 'glass',
        pattern: every(6, rev, mini('eb4 g4 bb4 d5 f5')),
        gain: 0.12,
        pan: -0.48,
        decay: 0.95,
        delaySend: 0.35,
        reverbSend: 0.5,
      },
      {
        voice: 'fmBell',
        pattern: mini('g4 bb4 d5 f5 g5 d5 c5'),
        gain: 0.1,
        pan: 0.48,
        decay: 0.85,
        delaySend: 0.35,
        reverbSend: 0.52,
        muteEvery: (c) => c % 12 === 0,
      },
      {
        voice: 'bass',
        pattern: slow(2, mini('< eb2 c2 ab1 bb1 >')),
        gain: 0.19,
        cutoff: 640,
      },
      {
        voice: 'tick',
        pattern: mini('tick(5,16)'),
        gain: 0.055,
        pan: 0.15,
        reverbSend: 0.2,
      },
    ],
  },

  /**
   * NINE MEN'S MORRIS — 3/4 Medieval Courtly Lute, Flute & Frame Drum
   * G Dorian broken-chord lute waltz in triple 6/8 meter (3-in-a-row resonance!)
   */
  velvet: {
    id: 'velvet',
    cps: 0.38,
    swing: 0.0,
    masterGain: 0.27,
    reverb: { preset: 'hall', wet: 0.4 },
    delay: { time: 0.33, feedback: 0.22, wet: 0.14, filterHz: 2200 },
    layers: [
      {
        voice: 'warmPad',
        pattern: slow(
          1,
          mini('< [g2,d3] [f2,c3] [eb2,bb2] [d2,a2] [g2,d3] [c2,g2] [d2,a2] [g2,d3] >')
        ),
        gain: 0.15,
        cutoff: 780,
        reverbSend: 0.6,
      },
      {
        voice: 'lute',
        pattern: mini(
          '< [g3 d4 g4 bb4 d4 a4] [f3 c4 f4 a4 c4 g4] [eb3 bb3 eb4 g4 bb3 f4] [d3 a3 d4 f#4 a3 e4] [g3 d4 g4 bb4 d4 c5] [c3 g3 c4 e4 g3 d4] [d3 a3 d4 f4 c4 a3] [g3 d4 g4 bb4 a4 g4] >'
        ),
        gain: 0.16,
        pan: -0.22,
        cutoff: 2600,
        decay: 0.9,
        reverbSend: 0.42,
        delaySend: 0.18,
      },
      {
        voice: 'flute',
        pattern: mini(
          '< [d5@2 c5 bb4@2 a4] [c5@2 bb4 a4@2 g4] [bb4@2 a4 g4@2 f#4] [g4@3 ~ ~ ~] >'
        ),
        gain: 0.12,
        pan: 0.24,
        reverbSend: 0.58,
        delaySend: 0.25,
        muteEvery: (c) => c % 8 < 2,
      },
      {
        voice: 'djembe',
        pattern: mini('djembe ~ ~ djembe ~ ~'),
        gain: 0.17,
        reverbSend: 0.3,
      },
      {
        voice: 'rim',
        pattern: mini('~ rim ~ ~ ~ rim?0.55'),
        gain: 0.085,
        pan: 0.3,
        reverbSend: 0.28,
      },
    ],
  },
};
