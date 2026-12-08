import { PatternFn, arrange, every, mini, rev, shift, slow, stack } from './miniNotation';
import { ReverbPreset, VoiceName } from './synthVoices';

function restFirst(cycles: number, period: number, pat: PatternFn): PatternFn {
  return (cycle: number) => {
    const local = ((Math.floor(cycle) % period) + period) % period;
    return local < cycles ? [] : pat(cycle);
  };
}

function withFill(main: PatternFn, fill: PatternFn): PatternFn {
  return arrange([
    [7, main],
    [1, fill],
  ]);
}

// ============================================================================
// 1. LOBBY — Warm Lo-Fi Rhodes Café (F Maj9, 56 cycles ~2:45)
// ============================================================================
const LOBBY_RH_MAIN = mini(
  '< [[f3,a3,c4,e4,g4]@3 [e4,g4]] [e3,g3,b3,d4] [d3,f3,a3,c4,e4] [g2,f3,a3,b3,e4] [[c3,e3,g3,b3,d4]@3 [d4,g4]] [a2,g3,c#4,e4] [d3,f3,a3,c4] [[g2,f3,a3,c4]@3 [g2,f3,ab3,b3]] >'
);
const LOBBY_RH_PICKUPS = mini(
  '< [[f3,a3,c4,e4,g4]@3 [e4,a4]] [[e3,g3,b3,d4]@3 [d4,g4]] [[d3,f3,a3,c4,e4]@3 [c4,f4]] [[g2,f3,a3,b3,e4]@3 [d4,f4]] [[c3,e3,g3,b3,d4]@3 [e4,g4]] [[a2,g3,c#4,e4]@3 [c#4,e4]] [[d3,f3,a3,c4]@3 [d4,f4]] [[g2,f3,a3,c4]@3 [g2,f3,ab3,b3]] >'
);
const LOBBY_RH_BRIDGE = mini(
  '< [[f3,a3,c4,e4]@3 [a3,c4,g4]] [[e3,g3,b3,d4]@3 [g3,b3,e4]] [[d3,f3,a3,c4]@3 [f3,a3,e4]] [[g2,f3,a3,b3]@3 [f3,b3,d4]] [[c3,e3,g3,b3]@3 [e3,g3,d4]] [[a2,g3,c#4]@3 [g3,c#4,e4]] [[d3,f3,a3,c4]@3 [f3,a3,d4]] [[g2,f3,b3,d4]@3 [g2,f3,ab3,b3]] >'
);
const LOBBY_BASS_MAIN = mini(
  '< [f2 ~ c2 f2] [e2 ~ b1 e2] [d2 ~ a1 d2] [g1 ~ d2 ~] [c2 ~ g1 c2] [a1 ~ e2 a1] [d2 ~ f2 d2] [g1 ~ d2 g2] >'
);
const LOBBY_BASS_ARP = mini(
  '< [f2 ~ a2 c3] [e2 ~ g2 b2] [d2 ~ f2 a2] [g1 ~ b1 d2] [c2 ~ e2 g2] [a1 ~ c#2 e2] [d2 ~ f2 a2] [g1 ~ d2 [b1 g1]] >'
);
const LOBBY_BASS_WALK = mini(
  '< [f2 ~ c2 [e2 f2]] [e2 ~ b1 [d2 e2]] [d2 ~ a1 [c2 d2]] [g1 ~ d2 [f2 e2]] [c2 ~ g1 [b1 c2]] [a1 ~ e2 [c#2 a1]] [d2 ~ f2 [e2 d2]] [g1 ~ d2 [f2 g2]] >'
);
const LOBBY_MAR_MAIN = every(4, rev, mini('~ ~ [e5 g5] ~ [d5 c5] ~ a4?0.7 ~'));
const LOBBY_MAR_ALT = every(4, rev, mini('~ ~ [e5 g5] ~ [d5 e5] ~ c5?0.7 ~'));
const LOBBY_MAR_CHORDAL = mini(
  '< [~ ~ [e5 g5] ~ [d5 c5] ~ a4?0.7 ~] [~ ~ [d5 e5] ~ [b4 g4] ~ e4?0.7 ~] [~ ~ [c5 e5] ~ [d5 a4] ~ f4?0.7 ~] [~ ~ [b4 d5] ~ [a4 g4] ~ e4?0.7 ~] [~ ~ [e5 g5] ~ [d5 b4] ~ g4?0.7 ~] [~ ~ [e5 g5] ~ [c#5 a4] ~ e4?0.7 ~] [~ ~ [f5 e5] ~ [d5 c5] ~ a4?0.7 ~] [~ ~ [d5 f5] ~ [b4 g4] ~ ~ ~] >'
);
const LOBBY_BD_MAIN = mini('bd ~ ~ [~ bd?0.5] ~ ~ bd?0.4 ~');
const LOBBY_BD_FILL = mini('bd ~ ~ [~ bd?0.5] ~ bd?0.4 [bd?0.6 bd?0.4] ~');
const LOBBY_BD_LIGHT = mini('bd ~ ~ ~ ~ ~ bd?0.4 ~');
const LOBBY_BRUSH_MAIN = mini('~ ~ brush ~ ~ ~ brush [~ brush?0.3]');
const LOBBY_BRUSH_VAR = mini('~ ~ brush ~ ~ brush?0.35 brush [~ brush?0.4]');
const LOBBY_SHAKER_MAIN = mini('shaker(5,8)');
const LOBBY_SHAKER_LIGHT = mini('shaker(3,8)');
const LOBBY_SHAKER_VAR = mini('shaker(5,8,2)');

// ============================================================================
// 2. COASTAL — Calm Sunlit Coastal Marimba & Kalimba (D Maj9, 56 cycles ~3:01)
// ============================================================================
const COASTAL_MAR_MAIN = mini(
  '< [[d4,f#4,a4] ~ ~ [e4,g#4,b4] ~ [d4,f#4,a4] ~ ~] [[b3,d4,f#4] ~ ~ [d4,f#4,a4] ~ [b3,d4,f#4] ~ ~] [[g3,b3,d4,f#4] ~ ~ [a3,c#4,e4] ~ [g3,b3,d4] ~ ~] [[a3,c#4,e4] ~ ~ [b3,d4,f#4] ~ [a3,c#4,e4] ~ ~] >'
);
const COASTAL_MAR_PICKUPS = mini(
  '< [[d4,f#4,a4] ~ a4 [e4,g#4,b4] ~ [d4,f#4,a4] ~ f#4] [[b3,d4,f#4] ~ f#4 [d4,f#4,a4] ~ [b3,d4,f#4] ~ d4] [[g3,b3,d4,f#4] ~ d4 [a3,c#4,e4] ~ [g3,b3,d4] ~ b3] [[a3,c#4,e4] ~ e4 [b3,d4,f#4] ~ [a3,c#4,e4] ~ c#4] >'
);
const COASTAL_MAR_BRIDGE = mini(
  '< [[d4,f#4,a4,c#5] ~ ~ [e4,a4,b4] ~ [f#4,a4,d5] ~ ~] [[b3,d4,f#4,a4] ~ ~ [c#4,e4,a4] ~ [b3,d4,f#4] ~ ~] [[g3,b3,d4,f#4] ~ ~ [b3,d4,g4] ~ [a3,d4,f#4] ~ ~] [[a3,c#4,e4,g4] ~ ~ [b3,d4,f#4] ~ [a3,c#4,e4] ~ ~] >'
);
const COASTAL_KAL_MAIN = every(4, rev, mini('< a4 f#5 d5 e5 a4 d5 f#5 e5 >(5,16)'));
const COASTAL_KAL_ALT = every(4, rev, mini('< f#5 e5 d5 a4 b4 d5 f#5 a5 >(5,16)'));
const COASTAL_KAL_CHORDAL = mini(
  '< [~ f#5 ~ d5 ~ a4 ~ e5?0.7] [~ d5 ~ b4 ~ f#4 ~ a4?0.7] [~ d5 ~ b4 ~ g4 ~ f#5?0.7] [~ e5 ~ c#5 ~ a4 ~ b4?0.7] >'
);
const COASTAL_BASS_MAIN = mini('< [d2 ~ a1 ~] [b1 ~ f#1 ~] [g1 ~ d2 ~] [a1 ~ e2 ~] >');
const COASTAL_BASS_ARP = mini('< [d2 ~ f#2 a2] [b1 ~ d2 f#2] [g1 ~ b1 d2] [a1 ~ c#2 e2] >');
const COASTAL_BASS_WALK = mini(
  '< [d2 ~ a1 [c#2 d2]] [b1 ~ f#1 [a1 b1]] [g1 ~ d2 [f#1 g1]] [a1 ~ e2 [b1 a1]] >'
);
const COASTAL_BD_MAIN = mini('bd ~ ~ ~ ~ ~ bd?0.35 ~');
const COASTAL_BD_FILL = mini('bd ~ ~ ~ ~ bd?0.4 [bd?0.5 ~] ~');
const COASTAL_BD_LIGHT = mini('bd ~ ~ ~ ~ ~ ~ ~');
const COASTAL_BRUSH_MAIN = mini('~ ~ brush ~ ~ ~ brush?0.6 ~');
const COASTAL_BRUSH_VAR = mini('~ ~ brush ~ ~ brush?0.35 brush?0.6 ~');
const COASTAL_SHAKER_MAIN = mini('shaker(5,8)');
const COASTAL_SHAKER_VAR = mini('shaker(5,8,2)');
const COASTAL_SHAKER_LIGHT = mini('shaker(3,8)');

// ============================================================================
// 3. EMERALD — Nocturnal Jazz-Noir Trip-Hop (E Dorian, 56 cycles ~2:36)
// ============================================================================
const EMERALD_BASS_MAIN = mini(
  '< [e2 ~ g2 [a2 b2] ~ d2 b1 ~] [c2 ~ g1 c2 ~ d2 e2 ~] [a1 ~ e2 g2 ~ f#2 d2 ~] [b1 ~ f#2 a2 ~ g2 f#2 d2] >'
);
const EMERALD_BASS_ARP = mini(
  '< [e2 ~ g2 b2 ~ g2 d2 ~] [c2 ~ e2 g2 ~ b2 g2 ~] [a1 ~ c2 e2 ~ g2 e2 ~] [b1 ~ d2 f#2 ~ a2 f#2 d2] >'
);
const EMERALD_BASS_WALK = mini(
  '< [e2 ~ g2 b2 ~ d2 c#2 b1] [c2 ~ e2 g2 ~ f#2 e2 d2] [a1 ~ c2 e2 ~ g2 f#2 e2] [b1 ~ d2 f#2 ~ a2 g2 f#2] >'
);
const EMERALD_RH_MAIN = mini(
  '< [~ [e3,g3,b3,d4,f#4] ~ ~] [~ [c3,e3,g3,b3,d4] ~ ~] [~ [a2,c3,e3,g3,b3] ~ ~] [~ [b2,d3,f#3,a3] ~ [d3,f#3,a3,c4]?0.6] >'
);
const EMERALD_RH_PICKUPS = mini(
  '< [~ [e3,g3,b3,d4,f#4] ~ [b3,d4,f#4]] [~ [c3,e3,g3,b3,d4] ~ [g3,b3,d4]] [~ [a2,c3,e3,g3,b3] ~ [e3,g3,b3]] [~ [b2,d3,f#3,a3] ~ [d3,f#3,a3,c4]] >'
);
const EMERALD_RH_BRIDGE = mini(
  '< [~ [e3,g3,b3,d4] ~ [g3,b3,e4]] [~ [c3,e3,g3,b3] ~ [e3,g3,d4]] [~ [a2,c3,e3,g3] ~ [c3,e3,b3]] [~ [b2,d3,f#3,a3] ~ [f#3,a3,d4]] >'
);
const EMERALD_BELL_MAIN = every(3, shift(0.25), mini('~ b5 ~ [a5 g5?0.6] ~ f#5?0.7 ~ d5'));
const EMERALD_BELL_ALT = every(3, shift(0.25), mini('~ e5 ~ [g5 f#5?0.6] ~ d5?0.7 ~ b4'));
const EMERALD_BELL_CHORDAL = mini(
  '< [~ b5 ~ f#5 ~ d5?0.7 ~ ~] [~ g5 ~ d5 ~ b4?0.7 ~ ~] [~ e5 ~ b4 ~ g4?0.7 ~ ~] [~ f#5 ~ d5 ~ a4?0.7 ~ ~] >'
);
const EMERALD_BD_MAIN = mini('bd ~ ~ bd?0.5 ~ ~ [bd ~] ~');
const EMERALD_BD_FILL = mini('bd ~ ~ bd?0.5 ~ bd?0.4 [bd bd?0.5] ~');
const EMERALD_BD_LIGHT = mini('bd ~ ~ ~ ~ ~ bd?0.4 ~');
const EMERALD_RIM_MAIN = mini('~ ~ ~ ~ rim ~ ~ [rim?0.4 ~]');
const EMERALD_RIM_VAR = mini('~ ~ rim?0.3 ~ rim ~ ~ [rim?0.5 ~]');
const EMERALD_HH_MAIN = stack(mini('hh*8'), mini('~ ~ ~ ~ ~ ~ oh?0.35 ~'));
const EMERALD_HH_LIGHT = mini('hh(5,8)');
const EMERALD_HH_VAR = stack(mini('hh(7,8)'), mini('~ ~ ~ ~ ~ ~ oh?0.45 ~'));

// ============================================================================
// 4. OASIS — Minimalist Glass Pebbles & Smooth Wood (F Lydian, 48 cycles ~2:40)
// ============================================================================
const OASIS_GLASS_MAIN = every(
  4,
  rev,
  mini('< [c5 ~ e5 g5?0.7] [b4 ~ d5 g5?0.7] [a4 ~ c5 e5?0.7] [g4 ~ b4 d5?0.7] >')
);
const OASIS_GLASS_ALT = every(
  4,
  rev,
  mini('< [e5 ~ g5 c5?0.7] [d5 ~ g5 b4?0.7] [c5 ~ e5 a4?0.7] [b4 ~ d5 g4?0.7] >')
);
const OASIS_GLASS_BRIDGE = mini(
  '< [c5 ~ a4 e5 g5?0.6 ~] [b4 ~ g4 d5 g5?0.6 ~] [a4 ~ f4 c5 e5?0.6 ~] [g4 ~ e4 b4 d5?0.6 ~] >'
);
const OASIS_KAL_MAIN = mini('< a4 g4 e4 f4 c5 >(5,12)');
const OASIS_KAL_ALT = mini('< c5 a4 g4 e4 d5 >(5,12)');
const OASIS_KAL_CHORDAL = mini(
  '< [a4 ~ c5 ~ e5?0.7 ~] [g4 ~ b4 ~ d5?0.7 ~] [f4 ~ a4 ~ c5?0.7 ~] [e4 ~ g4 ~ b4?0.7 ~] >'
);
const OASIS_MAR_MAIN = slow(
  2,
  mini('< [f3 c4 a4 ~] [e3 b3 g4 ~] [d3 a3 f4 ~] [c3 g3 e4 ~] >')
);
const OASIS_MAR_PICKUPS = slow(
  2,
  mini('< [f3 c4 a4 g4] [e3 b3 g4 e4] [d3 a3 f4 d4] [c3 g3 e4 d4] >')
);
const OASIS_MAR_BRIDGE = mini('< [f3 ~ c4 a4] [e3 ~ b3 g4] [d3 ~ a3 f4] [c3 ~ g3 e4] >');
const OASIS_BASS_MAIN = slow(2, mini('< [f2 ~ c2 ~] [e2 ~ b1 ~] [d2 ~ a1 ~] [c2 ~ g1 ~] >'));
const OASIS_BASS_ARP = slow(2, mini('< [f2 ~ a2 ~] [e2 ~ g2 ~] [d2 ~ f2 ~] [c2 ~ e2 ~] >'));
const OASIS_BASS_WALK = mini('< [f2 ~ c2 ~] [e2 ~ b1 ~] [d2 ~ a1 ~] [c2 ~ g1 ~] >');
const OASIS_WOOD_MAIN = mini('~ ~ ~ wood?0.45 ~ ~ wood?0.3 ~');
const OASIS_WOOD_VAR = mini('~ ~ wood?0.4 ~ ~ wood?0.35 ~ wood?0.25');
const OASIS_SHAKER_MAIN = mini('shaker(3,8)');
const OASIS_SHAKER_VAR = mini('shaker(5,8)');
const OASIS_SHAKER_LIGHT = mini('shaker(2,8)');

// ============================================================================
// 5. INDIGO — Dreamy Lo-Fi Chillwave & Mallets (Ab Maj9, 56 cycles ~2:55)
// ============================================================================
const INDIGO_MAR_MAIN = mini(
  '< [[ab3,c4,eb4,g4]@3 ~] [[f3,ab3,c4,eb4]@3 [g4,bb4]?0.5] [[db3,f3,ab3,c4]@3 ~] [[eb3,g3,bb3,d4]@3 [c4,eb4]?0.5] >'
);
const INDIGO_MAR_PICKUPS = mini(
  '< [[ab3,c4,eb4,g4]@3 [eb4,g4]] [[f3,ab3,c4,eb4]@3 [g4,bb4]] [[db3,f3,ab3,c4]@3 [f4,ab4]] [[eb3,g3,bb3,d4]@3 [c4,eb4]] >'
);
const INDIGO_MAR_BRIDGE = mini(
  '< [[ab3,c4,eb4]@3 [c4,eb4,bb4]] [[f3,ab3,c4]@3 [ab3,c4,g4]] [[db3,f3,ab3]@3 [f3,ab3,eb4]] [[eb3,g3,bb3]@3 [g3,bb3,f4]] >'
);
const INDIGO_ARP_MAIN = every(
  4,
  rev,
  mini('< [eb5 ~ c5 ab4] [c5 ~ ab4 f4] [ab4 ~ f4 db4] [bb4 ~ g4 eb4] >')
);
const INDIGO_ARP_ALT = every(
  4,
  rev,
  mini('< [g5 ~ eb5 c5] [eb5 ~ c5 ab4] [c5 ~ ab4 f4] [d5 ~ bb4 g4] >')
);
const INDIGO_ARP_CHORDAL = mini(
  '< [ab4 ~ c5 eb5 g5?0.6 ~] [f4 ~ ab4 c5 eb5?0.6 ~] [db4 ~ f4 ab4 c5?0.6 ~] [eb4 ~ g4 bb4 d5?0.6 ~] >'
);
const INDIGO_BELL_MAIN = slow(
  2,
  mini('< [~ ~ g5?0.5 ~] [~ ~ eb5?0.5 ~] [~ ~ c5?0.5 ~] [~ ~ d5?0.5 ~] >')
);
const INDIGO_BELL_BRIDGE = slow(
  2,
  mini('< [~ bb5?0.5 ~ g5?0.5] [~ g5?0.5 ~ eb5?0.5] [~ eb5?0.5 ~ c5?0.5] [~ f5?0.5 ~ d5?0.5] >')
);
const INDIGO_BASS_MAIN = mini('< [ab1 ~ eb2 ~] [f1 ~ c2 ~] [db2 ~ ab1 ~] [eb2 ~ bb1 ~] >');
const INDIGO_BASS_ARP = mini('< [ab1 ~ c2 eb2] [f1 ~ ab1 c2] [db2 ~ f2 ab2] [eb2 ~ g2 bb2] >');
const INDIGO_BASS_WALK = mini(
  '< [ab1 ~ eb2 [g1 ab1]] [f1 ~ c2 [eb1 f1]] [db2 ~ ab1 [c2 db2]] [eb2 ~ bb1 [db2 eb2]] >'
);
const INDIGO_BD_MAIN = mini('bd ~ ~ ~ bd?0.35 ~ ~ ~');
const INDIGO_BD_FILL = mini('bd ~ ~ ~ bd?0.4 ~ [bd?0.5 ~] ~');
const INDIGO_BD_LIGHT = mini('bd ~ ~ ~ ~ ~ ~ ~');
const INDIGO_BRUSH_MAIN = mini('~ ~ brush ~ ~ ~ brush ~');
const INDIGO_BRUSH_VAR = mini('~ ~ brush ~ ~ brush?0.35 brush [~ brush?0.3]');

// ============================================================================
// 6. ZEN — Sunlit Tea-Garden Major Pentatonic (D Maj Pent, 48 cycles ~3:05)
// ============================================================================
const ZEN_KOTO_MAIN = slow(
  2,
  mini(
    '< [d4 ~ f#4 a4 ~ f#4 e4 ~] [~ d4 e4 f#4 ~ a4 b4 ~] [d5 ~ b4 a4 ~ f#4 e4 ~] [f#4 ~ e4 d4 ~ ~ ~ ~] >'
  )
);
const ZEN_KOTO_ALT = slow(
  2,
  mini(
    '< [d4 ~ e4 f#4 ~ a4 f#4 ~] [~ f#4 a4 b4 ~ a4 f#4 ~] [b4 ~ a4 f#4 ~ e4 d4 ~] [e4 ~ f#4 d4 ~ ~ ~ ~] >'
  )
);
const ZEN_KOTO_BRIDGE = slow(
  2,
  mini(
    '< [f#4 ~ a4 b4 ~ d5 a4 ~] [~ e4 f#4 a4 ~ f#4 e4 ~] [a4 ~ f#4 e4 ~ d4 b3 ~] [d4 ~ e4 f#4 ~ ~ ~ ~] >'
  )
);
const ZEN_MAR_MAIN = slow(2, mini('< [d3 ~ a3 f#4] [g2 ~ d3 b3] [b2 ~ f#3 d4] [a2 ~ e3 d4] >'));
const ZEN_MAR_VAR = slow(2, mini('< [d3 f#3 a3 ~] [g2 b2 d3 ~] [b2 d3 f#3 ~] [a2 d3 e3 ~] >'));
const ZEN_MAR_BRIDGE = slow(
  2,
  mini('< [b2 ~ f#3 d4] [g2 ~ d3 b3] [e2 ~ b2 g3] [a2 ~ e3 d4] >')
);
const ZEN_KAL_MAIN = slow(
  2,
  mini('< [~ ~ a4 ~ ~ f#4 ~ ~] [~ ~ ~ b4 ~ a4 ~ ~] [~ ~ f#4 ~ e4 d4 ~ ~] [~ ~ a4?0.6 ~ ~ ~ ~ ~] >')
);
const ZEN_KAL_ALT = slow(
  2,
  mini('< [~ ~ f#5 ~ ~ d5 ~ ~] [~ ~ ~ b4 ~ d5 ~ ~] [~ ~ a4 ~ f#4 e4 ~ ~] [~ ~ d5?0.6 ~ ~ ~ ~ ~] >')
);
const ZEN_KAL_BRIDGE = slow(
  2,
  mini('< [~ d5 ~ b4 ~ a4 ~ ~] [~ b4 ~ g4 ~ d4 ~ ~] [~ f#4 ~ e4 ~ d4 ~ ~] [~ e4 ~ a4?0.6 ~ ~ ~ ~] >')
);
const ZEN_BASS_MAIN = slow(2, mini('< [d2 ~ ~ ~] [g1 ~ ~ ~] [b1 ~ ~ ~] [a1 ~ ~ ~] >'));
const ZEN_BASS_WALK = slow(2, mini('< [d2 ~ a1 ~] [g1 ~ d2 ~] [b1 ~ f#1 ~] [a1 ~ e2 ~] >'));
const ZEN_WOOD_MAIN = mini('~ ~ ~ wood?0.4 ~ ~ ~ ~');
const ZEN_WOOD_VAR = mini('~ ~ wood?0.35 ~ ~ ~ wood?0.3 ~');

// ============================================================================
// 7. PRISM — Nordic Crystal Ripples (Eb Maj9, 48 cycles ~2:51)
// ============================================================================
const PRISM_GLASS_CHORDS = slow(
  2,
  mini('< [[eb4,g4,bb4] ~ ~ ~] [[c4,eb4,g4] ~ ~ ~] [[ab3,c4,eb4] ~ ~ ~] [[bb3,d4,f4] ~ ~ ~] >')
);
const PRISM_GLASS_MAIN = slow(
  2,
  mini('< [eb4 ~ g4 bb4 ~ d5 ~ ~] [eb4 ~ g4 c5 ~ f5 ~ ~] >')
);
const PRISM_GLASS_ALT = slow(
  2,
  mini('< [g4 ~ bb4 d5 ~ f5 ~ ~] [g4 ~ c5 eb5 ~ g5 ~ ~] >')
);
const PRISM_GLASS_BRIDGE = slow(
  2,
  mini('< [eb4 ~ bb4 d5 ~ g5?0.6 ~ ~] [c4 ~ g4 d5 ~ eb5?0.6 ~ ~] [ab4 ~ c5 eb5 ~ g5?0.6 ~ ~] [bb4 ~ d5 f5 ~ g5?0.6 ~ ~] >')
);
const PRISM_KAL_MAIN = slow(
  2,
  mini('< [~ ~ bb4 ~ d5 ~ g4 ~] [~ ~ c5 ~ g5 ~ eb4 ~] >')
);
const PRISM_KAL_PICKUPS = slow(
  2,
  mini('< [eb4 ~ bb4 ~ d5 ~ g4 ~] [c4 ~ c5 ~ g5 ~ eb4 ~] [ab4 ~ eb5 ~ c5 ~ g4 ~] [bb4 ~ d5 ~ bb4 ~ f4 ~] >')
);
const PRISM_KAL_BRIDGE = slow(
  2,
  mini('< [~ bb4 ~ d5 ~ f5 ~ g4] [~ g4 ~ c5 ~ d5 ~ eb4] [~ eb4 ~ ab4 ~ c5 ~ g4] [~ f4 ~ bb4 ~ d5 ~ g4] >')
);
const PRISM_BELL_MAIN = slow(
  2,
  mini('< [~ ~ ~ ~ d5?0.6 ~ ~ ~] [~ ~ ~ ~ c5?0.6 ~ ~ ~] >')
);
const PRISM_BELL_ALT = slow(
  2,
  mini('< [~ ~ bb4?0.6 ~ ~ ~ g5?0.5 ~] [~ ~ c5?0.6 ~ ~ ~ f5?0.5 ~] >')
);
const PRISM_BASS_MAIN = slow(2, mini('< eb2 c2 ab1 bb1 >'));
const PRISM_BASS_WALK = slow(
  2,
  mini('< [eb2 ~ bb1 ~] [c2 ~ g1 ~] [ab1 ~ eb2 ~] [bb1 ~ f1 ~] >')
);

// ============================================================================
// 8. VELVET — Cozy Hearth 3/4 Pastoral Waltz (G Major, 48 cycles ~2:46)
// ============================================================================
const VELVET_LUTE_MAIN = mini(
  '< [g3 d4 b4 a4 g4 d4] [e3 b3 g4 f#4 e4 b3] [c3 g3 e4 d4 c4 g3] [d3 a3 f#4 e4 d4 a3] [g3 d4 b4 c5 b4 g4] [b2 f#3 d4 e4 d4 b3] [a2 e3 c4 d4 c4 a3] [d3 a3 g4 f#4 d4 a3] >'
);
const VELVET_LUTE_ALT = mini(
  '< [g3 d4 b4 d5 b4 d4] [e3 b3 g4 b4 g4 b3] [c3 g3 e4 g4 e4 g3] [d3 a3 f#4 a4 f#4 a3] [g3 d4 b4 a4 g4 d4] [b2 f#3 d4 f#4 d4 b3] [a2 e3 c4 e4 c4 a3] [d3 a3 f#4 e4 d4 a3] >'
);
const VELVET_LUTE_BRIDGE = mini(
  '< [g3 b3 d4 b4 g4 d4] [e3 g3 b3 g4 e4 b3] [c3 e3 g3 e4 c4 g3] [d3 f#3 a3 f#4 d4 a3] [g3 d4 b4 d5 b4 g4] [b2 d3 f#3 d4 b3 f#3] [a2 c3 e3 c4 a3 e3] [d3 f#3 a3 g4 f#4 d4] >'
);
const VELVET_MAR_MAIN = mini(
  '< [[g3,b3,d4] ~ ~] [[e3,g3,b3] ~ ~] [[c3,e3,g3] ~ ~] [[d3,f#3,a3] ~ ~] [[g3,b3,d4] ~ ~] [[b2,d3,f#3] ~ ~] [[a2,c3,e3] ~ ~] [[d3,f#3,a3,c4] ~ ~] >'
);
const VELVET_MAR_PICKUPS = mini(
  '< [[g3,b3,d4] ~ [b3,d4]] [[e3,g3,b3] ~ [g3,b3]] [[c3,e3,g3] ~ [e3,g3]] [[d3,f#3,a3] ~ [f#3,a3]] [[g3,b3,d4] ~ [b3,d4]] [[b2,d3,f#3] ~ [d3,f#3]] [[a2,c3,e3] ~ [c3,e3]] [[d3,f#3,a3,c4] ~ [a3,c4]] >'
);
const VELVET_KAL_MAIN = mini(
  '< [d5@2 b4 a4@2 g4] [b4@2 a4 g4@2 e4] [g4@2 f#4 e4@2 d4] [g4@3 ~ ~ ~] >'
);
const VELVET_KAL_ALT = mini(
  '< [b4@2 d5 e5@2 d5] [g4@2 b4 a4@2 g4] [e4@2 g4 f#4@2 e4] [d4@3 ~ ~ ~] >'
);
const VELVET_KAL_BRIDGE = mini(
  '< [d5 ~ b4 g4 ~ d4] [b4 ~ g4 e4 ~ b3] [e5 ~ c5 g4 ~ e4] [f#5 ~ d5 a4 ~ ~] [g5 ~ d5 b4 ~ g4] [f#5 ~ d5 b4 ~ f#4] [e5 ~ c5 a4 ~ e4] [d5@3 ~ ~ ~] >'
);
const VELVET_BASS_MAIN = mini(
  '< [g1 ~ ~] [e1 ~ ~] [c2 ~ ~] [d2 ~ ~] [g1 ~ ~] [b1 ~ ~] [a1 ~ ~] [d2 ~ ~] >'
);
const VELVET_BASS_WALK = mini(
  '< [g1 ~ d2] [e1 ~ b1] [c2 ~ g1] [d2 ~ a1] [g1 ~ d2] [b1 ~ f#1] [a1 ~ e2] [d2 ~ a1] >'
);
const VELVET_BRUSH_MAIN = mini('~ brush?0.6 brush?0.4 ~ brush?0.6 ~');
const VELVET_BRUSH_VAR = mini('~ brush?0.6 brush?0.5 ~ brush?0.6 brush?0.35');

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
   * MENU / LOBBY — Warm Lo-Fi Rhodes Café (56 cycles, ~2:45)
   */
  lobby: {
    id: 'lobby',
    cps: 0.34,
    swing: 0.14,
    masterGain: 0.44,
    reverb: { preset: 'room', wet: 0.34 },
    delay: { time: 0.37, feedback: 0.26, wet: 0.16, filterHz: 1800 },
    layers: [
      {
        voice: 'rhodes',
        pattern: arrange([
          [24, LOBBY_RH_MAIN],
          [8, LOBBY_RH_PICKUPS],
          [8, LOBBY_RH_BRIDGE],
          [8, null],
          [8, restFirst(4, 8, LOBBY_RH_MAIN)],
        ]),
        gain: 0.2,
        pan: -0.15,
        cutoff: 2200,
        decay: 2.3,
        reverbSend: 0.45,
        delaySend: 0.2,
      },
      {
        voice: 'upright',
        pattern: arrange([
          [16, LOBBY_BASS_MAIN],
          [8, LOBBY_BASS_ARP],
          [8, LOBBY_BASS_MAIN],
          [8, LOBBY_BASS_WALK],
          [16, LOBBY_BASS_ARP],
        ]),
        gain: 0.24,
        pan: 0.05,
        cutoff: 650,
      },
      {
        voice: 'marimba',
        pattern: arrange([
          [16, restFirst(2, 8, LOBBY_MAR_MAIN)],
          [8, restFirst(2, 8, LOBBY_MAR_ALT)],
          [8, null],
          [16, LOBBY_MAR_CHORDAL],
          [8, null],
        ]),
        gain: 0.11,
        pan: 0.35,
        delaySend: 0.42,
        reverbSend: 0.35,
      },
      {
        voice: 'bd',
        pattern: arrange([
          [16, LOBBY_BD_MAIN],
          [8, withFill(LOBBY_BD_MAIN, LOBBY_BD_FILL)],
          [24, LOBBY_BD_MAIN],
          [8, LOBBY_BD_LIGHT],
        ]),
        gain: 0.19,
      },
      {
        voice: 'brush',
        pattern: arrange([
          [16, LOBBY_BRUSH_MAIN],
          [8, LOBBY_BRUSH_VAR],
          [8, LOBBY_BRUSH_MAIN],
          [8, LOBBY_BRUSH_VAR],
          [16, LOBBY_BRUSH_MAIN],
        ]),
        gain: 0.12,
        pan: -0.18,
        reverbSend: 0.22,
      },
      {
        voice: 'shaker',
        pattern: arrange([
          [16, LOBBY_SHAKER_MAIN],
          [8, LOBBY_SHAKER_VAR],
          [8, LOBBY_SHAKER_LIGHT],
          [8, LOBBY_SHAKER_VAR],
          [16, LOBBY_SHAKER_MAIN],
        ]),
        gain: 0.07,
        pan: 0.25,
      },
    ],
  },

  /**
   * FOUR IN A ROW — Calm Sunlit Coastal Marimba & Kalimba (56 cycles, ~3:01)
   */
  coastal: {
    id: 'coastal',
    cps: 0.31,
    swing: 0.08,
    masterGain: 0.42,
    reverb: { preset: 'room', wet: 0.34 },
    delay: { time: 0.4, feedback: 0.25, wet: 0.18, filterHz: 2400 },
    layers: [
      {
        voice: 'marimba',
        pattern: arrange([
          [24, COASTAL_MAR_MAIN],
          [8, COASTAL_MAR_PICKUPS],
          [8, COASTAL_MAR_BRIDGE],
          [8, null],
          [8, restFirst(4, 8, COASTAL_MAR_MAIN)],
        ]),
        gain: 0.16,
        pan: -0.2,
        reverbSend: 0.35,
        delaySend: 0.2,
      },
      {
        voice: 'kalimba',
        pattern: arrange([
          [16, restFirst(2, 8, COASTAL_KAL_MAIN)],
          [8, restFirst(2, 8, COASTAL_KAL_ALT)],
          [8, null],
          [16, COASTAL_KAL_CHORDAL],
          [8, null],
        ]),
        gain: 0.12,
        pan: (c, idx) => Math.sin((c * 5 + idx) * 0.65) * 0.4,
        delaySend: 0.36,
        reverbSend: 0.38,
      },
      {
        voice: 'upright',
        pattern: arrange([
          [16, COASTAL_BASS_MAIN],
          [8, COASTAL_BASS_ARP],
          [8, COASTAL_BASS_MAIN],
          [8, COASTAL_BASS_WALK],
          [16, COASTAL_BASS_ARP],
        ]),
        gain: 0.21,
        cutoff: 640,
      },
      {
        voice: 'bd',
        pattern: arrange([
          [16, COASTAL_BD_MAIN],
          [8, withFill(COASTAL_BD_MAIN, COASTAL_BD_FILL)],
          [24, COASTAL_BD_MAIN],
          [8, COASTAL_BD_LIGHT],
        ]),
        gain: 0.14,
      },
      {
        voice: 'brush',
        pattern: arrange([
          [16, COASTAL_BRUSH_MAIN],
          [8, COASTAL_BRUSH_VAR],
          [8, COASTAL_BRUSH_MAIN],
          [8, COASTAL_BRUSH_VAR],
          [16, COASTAL_BRUSH_MAIN],
        ]),
        gain: 0.09,
        pan: 0.2,
        reverbSend: 0.25,
      },
      {
        voice: 'shaker',
        pattern: arrange([
          [16, COASTAL_SHAKER_MAIN],
          [8, COASTAL_SHAKER_VAR],
          [8, COASTAL_SHAKER_LIGHT],
          [8, COASTAL_SHAKER_VAR],
          [16, COASTAL_SHAKER_MAIN],
        ]),
        gain: 0.05,
        pan: -0.22,
      },
    ],
  },

  /**
   * RENEGADE — Nocturnal Jazz-Noir Trip-Hop (56 cycles, ~2:36)
   */
  emerald: {
    id: 'emerald',
    cps: 0.36,
    swing: 0.18,
    masterGain: 0.44,
    reverb: { preset: 'hall', wet: 0.4 },
    delay: { time: 0.46, feedback: 0.36, wet: 0.26, filterHz: 1550 },
    layers: [
      {
        voice: 'upright',
        pattern: arrange([
          [16, EMERALD_BASS_MAIN],
          [8, EMERALD_BASS_ARP],
          [8, EMERALD_BASS_MAIN],
          [8, EMERALD_BASS_WALK],
          [16, EMERALD_BASS_ARP],
        ]),
        gain: 0.24,
        cutoff: 620,
      },
      {
        voice: 'rhodes',
        pattern: arrange([
          [24, EMERALD_RH_MAIN],
          [8, EMERALD_RH_PICKUPS],
          [8, EMERALD_RH_BRIDGE],
          [8, null],
          [8, restFirst(4, 8, EMERALD_RH_MAIN)],
        ]),
        gain: 0.18,
        pan: -0.2,
        cutoff: 1750,
        decay: 1.8,
        delaySend: 0.46,
        reverbSend: 0.45,
      },
      {
        voice: 'fmBell',
        pattern: arrange([
          [16, restFirst(4, 8, EMERALD_BELL_MAIN)],
          [8, restFirst(2, 8, EMERALD_BELL_ALT)],
          [8, null],
          [16, EMERALD_BELL_CHORDAL],
          [8, null],
        ]),
        gain: 0.09,
        pan: 0.38,
        decay: 1.9,
        delaySend: 0.42,
        reverbSend: 0.65,
      },
      {
        voice: 'bd',
        pattern: arrange([
          [16, EMERALD_BD_MAIN],
          [8, withFill(EMERALD_BD_MAIN, EMERALD_BD_FILL)],
          [24, EMERALD_BD_MAIN],
          [8, EMERALD_BD_LIGHT],
        ]),
        gain: 0.2,
      },
      {
        voice: 'rim',
        pattern: arrange([
          [16, EMERALD_RIM_MAIN],
          [8, EMERALD_RIM_VAR],
          [8, EMERALD_RIM_MAIN],
          [8, EMERALD_RIM_VAR],
          [16, EMERALD_RIM_MAIN],
        ]),
        gain: 0.12,
        pan: -0.15,
        delaySend: 0.3,
      },
      {
        voice: 'hh',
        pattern: arrange([
          [16, EMERALD_HH_MAIN],
          [8, EMERALD_HH_VAR],
          [8, EMERALD_HH_LIGHT],
          [8, EMERALD_HH_VAR],
          [16, EMERALD_HH_MAIN],
        ]),
        gain: 0.075,
        pan: 0.22,
      },
    ],
  },

  /**
   * MANCALA — Minimalist Glass Pebbles & Smooth Wood (48 cycles, ~2:40)
   */
  oasis: {
    id: 'oasis',
    cps: 0.3,
    swing: 0.05,
    masterGain: 0.42,
    reverb: { preset: 'hall', wet: 0.48 },
    delay: { time: 0.42, feedback: 0.28, wet: 0.22, filterHz: 2600 },
    layers: [
      {
        voice: 'glass',
        pattern: arrange([
          [16, OASIS_GLASS_MAIN],
          [8, OASIS_GLASS_ALT],
          [8, OASIS_GLASS_MAIN],
          [8, OASIS_GLASS_BRIDGE],
          [8, restFirst(4, 8, OASIS_GLASS_MAIN)],
        ]),
        gain: 0.12,
        pan: (c, idx) => (((c + idx) % 2 === 0 ? -1 : 1) * 0.36),
        decay: 1.5,
        delaySend: 0.4,
        reverbSend: 0.56,
      },
      {
        voice: 'kalimba',
        pattern: arrange([
          [16, OASIS_KAL_MAIN],
          [8, OASIS_KAL_ALT],
          [8, null],
          [8, OASIS_KAL_CHORDAL],
          [8, null],
        ]),
        gain: 0.12,
        pan: -0.24,
        delaySend: 0.3,
        reverbSend: 0.38,
      },
      {
        voice: 'marimba',
        pattern: arrange([
          [16, OASIS_MAR_MAIN],
          [8, OASIS_MAR_PICKUPS],
          [8, OASIS_MAR_PICKUPS],
          [8, OASIS_MAR_BRIDGE],
          [8, OASIS_MAR_MAIN],
        ]),
        gain: 0.15,
        pan: 0.2,
        reverbSend: 0.42,
      },
      {
        voice: 'upright',
        pattern: arrange([
          [16, OASIS_BASS_MAIN],
          [8, OASIS_BASS_ARP],
          [8, OASIS_BASS_MAIN],
          [8, OASIS_BASS_WALK],
          [8, OASIS_BASS_ARP],
        ]),
        gain: 0.16,
        cutoff: 520,
      },
      {
        voice: 'wood',
        pattern: arrange([
          [16, OASIS_WOOD_MAIN],
          [8, OASIS_WOOD_VAR],
          [8, OASIS_WOOD_MAIN],
          [8, OASIS_WOOD_VAR],
          [8, OASIS_WOOD_MAIN],
        ]),
        gain: 0.08,
        pan: 0.32,
        reverbSend: 0.46,
      },
      {
        voice: 'shaker',
        pattern: arrange([
          [16, OASIS_SHAKER_MAIN],
          [8, OASIS_SHAKER_VAR],
          [8, OASIS_SHAKER_LIGHT],
          [8, OASIS_SHAKER_VAR],
          [8, OASIS_SHAKER_MAIN],
        ]),
        gain: 0.045,
        pan: -0.26,
      },
    ],
  },

  /**
   * ULTIMATE TIC-TAC-TOE — Dreamy Lo-Fi Chillwave & Mallets (56 cycles, ~2:55)
   */
  indigo: {
    id: 'indigo',
    cps: 0.32,
    swing: 0.1,
    masterGain: 0.42,
    reverb: { preset: 'hall', wet: 0.38 },
    delay: { time: 0.39, feedback: 0.27, wet: 0.2, filterHz: 1950 },
    layers: [
      {
        voice: 'marimba',
        pattern: arrange([
          [24, INDIGO_MAR_MAIN],
          [8, INDIGO_MAR_PICKUPS],
          [8, INDIGO_MAR_BRIDGE],
          [8, null],
          [8, restFirst(4, 8, INDIGO_MAR_MAIN)],
        ]),
        gain: 0.16,
        pan: -0.18,
        cutoff: 1650,
        decay: 1.5,
        delaySend: 0.24,
        reverbSend: 0.44,
      },
      {
        voice: 'arp',
        pattern: arrange([
          [16, restFirst(2, 8, INDIGO_ARP_MAIN)],
          [8, restFirst(2, 8, INDIGO_ARP_ALT)],
          [8, null],
          [16, INDIGO_ARP_CHORDAL],
          [8, null],
        ]),
        gain: 0.09,
        pan: 0.32,
        cutoff: (c) => 950 + 550 * (0.5 - 0.5 * Math.cos(c * 0.4)),
        decay: 0.55,
        delaySend: 0.36,
        reverbSend: 0.38,
      },
      {
        voice: 'fmBell',
        pattern: arrange([
          [32, INDIGO_BELL_MAIN],
          [8, INDIGO_BELL_BRIDGE],
          [16, INDIGO_BELL_MAIN],
        ]),
        gain: 0.065,
        pan: -0.32,
        decay: 1.6,
        delaySend: 0.38,
        reverbSend: 0.55,
      },
      {
        voice: 'upright',
        pattern: arrange([
          [16, INDIGO_BASS_MAIN],
          [8, INDIGO_BASS_ARP],
          [8, INDIGO_BASS_MAIN],
          [8, INDIGO_BASS_WALK],
          [16, INDIGO_BASS_ARP],
        ]),
        gain: 0.21,
        cutoff: 580,
      },
      {
        voice: 'bd',
        pattern: arrange([
          [16, INDIGO_BD_MAIN],
          [8, withFill(INDIGO_BD_MAIN, INDIGO_BD_FILL)],
          [24, INDIGO_BD_MAIN],
          [8, INDIGO_BD_LIGHT],
        ]),
        gain: 0.15,
      },
      {
        voice: 'brush',
        pattern: arrange([
          [16, INDIGO_BRUSH_MAIN],
          [8, INDIGO_BRUSH_VAR],
          [8, INDIGO_BRUSH_MAIN],
          [8, INDIGO_BRUSH_VAR],
          [16, INDIGO_BRUSH_MAIN],
        ]),
        gain: 0.09,
        pan: -0.15,
        reverbSend: 0.25,
      },
    ],
  },

  /**
   * GOMOKU — Warm Sunlit Tea-Garden Major Pentatonic (48 cycles, ~3:05)
   */
  zen: {
    id: 'zen',
    cps: 0.26,
    swing: 0.0,
    masterGain: 0.42,
    reverb: { preset: 'temple', wet: 0.54 },
    delay: { time: 0.56, feedback: 0.28, wet: 0.2, filterHz: 2100 },
    layers: [
      {
        voice: 'koto',
        pattern: arrange([
          [16, ZEN_KOTO_MAIN],
          [8, ZEN_KOTO_ALT],
          [8, ZEN_KOTO_MAIN],
          [8, ZEN_KOTO_BRIDGE],
          [8, restFirst(4, 8, ZEN_KOTO_MAIN)],
        ]),
        gain: 0.16,
        pan: -0.2,
        cutoff: 2100,
        decay: 1.9,
        delaySend: 0.34,
        reverbSend: 0.58,
      },
      {
        voice: 'marimba',
        pattern: arrange([
          [16, ZEN_MAR_MAIN],
          [8, ZEN_MAR_VAR],
          [8, ZEN_MAR_MAIN],
          [8, ZEN_MAR_BRIDGE],
          [8, ZEN_MAR_VAR],
        ]),
        gain: 0.14,
        pan: 0.18,
        cutoff: 1350,
        reverbSend: 0.52,
      },
      {
        voice: 'kalimba',
        pattern: arrange([
          [16, restFirst(2, 8, ZEN_KAL_MAIN)],
          [8, restFirst(2, 8, ZEN_KAL_ALT)],
          [8, null],
          [8, ZEN_KAL_BRIDGE],
          [8, null],
        ]),
        gain: 0.11,
        pan: 0.32,
        delaySend: 0.32,
        reverbSend: 0.54,
      },
      {
        voice: 'upright',
        pattern: arrange([
          [16, ZEN_BASS_MAIN],
          [8, ZEN_BASS_WALK],
          [8, ZEN_BASS_MAIN],
          [16, ZEN_BASS_WALK],
        ]),
        gain: 0.15,
        cutoff: 500,
      },
      {
        voice: 'wood',
        pattern: arrange([
          [16, ZEN_WOOD_MAIN],
          [8, ZEN_WOOD_VAR],
          [8, ZEN_WOOD_MAIN],
          [8, ZEN_WOOD_VAR],
          [8, ZEN_WOOD_MAIN],
        ]),
        gain: 0.08,
        pan: 0.4,
        reverbSend: 0.6,
      },
    ],
  },

  /**
   * HEX — Nordic Crystal Ripples (48 cycles, ~2:51)
   */
  prism: {
    id: 'prism',
    cps: 0.28,
    swing: 0.0,
    masterGain: 0.4,
    reverb: { preset: 'hall', wet: 0.54 },
    delay: { time: 0.45, feedback: 0.3, wet: 0.24, filterHz: 2700 },
    layers: [
      {
        voice: 'glass',
        pattern: arrange([
          [16, stack(PRISM_GLASS_CHORDS, PRISM_GLASS_MAIN)],
          [8, stack(PRISM_GLASS_CHORDS, PRISM_GLASS_ALT)],
          [8, null],
          [8, stack(PRISM_GLASS_CHORDS, PRISM_GLASS_BRIDGE)],
          [8, restFirst(4, 8, PRISM_GLASS_CHORDS)],
        ]),
        gain: 0.11,
        pan: -0.3,
        decay: 1.85,
        delaySend: 0.38,
        reverbSend: 0.6,
      },
      {
        voice: 'kalimba',
        pattern: arrange([
          [16, PRISM_KAL_MAIN],
          [8, PRISM_KAL_MAIN],
          [8, PRISM_KAL_PICKUPS],
          [8, PRISM_KAL_BRIDGE],
          [8, null],
        ]),
        gain: 0.11,
        pan: 0.28,
        delaySend: 0.34,
        reverbSend: 0.56,
      },
      {
        voice: 'fmBell',
        pattern: arrange([
          [16, PRISM_BELL_MAIN],
          [8, PRISM_BELL_ALT],
          [8, PRISM_BELL_MAIN],
          [8, PRISM_BELL_ALT],
          [8, PRISM_BELL_MAIN],
        ]),
        gain: 0.08,
        pan: 0.36,
        decay: 2.0,
        delaySend: 0.42,
        reverbSend: 0.64,
      },
      {
        voice: 'bass',
        pattern: arrange([
          [16, PRISM_BASS_MAIN],
          [8, PRISM_BASS_WALK],
          [8, PRISM_BASS_MAIN],
          [16, PRISM_BASS_WALK],
        ]),
        gain: 0.18,
        cutoff: 520,
      },
    ],
  },

  /**
   * NINE MEN'S MORRIS — Cozy Hearth 3/4 Pastoral Waltz (48 cycles, ~2:46)
   */
  velvet: {
    id: 'velvet',
    cps: 0.29,
    swing: 0.0,
    masterGain: 0.42,
    reverb: { preset: 'hall', wet: 0.42 },
    delay: { time: 0.38, feedback: 0.2, wet: 0.14, filterHz: 2100 },
    layers: [
      {
        voice: 'lute',
        pattern: arrange([
          [16, VELVET_LUTE_MAIN],
          [8, VELVET_LUTE_ALT],
          [8, VELVET_LUTE_MAIN],
          [8, VELVET_LUTE_BRIDGE],
          [8, restFirst(4, 8, VELVET_LUTE_MAIN)],
        ]),
        gain: 0.16,
        pan: -0.2,
        cutoff: 1750,
        decay: 1.15,
        reverbSend: 0.44,
        delaySend: 0.18,
      },
      {
        voice: 'marimba',
        pattern: arrange([
          [16, VELVET_MAR_MAIN],
          [8, VELVET_MAR_MAIN],
          [8, VELVET_MAR_PICKUPS],
          [16, VELVET_MAR_MAIN],
        ]),
        gain: 0.13,
        pan: 0.16,
        cutoff: 1450,
        reverbSend: 0.46,
      },
      {
        voice: 'kalimba',
        pattern: arrange([
          [16, restFirst(2, 8, VELVET_KAL_MAIN)],
          [8, restFirst(2, 8, VELVET_KAL_ALT)],
          [8, null],
          [8, VELVET_KAL_BRIDGE],
          [8, null],
        ]),
        gain: 0.11,
        pan: 0.26,
        reverbSend: 0.48,
        delaySend: 0.22,
      },
      {
        voice: 'upright',
        pattern: arrange([
          [16, VELVET_BASS_MAIN],
          [8, VELVET_BASS_WALK],
          [8, VELVET_BASS_MAIN],
          [16, VELVET_BASS_WALK],
        ]),
        gain: 0.19,
        cutoff: 560,
      },
      {
        voice: 'brush',
        pattern: arrange([
          [16, VELVET_BRUSH_MAIN],
          [8, VELVET_BRUSH_VAR],
          [8, VELVET_BRUSH_MAIN],
          [8, VELVET_BRUSH_VAR],
          [8, VELVET_BRUSH_MAIN],
        ]),
        gain: 0.075,
        pan: 0.28,
        reverbSend: 0.3,
      },
    ],
  },
};
