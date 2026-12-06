import { PeerSeedEntry } from './types';

/**
 * Generates a 128-bit random hex seed using Web Crypto API (or fallback).
 */
export function generatePeerSeed(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let res = '';
  for (let i = 0; i < 32; i++) {
    res += Math.floor(Math.random() * 16).toString(16);
  }
  return res;
}

/**
 * Generates or loads a tab-scoped peer ID persisted in sessionStorage.
 */
export function getOrCreateLocalPeerId(): string {
  const key = 'play_oreki_local_peer_id';
  try {
    const existing = sessionStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const created = 'peer_' + generatePeerSeed().slice(0, 12);
    sessionStorage.setItem(key, created);
    return created;
  } catch {
    return 'peer_' + generatePeerSeed().slice(0, 12);
  }
}

/**
 * Generates or loads a device-persistent client ID stored in localStorage so a mobile
 * PWA relaunch can still re-match its player seat even when sessionStorage resets.
 */
export function getOrCreateStableClientId(): string {
  const key = 'play_oreki_stable_client_id_v1';
  try {
    const existing = localStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const created = 'client_' + generatePeerSeed().slice(0, 12);
    localStorage.setItem(key, created);
    return created;
  } catch {
    return 'client_' + generatePeerSeed().slice(0, 12);
  }
}

/**
 * Deterministic 32-bit FNV-1a hash of a string.
 */
export function fnv1a32(str: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Computes a deterministic 128-bit hex digest using four staggered avalanched FNV-1a lanes.
 */
export function deterministicHashHex(input: string): string {
  const s1 = fnv1a32(input, 0x811c9dc5);
  const s2 = fnv1a32(input + '|lane2', 0x9e3779b9);
  const s3 = fnv1a32(input + '|lane3', 0x85ebca6b);
  const s4 = fnv1a32(input + '|lane4', 0xc2b2ae35);

  const avalanche = (x: number) => {
    let v = x >>> 0;
    v ^= v >>> 16;
    v = Math.imul(v, 0x7feb352d) >>> 0;
    v ^= v >>> 15;
    v = Math.imul(v, 0x846ca68b) >>> 0;
    v ^= v >>> 16;
    return (v >>> 0).toString(16).padStart(8, '0');
  };

  return avalanche(s1) + avalanche(s2) + avalanche(s3) + avalanche(s4);
}

/**
 * Combines the random seeds of all participating peers into one canonical session seed hash.
 */
export function computeCombinedSeed(peerSeeds: PeerSeedEntry[]): string {
  if (peerSeeds.length === 0) {
    return deterministicHashHex('play_platform_default_seed');
  }
  const canonical = [...peerSeeds]
    .sort((a, b) => a.peerId.localeCompare(b.peerId))
    .map((p) => `${p.peerId}:${p.seed.trim()}`)
    .join('|');
  return deterministicHashHex(`play_platform_v2_seed|${canonical}`);
}

/**
 * Deterministic PRNG (SplitMix32 / Mulberry32) initialized from a string seed.
 */
export class SeededRNG {
  private state0: number;
  private state1: number;

  constructor(seedString: string) {
    this.state0 = fnv1a32(seedString, 0x811c9dc5) || 0x12345678;
    this.state1 = fnv1a32(seedString + '#1', 0x9e3779b9) || 0x87654321;
    for (let i = 0; i < 4; i++) {
      this.nextUint32();
    }
  }

  public nextUint32(): number {
    let z = (this.state0 = (this.state0 + 0x9e3779b9) | 0);
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    const r0 = (z ^ (z >>> 15)) >>> 0;

    let w = (this.state1 = (this.state1 + 0x6d2b79f5) | 0);
    w = Math.imul(w ^ (w >>> 15), w | 1);
    w ^= w + Math.imul(w ^ (w >>> 7), w | 61);
    const r1 = (w ^ (w >>> 14)) >>> 0;

    return (r0 ^ r1) >>> 0;
  }

  public nextFloat(): number {
    return this.nextUint32() / 0x100000000;
  }

  public nextInt(maxExclusive: number): number {
    if (maxExclusive <= 1) return 0;
    return Math.floor(this.nextFloat() * maxExclusive);
  }

  public shuffle<T>(arr: readonly T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.nextInt(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }
}

/**
 * Deterministically picks the starting player index [0..playerCount-1] from combinedSeed.
 */
export function computeStartingPlayerIndex(combinedSeed: string, playerCount: number): number {
  if (playerCount <= 1) return 0;
  const rng = new SeededRNG(`${combinedSeed}:first_player`);
  return rng.nextInt(playerCount);
}
