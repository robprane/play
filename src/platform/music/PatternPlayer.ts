import { createTrackBus, TrackBus, triggerVoice } from './synthVoices';
import { PatternLayer, PatternTrack, TRACK_DEFINITIONS } from './tracks';

const LOOKAHEAD_SEC = 0.15;
/** Hidden tabs only get ~1s timer ticks, so schedule further ahead to avoid audio gaps. */
const HIDDEN_LOOKAHEAD_SEC = 2.0;
const SCHEDULER_INTERVAL_MS = 35;

/**
 * Lookahead Web Audio scheduler driving cyclical Strudel/Tidal pattern tracks
 * with frame-accurate pause/resume across tab switches.
 */
export class PatternPlayer {
  private ctx: AudioContext | null = null;
  private bus: TrackBus | null = null;
  private track: PatternTrack | null = null;
  private presetKey: string | null = null;
  private timerId: number | null = null;
  private cycleOriginCtxTime = 0;
  private scheduledUpToCycle = 0;
  private pausedCycle = 0;

  public getActivePreset(): string | null {
    return this.presetKey;
  }

  public isRunning(): boolean {
    return this.timerId !== null && this.bus !== null && this.track !== null;
  }

  public start(ctx: AudioContext, presetKey: string, resumeCycle = 0, fadeSec = 0.55): void {
    this.stop(fadeSec);

    const track = TRACK_DEFINITIONS[presetKey] ?? TRACK_DEFINITIONS.lobby;
    const bus = createTrackBus(ctx, {
      masterGain: track.masterGain,
      fadeInSec: fadeSec,
      reverb: track.reverb,
      delay: track.delay,
    });

    const safeCycle = Math.max(0, resumeCycle);
    this.ctx = ctx;
    this.bus = bus;
    this.track = track;
    this.presetKey = presetKey;
    this.pausedCycle = safeCycle;
    this.scheduledUpToCycle = safeCycle;
    this.cycleOriginCtxTime = ctx.currentTime + 0.03 - safeCycle / track.cps;

    this.tick();
    this.timerId = window.setInterval(() => this.tick(), SCHEDULER_INTERVAL_MS);
  }

  /**
   * Pauses scheduler polling without disposing the bus, returning exact playback cycle.
   */
  public pause(): number {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx && this.track) {
      const currentCycle = Math.max(
        0,
        (this.ctx.currentTime - this.cycleOriginCtxTime) * this.track.cps
      );
      this.pausedCycle = Math.min(this.scheduledUpToCycle, currentCycle);
    }
    return this.pausedCycle;
  }

  /**
   * Resumes a paused track cleanly from where `AudioContext.currentTime` left off.
   */
  public resume(ctx: AudioContext): boolean {
    if (!this.track || !this.bus || !this.presetKey) return false;
    this.ctx = ctx;
    if (this.timerId !== null) return true;

    const nowCycle = (ctx.currentTime - this.cycleOriginCtxTime) * this.track.cps;
    if (nowCycle > this.scheduledUpToCycle + 0.05) {
      this.scheduledUpToCycle = nowCycle;
    }

    this.tick();
    this.timerId = window.setInterval(() => this.tick(), SCHEDULER_INTERVAL_MS);
    return true;
  }

  public stop(fadeOutSec = 0.25): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.bus) {
      this.bus.dispose(fadeOutSec);
      this.bus = null;
    }
    this.track = null;
    this.presetKey = null;
  }

  private resolvePan(layer: PatternLayer, cycle: number, eventIndex: number): number {
    if (typeof layer.pan === 'function') return layer.pan(cycle, eventIndex);
    return layer.pan ?? 0;
  }

  private resolveCutoff(layer: PatternLayer, cycle: number): number | undefined {
    if (typeof layer.cutoff === 'function') return layer.cutoff(cycle);
    return layer.cutoff;
  }

  private applySwing(evStart: number, swingAmount: number): number {
    if (!swingAmount || swingAmount <= 0) return evStart;
    // Detect offbeat 8th notes (steps 1, 3, 5, 7 in an 8-grid)
    const gridPos = evStart * 8;
    const nearest = Math.round(gridPos);
    if (Math.abs(gridPos - nearest) < 0.04 && nearest % 2 === 1) {
      return evStart + swingAmount * (1 / 16);
    }
    return evStart;
  }

  private tick(): void {
    const ctx = this.ctx;
    const bus = this.bus;
    const track = this.track;
    if (!ctx || !bus || !track || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const lookahead =
      typeof document !== 'undefined' && document.hidden ? HIDDEN_LOOKAHEAD_SEC : LOOKAHEAD_SEC;
    const windowEndCycle = (now + lookahead - this.cycleOriginCtxTime) * track.cps;
    if (windowEndCycle <= this.scheduledUpToCycle) return;

    const firstCycle = Math.max(0, Math.floor(this.scheduledUpToCycle));
    const lastCycle = Math.max(firstCycle, Math.floor(windowEndCycle));

    for (let c = firstCycle; c <= lastCycle; c++) {
      for (const layer of track.layers) {
        if (layer.muteEvery?.(c)) continue;
        const events = layer.pattern(c);
        const cutoff = this.resolveCutoff(layer, c);

        for (const ev of events) {
          const rawCyclePos = c + ev.start;
          if (
            rawCyclePos < this.scheduledUpToCycle - 1e-7 ||
            rawCyclePos >= windowEndCycle - 1e-7
          ) {
            continue;
          }

          const swungCyclePos = c + this.applySwing(ev.start, track.swing ?? 0);
          const eventTime = Math.max(
            now + 0.004,
            this.cycleOriginCtxTime + swungCyclePos / track.cps
          );
          const eventDur = Math.max(0.04, ev.duration / track.cps);

          triggerVoice(ctx, bus, layer.voice, ev.value, eventTime, eventDur, {
            gain: layer.gain,
            pan: this.resolvePan(layer, c, ev.index),
            cutoff,
            decay: layer.decay,
            sustain: layer.sustain,
            delaySend: layer.delaySend,
            reverbSend: layer.reverbSend,
          });
        }
      }
    }

    this.scheduledUpToCycle = windowEndCycle;
  }
}
