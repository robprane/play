/**
 * Strudel / TidalCycles-inspired mini-notation parser and pattern combinators
 * for procedural Web Audio music across the Play platform.
 */

export interface PatternEvent {
  value: string;
  /** Offset within [0, 1) of the queried cycle */
  start: number;
  /** Duration in cycle units (may exceed 1 for slowed / sustained events) */
  duration: number;
  index: number;
}

export type PatternFn = (cycle: number) => PatternEvent[];

const NOTE_SEMITONES: Record<string, number> = {
  c: 0,
  d: 2,
  e: 4,
  f: 5,
  g: 7,
  a: 9,
  b: 11,
};

const SEMITONE_NAMES = ['c', 'c#', 'd', 'eb', 'e', 'f', 'f#', 'g', 'ab', 'a', 'bb', 'b'];

/**
 * Converts a note token (e.g. "c3", "f#4", "bb2", "Eb5") or raw Hz string into Hz.
 * Returns null for rests ("~") or unpitched percussion tokens ("bd", "rim", etc.).
 */
export function noteToFreq(token: string): number | null {
  const clean = token.trim().toLowerCase();
  if (!clean || clean === '~') return null;

  const match = /^([a-g])([#b]?)(-?\d)$/.exec(clean);
  if (match) {
    const [, letter, accidental, octStr] = match;
    let semi = NOTE_SEMITONES[letter];
    if (accidental === '#') semi += 1;
    else if (accidental === 'b') semi -= 1;
    const octave = parseInt(octStr, 10);
    const midi = (octave + 1) * 12 + semi;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  const num = Number(clean);
  if (Number.isFinite(num) && num >= 20 && num <= 16000) {
    return num;
  }

  return null;
}

/**
 * Transposes a pitched note token by `semitones`; returns non-note tokens unchanged.
 */
export function transposeNote(token: string, semitones: number): string {
  const clean = token.trim().toLowerCase();
  const match = /^([a-g])([#b]?)(-?\d)$/.exec(clean);
  if (!match) return token;
  const [, letter, accidental, octStr] = match;
  let semi = NOTE_SEMITONES[letter];
  if (accidental === '#') semi += 1;
  else if (accidental === 'b') semi -= 1;
  const octave = parseInt(octStr, 10);
  const midi = (octave + 1) * 12 + semi + semitones;
  const newOct = Math.floor(midi / 12) - 1;
  const newSemi = ((midi % 12) + 12) % 12;
  return `${SEMITONE_NAMES[newSemi]}${newOct}`;
}

function deterministicUnitHash(cycle: number, start: number, value: string, salt: number): number {
  let h = 2166136261 ^ Math.floor(cycle * 1000) ^ Math.floor(start * 10000) ^ salt;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Bjorklund Euclidean rhythm generator: distributes `pulses` hits as evenly as possible
 * across `steps` slots, rotated by `rotation`.
 */
export function bjorklund(pulses: number, steps: number, rotation = 0): boolean[] {
  const n = Math.max(1, Math.floor(steps));
  const k = Math.max(0, Math.min(n, Math.floor(pulses)));
  if (k === 0) return Array(n).fill(false);
  if (k === n) return Array(n).fill(true);

  let pattern: number[][] = [];
  let remainder: number[][] = [];
  for (let i = 0; i < k; i++) pattern.push([1]);
  for (let i = 0; i < n - k; i++) remainder.push([0]);

  while (remainder.length > 1) {
    const nextPattern: number[][] = [];
    const nextRemainder: number[][] = [];
    const pairs = Math.min(pattern.length, remainder.length);
    for (let i = 0; i < pairs; i++) {
      nextPattern.push([...pattern[i], ...remainder[i]]);
    }
    if (pattern.length > remainder.length) {
      for (let i = pairs; i < pattern.length; i++) nextRemainder.push(pattern[i]);
    } else {
      for (let i = pairs; i < remainder.length; i++) nextRemainder.push(remainder[i]);
    }
    pattern = nextPattern;
    remainder = nextRemainder;
  }

  const flat = [...pattern.flat(), ...remainder.flat()];
  const rot = ((Math.floor(rotation) % n) + n) % n;
  const result: boolean[] = Array(n);
  for (let i = 0; i < n; i++) {
    result[i] = flat[(i + n - rot) % n] === 1;
  }
  return result;
}

interface AstNode {
  kind: 'atom' | 'seq' | 'stack' | 'alt' | 'euclid' | 'fast' | 'slow' | 'prob';
  value?: string;
  items?: WeightedItem[];
  children?: AstNode[];
  pulses?: number;
  steps?: number;
  rotation?: number;
  factor?: number;
  chance?: number;
  salt?: number;
}

interface WeightedItem {
  node: AstNode;
  weight: number;
}

/** Splits input by delimiter only at bracket/paren/angle depth 0 */
function splitTopLevel(input: string, mode: 'comma' | 'space'): string[] {
  const parts: string[] = [];
  let sq = 0;
  let ang = 0;
  let par = 0;
  let start = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '[') sq++;
    else if (ch === ']') sq = Math.max(0, sq - 1);
    else if (ch === '<') ang++;
    else if (ch === '>') ang = Math.max(0, ang - 1);
    else if (ch === '(') par++;
    else if (ch === ')') par = Math.max(0, par - 1);
    else if (sq === 0 && ang === 0 && par === 0) {
      if (mode === 'comma' && ch === ',') {
        parts.push(input.slice(start, i).trim());
        start = i + 1;
      } else if (mode === 'space' && /\s/.test(ch)) {
        const seg = input.slice(start, i).trim();
        if (seg) parts.push(seg);
        start = i + 1;
      }
    }
  }
  const tail = input.slice(start).trim();
  if (tail || mode === 'comma') {
    if (tail) parts.push(tail);
  }
  return parts;
}

function findMatchingDelimiter(str: string, openIdx: number, openChar: string, closeChar: string): number {
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    if (str[i] === openChar) depth++;
    else if (str[i] === closeChar) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

let astSaltCounter = 1;

function parseWeightedToken(token: string): WeightedItem {
  const s = token.trim();
  let primaryEnd = s.length;
  let coreNode: AstNode;

  if (s.startsWith('[')) {
    const close = findMatchingDelimiter(s, 0, '[', ']');
    if (close === -1) {
      throw new Error(`Unclosed '[' in pattern token: ${s}`);
    }
    primaryEnd = close + 1;
    coreNode = parseExpressionAst(s.slice(1, close));
  } else if (s.startsWith('<')) {
    const close = findMatchingDelimiter(s, 0, '<', '>');
    if (close === -1) {
      throw new Error(`Unclosed '<' in pattern token: ${s}`);
    }
    primaryEnd = close + 1;
    const altParts = splitTopLevel(s.slice(1, close), 'space');
    coreNode = {
      kind: 'alt',
      children: altParts.map((part) => parseExpressionAst(part)),
    };
  } else {
    // Atom ends before first postfix operator: (, *, /, @, ?
    const opMatch = /[*/@?(]/.exec(s);
    primaryEnd = opMatch ? opMatch.index : s.length;
    const atomVal = s.slice(0, primaryEnd);
    coreNode = { kind: 'atom', value: atomVal };
  }

  let currentNode = coreNode;
  let weight = 1;
  let cursor = primaryEnd;

  while (cursor < s.length) {
    const ch = s[cursor];
    if (ch === '(') {
      const close = findMatchingDelimiter(s, cursor, '(', ')');
      if (close === -1) throw new Error(`Unclosed '(' in Euclidean modifier: ${s}`);
      const nums = s
        .slice(cursor + 1, close)
        .split(',')
        .map((n) => Number(n.trim()));
      const pulses = nums[0] || 0;
      const steps = nums[1] || 1;
      const rotation = nums[2] || 0;
      currentNode = {
        kind: 'euclid',
        children: [currentNode],
        pulses,
        steps,
        rotation,
      };
      cursor = close + 1;
    } else if (ch === '*' || ch === '/' || ch === '@') {
      const rest = s.slice(cursor + 1);
      const numMatch = /^(\d+(?:\.\d+)?)/.exec(rest);
      const factor = numMatch ? Math.max(0.05, Number(numMatch[1])) : 1;
      cursor += 1 + (numMatch ? numMatch[1].length : 0);
      if (ch === '*') {
        currentNode = { kind: 'fast', children: [currentNode], factor };
      } else if (ch === '/') {
        currentNode = { kind: 'slow', children: [currentNode], factor };
      } else {
        weight *= factor;
      }
    } else if (ch === '?') {
      const rest = s.slice(cursor + 1);
      const numMatch = /^(\d+(?:\.\d+)?)/.exec(rest);
      const chance = numMatch ? Math.max(0, Math.min(1, Number(numMatch[1]))) : 0.5;
      cursor += 1 + (numMatch ? numMatch[1].length : 0);
      currentNode = {
        kind: 'prob',
        children: [currentNode],
        chance,
        salt: astSaltCounter++,
      };
    } else {
      cursor += 1;
    }
  }

  return { node: currentNode, weight };
}

function parseExpressionAst(expr: string): AstNode {
  const trimmed = expr.trim();
  if (!trimmed) return { kind: 'atom', value: '~' };

  const stacks = splitTopLevel(trimmed, 'comma');
  if (stacks.length > 1) {
    return {
      kind: 'stack',
      children: stacks.map((branch) => parseExpressionAst(branch)),
    };
  }

  const tokens = splitTopLevel(trimmed, 'space');
  if (tokens.length === 0) return { kind: 'atom', value: '~' };
  if (tokens.length === 1) {
    const item = parseWeightedToken(tokens[0]);
    return item.node;
  }

  return {
    kind: 'seq',
    items: tokens.map((tok) => parseWeightedToken(tok)),
  };
}

function evaluateAst(node: AstNode, cycle: number): PatternEvent[] {
  switch (node.kind) {
    case 'atom': {
      const val = node.value?.trim() || '~';
      if (val === '~') return [];
      return [{ value: val, start: 0, duration: 1, index: 0 }];
    }

    case 'stack': {
      const out: PatternEvent[] = [];
      for (const child of node.children ?? []) {
        out.push(...evaluateAst(child, cycle));
      }
      return out.map((ev, i) => ({ ...ev, index: i }));
    }

    case 'alt': {
      const choices = node.children ?? [];
      if (choices.length === 0) return [];
      const idx = ((Math.floor(cycle) % choices.length) + choices.length) % choices.length;
      return evaluateAst(choices[idx], cycle);
    }

    case 'seq': {
      const items = node.items ?? [];
      if (items.length === 0) return [];
      const totalWeight = items.reduce((sum, it) => sum + Math.max(0.001, it.weight), 0);
      const out: PatternEvent[] = [];
      let cursor = 0;
      for (const item of items) {
        const span = Math.max(0.001, item.weight) / totalWeight;
        const subEvents = evaluateAst(item.node, cycle);
        for (const ev of subEvents) {
          out.push({
            value: ev.value,
            start: cursor + ev.start * span,
            duration: ev.duration * span,
            index: out.length,
          });
        }
        cursor += span;
      }
      return out;
    }

    case 'euclid': {
      const child = node.children?.[0];
      if (!child) return [];
      const mask = bjorklund(node.pulses ?? 0, node.steps ?? 1, node.rotation ?? 0);
      const n = mask.length;
      const span = 1 / n;
      const out: PatternEvent[] = [];
      let hitCounter = 0;
      for (let i = 0; i < n; i++) {
        if (!mask[i]) continue;
        // Pass virtual sub-cycle so alternation inside Euclidean still rotates cleanly if used
        const subEvents = evaluateAst(child, cycle * (node.pulses || 1) + hitCounter);
        hitCounter++;
        for (const ev of subEvents) {
          out.push({
            value: ev.value,
            start: i * span + ev.start * span,
            duration: ev.duration * span,
            index: out.length,
          });
        }
      }
      return out;
    }

    case 'fast': {
      const child = node.children?.[0];
      const factor = Math.max(0.05, node.factor ?? 1);
      if (!child) return [];
      return fast(factor, (c) => evaluateAst(child, c))(cycle);
    }

    case 'slow': {
      const child = node.children?.[0];
      const factor = Math.max(0.05, node.factor ?? 1);
      if (!child) return [];
      return slow(factor, (c) => evaluateAst(child, c))(cycle);
    }

    case 'prob': {
      const child = node.children?.[0];
      if (!child) return [];
      const chance = node.chance ?? 0.5;
      const salt = node.salt ?? 1;
      const subEvents = evaluateAst(child, cycle);
      return subEvents.filter(
        (ev) => deterministicUnitHash(cycle, ev.start, ev.value, salt) < chance
      );
    }
  }
}

/**
 * Compiles a Tidal/Strudel mini-notation string into a cyclic pattern function.
 */
export function mini(notation: string): PatternFn {
  const ast = parseExpressionAst(notation);
  return (cycle: number) => evaluateAst(ast, cycle);
}

/** Alias for `mini`. */
export const parseMini = mini;

/**
 * Speeds up a pattern by `factor` (e.g. fast(2, p) plays p twice per cycle).
 */
export function fast(factor: number): (pat: PatternFn) => PatternFn;
export function fast(factor: number, pat: PatternFn): PatternFn;
export function fast(factor: number, pat?: PatternFn): PatternFn | ((p: PatternFn) => PatternFn) {
  if (!pat) return (p: PatternFn) => fast(factor, p);
  if (factor <= 0) return () => [];
  const count = Math.ceil(factor);
  return (cycle: number) => {
    const out: PatternEvent[] = [];
    for (let k = 0; k < count; k++) {
      const subCycle = Math.floor(cycle * factor) + k;
      const events = pat(subCycle);
      for (const ev of events) {
        const s = (k + ev.start) / factor;
        if (s >= 1 - 1e-7) continue;
        out.push({
          value: ev.value,
          start: s,
          duration: ev.duration / factor,
          index: out.length,
        });
      }
    }
    return out;
  };
}

/**
 * Slows down a pattern by `factor` (e.g. slow(2, p) stretches p across 2 cycles).
 */
export function slow(factor: number): (pat: PatternFn) => PatternFn;
export function slow(factor: number, pat: PatternFn): PatternFn;
export function slow(factor: number, pat?: PatternFn): PatternFn | ((p: PatternFn) => PatternFn) {
  if (!pat) return (p: PatternFn) => slow(factor, p);
  if (factor <= 0) return () => [];
  return (cycle: number) => {
    const metaCycle = Math.floor(cycle / factor);
    const phase = cycle / factor - metaCycle;
    const windowEnd = phase + 1 / factor;
    const events = pat(metaCycle);
    const out: PatternEvent[] = [];
    for (const ev of events) {
      if (ev.start >= phase - 1e-7 && ev.start < windowEnd - 1e-7) {
        out.push({
          value: ev.value,
          start: Math.max(0, (ev.start - phase) * factor),
          duration: ev.duration * factor,
          index: out.length,
        });
      }
    }
    return out;
  };
}

/**
 * Reverses all event positions within each cycle.
 */
export function rev(pat: PatternFn): PatternFn {
  return (cycle: number) => {
    const events = pat(cycle);
    return events
      .map((ev) => ({
        ...ev,
        start: Math.max(0, Math.min(0.9999, 1 - ev.start - Math.min(1 - ev.start, ev.duration))),
      }))
      .sort((a, b) => a.start - b.start)
      .map((ev, i) => ({ ...ev, index: i }));
  };
}

/**
 * Applies `transform` to `pat` every `n`-th cycle (on cycle indices where (cycle + 1) % n === 0).
 */
export function every(
  n: number,
  transform: (p: PatternFn) => PatternFn,
  pat: PatternFn
): PatternFn {
  const period = Math.max(1, Math.floor(n));
  const transformed = transform(pat);
  return (cycle: number) => {
    const idx = ((Math.floor(cycle) % period) + period) % period;
    return idx === period - 1 ? transformed(cycle) : pat(cycle);
  };
}

/**
 * Plays multiple pattern functions simultaneously in a single layer.
 */
export function stack(...pats: PatternFn[]): PatternFn {
  return (cycle: number) => {
    const out: PatternEvent[] = [];
    for (const p of pats) {
      for (const ev of p(cycle)) {
        out.push({ ...ev, index: out.length });
      }
    }
    return out;
  };
}

/**
 * Rotates event starts circularly within [0, 1) by `offset`.
 */
export function shift(offset: number): (pat: PatternFn) => PatternFn;
export function shift(offset: number, pat: PatternFn): PatternFn;
export function shift(offset: number, pat?: PatternFn): PatternFn | ((p: PatternFn) => PatternFn) {
  if (!pat) return (p: PatternFn) => shift(offset, p);
  const normOffset = ((offset % 1) + 1) % 1;
  return (cycle: number) => {
    return pat(cycle)
      .map((ev) => ({
        ...ev,
        start: (ev.start + normOffset) % 1,
      }))
      .sort((a, b) => a.start - b.start)
      .map((ev, i) => ({ ...ev, index: i }));
  };
}

/**
 * Shifts all melodic note tokens produced by `pat` by `semitones`.
 */
export function transpose(semitones: number): (pat: PatternFn) => PatternFn;
export function transpose(semitones: number, pat: PatternFn): PatternFn;
export function transpose(
  semitones: number,
  pat?: PatternFn
): PatternFn | ((p: PatternFn) => PatternFn) {
  if (!pat) return (p: PatternFn) => transpose(semitones, p);
  return (cycle: number) =>
    pat(cycle).map((ev) => ({
      ...ev,
      value: transposeNote(ev.value, semitones),
    }));
}

/**
 * Loops a sequence of `[cycleCount, patternOrNull]` segments seamlessly,
 * resetting `localCycle` to `0` at the start of every section.
 */
export function arrange(segments: Array<[number, PatternFn | null]>): PatternFn {
  const total = segments.reduce((sum, [len]) => sum + Math.max(1, Math.floor(len)), 0);
  if (total <= 0) return () => [];

  const ranges: Array<{ start: number; end: number; pat: PatternFn | null }> = [];
  let cursor = 0;
  for (const [len, pat] of segments) {
    const cleanLen = Math.max(1, Math.floor(len));
    ranges.push({ start: cursor, end: cursor + cleanLen, pat });
    cursor += cleanLen;
  }

  return (cycle: number) => {
    const c = ((Math.floor(cycle) % total) + total) % total;
    for (const seg of ranges) {
      if (c >= seg.start && c < seg.end) {
        if (!seg.pat) return [];
        return seg.pat(c - seg.start);
      }
    }
    return [];
  };
}
