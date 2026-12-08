import { soundManager } from './SoundManager';

let lastSpecificSoundAt = 0;
let suppressDialogCloseUntil = 0;
let lastDialogOpenedAt = 0;

function markSpecific(): void {
  lastSpecificSoundAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function suppressDialogCloseSound(ms = 160): void {
  suppressDialogCloseUntil = nowMs() + ms;
}

export function markDialogOpened(): void {
  lastDialogOpenedAt = nowMs();
}

export function wasDialogOpenedRecently(ms = 40): boolean {
  return nowMs() - lastDialogOpenedAt < ms;
}

/**
 * Forward page / step transition sound (gentle rising 2-note airy step).
 */
export function playNavForward(): void {
  markSpecific();
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const notes = [440, 659.25];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.value = 2600;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.065, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0002, start + 0.085);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.1);
    });
  });
}

/**
 * Backward / exit page transition sound (soft descending 2-note step).
 */
export function playNavBack(): void {
  markSpecific();
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const notes = [587.33, 392.0];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.042;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.value = 2000;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.06, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0002, start + 0.09);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.105);
    });
  });
}

/**
 * Modal / dialog open sound (warm soft rising triad bloom).
 */
export function playDialogOpen(): void {
  markSpecific();
  markDialogOpened();
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const notes = [392.0, 523.25, 783.99];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.022;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.045, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0002, start + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  });
}

/**
 * Modal / dialog close sound (gentle settling downward drop).
 */
export function playDialogClose(): void {
  if (nowMs() < suppressDialogCloseUntil) return;
  markSpecific();
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(349.23, now + 0.075);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0002, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.105);
  });
}

/**
 * Setting / switch turned ON sound (crisp rising pip).
 */
export function playToggleOn(): void {
  markSpecific();
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(790, now + 0.048);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0002, now + 0.068);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  });
}

/**
 * Setting / switch turned OFF sound (soft falling pip).
 */
export function playToggleOff(): void {
  markSpecific();
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.05);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0002, now + 0.072);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  });
}

/**
 * Subtle tactile tap for general platform buttons and controls.
 */
export function playUiClick(): void {
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.026);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0002, now + 0.036);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  });
}

/**
 * Ultra-subtle focus tick when navigating with Keyboard arrows or Gamepad.
 */
export function playFocusTick(): void {
  soundManager.runSynthesized((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.015);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0002, now + 0.022);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  });
}

const INTERACTIVE_SELECTOR =
  'button, [role="button"], a[href], select, summary, input[type="checkbox"], input[type="radio"]';

/**
 * Attaches global delegated UI click & toggle sound listeners across the entire platform,
 * skipping elements inside game boards (`[data-board-anchor="root"]`) or suppressed controls.
 */
export function installGlobalUiSoundListeners(): () => void {
  if (typeof document === 'undefined') return () => {};

  const preClickToggleState = new WeakMap<Element, string | null>();

  const recordPreToggle = (target: EventTarget | null) => {
    const el = (target as HTMLElement | null)?.closest?.(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (!el) return;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') {
      preClickToggleState.set(el, String(el.checked));
    } else if (el.hasAttribute('aria-pressed')) {
      preClickToggleState.set(el, el.getAttribute('aria-pressed'));
    } else if (el.hasAttribute('data-ui-toggle')) {
      preClickToggleState.set(el, el.getAttribute('data-ui-toggle'));
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    recordPreToggle(e.target);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      recordPreToggle(e.target);
    }
  };

  const onClick = (e: MouseEvent) => {
    if (nowMs() - lastSpecificSoundAt < 95) return;

    const el = (e.target as HTMLElement | null)?.closest?.(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (!el) return;

    if (
      (el as HTMLButtonElement).disabled ||
      el.getAttribute('aria-disabled') === 'true' ||
      el.getAttribute('data-ui-sound') === 'none' ||
      el.closest('[data-board-anchor="root"]')
    ) {
      return;
    }

    if (el instanceof HTMLInputElement && el.type === 'checkbox') {
      if (el.checked) playToggleOn();
      else playToggleOff();
      return;
    }

    if (el.hasAttribute('aria-pressed')) {
      if (el.closest('[role="group"]')) {
        playToggleOn();
        return;
      }
      const prev = preClickToggleState.get(el);
      if (prev !== undefined) {
        if (prev === 'true') playToggleOff();
        else playToggleOn();
      } else {
        const curr = el.getAttribute('aria-pressed');
        if (curr === 'true') playToggleOn();
        else playToggleOff();
      }
      return;
    }

    if (el.hasAttribute('data-ui-toggle')) {
      const prev = preClickToggleState.get(el);
      if (prev !== undefined) {
        if (prev === 'on' || prev === 'true') playToggleOff();
        else playToggleOn();
      } else {
        const curr = el.getAttribute('data-ui-toggle');
        if (curr === 'on' || curr === 'true') playToggleOn();
        else playToggleOff();
      }
      return;
    }

    playUiClick();
  };

  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('click', onClick, false);

  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('click', onClick, false);
  };
}
