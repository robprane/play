import { soundManager } from '../../platform/SoundManager';

/**
 * Tactile plastic-on-board clack with a subtle bounce timed to the drop height.
 */
export function playDiscDropSound(dropRows: number): void {
  soundManager.runSynthesized((ctx) => {
    const clampedRows = Math.max(0, Math.min(6, dropRows));
    const impactDelay = 0.045 + clampedRows * 0.014;
    const now = ctx.currentTime;

    const triggerHit = (startTime: number, gainPeak: number, freqStart: number, freqEnd: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqStart, startTime);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + 0.065);
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(gainPeak, startTime + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.085);
    };

    // Main impact + micro secondary bounce
    triggerHit(now + impactDelay, 0.2, 270 - clampedRows * 10, 96);
    triggerHit(now + impactDelay + 0.07, 0.075, 320, 130);
  });
}

export function playDiscPopSound(): void {
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  });
}

export function playVictorySound(): void {
  soundManager.runSynthesized((ctx) => {
    const notes = [523.25, 659.25, 783.99];
    const base = ctx.currentTime;
    notes.forEach((freq, i) => {
      const t = base + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  });
}

export function playDrawSound(): void {
  soundManager.runSynthesized((ctx) => {
    const notes = [392.0, 349.23];
    const base = ctx.currentTime;
    notes.forEach((freq, i) => {
      const t = base + i * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  });
}

export function playUndoSound(): void {
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  });
}
