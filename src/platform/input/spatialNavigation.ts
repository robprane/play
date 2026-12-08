import { soundManager } from '../SoundManager';
import { playFocusTick } from '../uiAudio';

type NavDir = 'up' | 'down' | 'left' | 'right';
type InputModality = 'pointer' | 'keyboard' | 'gamepad';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [role="button"]:not([aria-disabled="true"]), [tabindex]:not([tabindex="-1"])';

function setInputModality(modality: InputModality): void {
  if (typeof document === 'undefined') return;
  if (document.documentElement.dataset.inputModality !== modality) {
    document.documentElement.dataset.inputModality = modality;
  }
}

function getTopOpenModal(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const overlays = Array.from(
    document.querySelectorAll<HTMLElement>('.fixed.inset-0.z-50')
  ).filter((el) => {
    const st = window.getComputedStyle(el);
    return (
      st.display !== 'none' &&
      st.visibility !== 'hidden' &&
      st.pointerEvents !== 'none' &&
      el.getClientRects().length > 0
    );
  });
  return overlays[overlays.length - 1] ?? null;
}

function isElementVisible(el: HTMLElement): boolean {
  if (el.getClientRects().length === 0) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return false;
  const st = window.getComputedStyle(el);
  return st.display !== 'none' && st.visibility !== 'hidden';
}

function isGameBoardActive(): boolean {
  if (typeof document === 'undefined') return false;
  if (getTopOpenModal()) return false;
  const boardRoot = document.querySelector<HTMLElement>('[data-board-anchor="root"]');
  if (!boardRoot || !isElementVisible(boardRoot)) return false;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.closest('header')) {
    return false;
  }
  return true;
}

function getFocusableCandidates(scope: HTMLElement, excludeBoard: boolean): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if ((el as HTMLButtonElement).disabled) return false;
    if (el.getAttribute('aria-disabled') === 'true') return false;
    if (excludeBoard && el.closest('[data-board-anchor="root"]')) return false;
    return isElementVisible(el);
  });
}

function pickInitialFocus(
  candidates: HTMLElement[],
  modal: HTMLElement | null
): HTMLElement | undefined {
  if (candidates.length === 0) return undefined;
  const preferred = candidates.find((el) => el.getAttribute('data-autofocus') === 'true');
  if (preferred) return preferred;
  if (!modal) {
    const inMain = candidates.find((el) => Boolean(el.closest('main')));
    if (inMain) return inMain;
  }
  return candidates[0];
}

function findSpatialNeighbor(
  current: HTMLElement,
  candidates: HTMLElement[],
  dir: NavDir
): HTMLElement | null {
  const a = current.getBoundingClientRect();
  const ax = (a.left + a.right) / 2;
  const ay = (a.top + a.bottom) / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const cand of candidates) {
    if (cand === current) continue;
    const b = cand.getBoundingClientRect();
    const bx = (b.left + b.right) / 2;
    const by = (b.top + b.bottom) / 2;

    let valid = false;
    let edgeGap = 0;
    let centerDist = 0;
    let orthoDist = 0;
    let overlaps = false;

    if (dir === 'right') {
      valid = bx > ax + 4;
      edgeGap = Math.max(0, b.left - a.right);
      centerDist = bx - ax;
      orthoDist = Math.abs(by - ay);
      overlaps = Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 4;
    } else if (dir === 'left') {
      valid = bx < ax - 4;
      edgeGap = Math.max(0, a.left - b.right);
      centerDist = ax - bx;
      orthoDist = Math.abs(by - ay);
      overlaps = Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top) + 4;
    } else if (dir === 'down') {
      valid = by > ay + 4;
      edgeGap = Math.max(0, b.top - a.bottom);
      centerDist = by - ay;
      orthoDist = Math.abs(bx - ax);
      overlaps = Math.min(a.right, b.right) > Math.max(a.left, b.left) + 4;
    } else {
      valid = by < ay - 4;
      edgeGap = Math.max(0, a.top - b.bottom);
      centerDist = ay - by;
      orthoDist = Math.abs(bx - ax);
      overlaps = Math.min(a.right, b.right) > Math.max(a.left, b.left) + 4;
    }

    if (!valid) continue;

    const score = edgeGap * 1.4 + centerDist * 0.35 + orthoDist * (overlaps ? 0.55 : 2.8);
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return best;
}

function moveSpatialFocus(dir: NavDir, modality: InputModality): boolean {
  setInputModality(modality);
  const modal = getTopOpenModal();
  const scope = modal ?? document.body;
  const hasBoard = Boolean(document.querySelector('[data-board-anchor="root"]'));
  const candidates = getFocusableCandidates(scope, !modal && hasBoard);
  if (candidates.length === 0) return false;

  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!active || !scope.contains(active) || !candidates.includes(active)) {
    const first = pickInitialFocus(candidates, modal);
    if (!first) return false;
    first.focus();
    first.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    playFocusTick();
    return true;
  }

  // Allow Down arrow from in-game top header to return control back to the board
  if (!modal && hasBoard && dir === 'down' && active.closest('header')) {
    const inMain = candidates.find((el) => Boolean(el.closest('main')));
    if (!inMain) {
      active.blur();
      playFocusTick();
      return true;
    }
  }

  const neighbor = findSpatialNeighbor(active, candidates, dir);
  if (!neighbor) return false;

  neighbor.focus();
  neighbor.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  playFocusTick();
  return true;
}

function dispatchSyntheticKey(key: string): void {
  if (typeof window === 'undefined') return;
  const ev = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(ev);
}

/**
 * Installs global 2D arrow-key spatial navigation across menus/modals
 * plus Gamepad API D-pad/stick/button support across both UI chrome and game boards.
 */
export function installSpatialAndGamepadNavigation(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const onPointerDown = () => {
    setInputModality('pointer');
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;

    if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') {
      const active = document.activeElement as HTMLElement | null;
      if (!active || !['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) {
        setInputModality('keyboard');
      }
    }

    const dirMap: Record<string, NavDir | undefined> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
    };
    const dir = dirMap[e.key];
    if (dir) {
      if (isGameBoardActive()) {
        setInputModality('keyboard');
        return;
      }

      const active = document.activeElement as HTMLElement | null;
      if (active) {
        if (
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable
        ) {
          return;
        }
        if (active instanceof HTMLInputElement && (dir === 'left' || dir === 'right')) {
          return;
        }
      }

      e.preventDefault();
      e.stopPropagation();
      moveSpatialFocus(dir, 'keyboard');
      return;
    }

    if (e.key === 'Backspace' && !isGameBoardActive()) {
      const active = document.activeElement as HTMLElement | null;
      if (
        active &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const modal = getTopOpenModal();
      if (modal) {
        dispatchSyntheticKey('Escape');
      } else {
        window.history.back();
      }
    }
  };

  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('keydown', onKeyDown, true);

  // ---------------- GAMEPAD API POLLING (ACTIVE ONLY WHEN CONNECTED) ----------------
  let rafId: number | null = null;
  let lastButtons: boolean[] = [];
  let activeDir: NavDir | null = null;
  let nextDirRepeatAt = 0;

  const triggerDirection = (dir: NavDir, now: number) => {
    setInputModality('gamepad');
    soundManager.unlock();
    if (isGameBoardActive()) {
      const keyName =
        dir === 'up'
          ? 'ArrowUp'
          : dir === 'down'
            ? 'ArrowDown'
            : dir === 'left'
              ? 'ArrowLeft'
              : 'ArrowRight';
      dispatchSyntheticKey(keyName);
      playFocusTick();
    } else {
      moveSpatialFocus(dir, 'gamepad');
    }
    return now;
  };

  const hasConnectedGamepad = (): boolean => {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return false;
    }
    try {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i]!.connected) return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  const pollGamepads = () => {
    rafId = null;
    if (!hasConnectedGamepad()) {
      lastButtons = [];
      activeDir = null;
      return;
    }

    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        pad = pads[i];
        break;
      }
    }

    if (pad) {
      const now = performance.now();
      const pressed = pad.buttons.map((b) => Boolean(b?.pressed));
      const justPressed = (idx: number) => Boolean(pressed[idx] && !lastButtons[idx]);

      const axX = pad.axes[0] ?? 0;
      const axY = pad.axes[1] ?? 0;
      const DEAD = 0.52;

      let dir: NavDir | null = null;
      if (pressed[12] || axY < -DEAD) dir = 'up';
      else if (pressed[13] || axY > DEAD) dir = 'down';
      else if (pressed[14] || axX < -DEAD) dir = 'left';
      else if (pressed[15] || axX > DEAD) dir = 'right';

      if (dir) {
        if (dir !== activeDir) {
          activeDir = dir;
          triggerDirection(dir, now);
          nextDirRepeatAt = now + 320;
        } else if (now >= nextDirRepeatAt) {
          triggerDirection(dir, now);
          nextDirRepeatAt = now + 115;
        }
      } else {
        activeDir = null;
      }

      // A / Cross -> Confirm / Click
      if (justPressed(0)) {
        setInputModality('gamepad');
        soundManager.unlock();
        if (isGameBoardActive()) {
          dispatchSyntheticKey('Enter');
        } else {
          const modal = getTopOpenModal();
          const scope = modal ?? document.body;
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          if (active && scope.contains(active) && active !== document.body) {
            active.click();
          } else {
            const hasBoard = Boolean(document.querySelector('[data-board-anchor="root"]'));
            const first = pickInitialFocus(getFocusableCandidates(scope, !modal && hasBoard), modal);
            first?.focus();
            if (first) playFocusTick();
          }
        }
      }

      // B / Circle -> Cancel / Back
      if (justPressed(1)) {
        setInputModality('gamepad');
        soundManager.unlock();
        const modal = getTopOpenModal();
        if (modal) {
          dispatchSyntheticKey('Escape');
        } else if (isGameBoardActive()) {
          dispatchSyntheticKey('Escape');
        } else {
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          if (
            active &&
            active.closest('header') &&
            document.querySelector('[data-board-anchor="root"]')
          ) {
            active.blur();
            playFocusTick();
          } else {
            window.history.back();
          }
        }
      }

      // X / Square -> Secondary in-game action (Rotate tile in Carcassonne / Skip)
      if (justPressed(2)) {
        setInputModality('gamepad');
        soundManager.unlock();
        if (isGameBoardActive()) {
          dispatchSyntheticKey('r');
          dispatchSyntheticKey(' ');
        }
      }

      // Y / Triangle -> Space (or jump focus to top header in game)
      if (justPressed(3)) {
        setInputModality('gamepad');
        soundManager.unlock();
        if (isGameBoardActive()) {
          dispatchSyntheticKey(' ');
        }
      }

      // LB / RB -> Quick Left / Right
      if (justPressed(4)) {
        triggerDirection('left', now);
      }
      if (justPressed(5)) {
        triggerDirection('right', now);
      }

      // Start / Options -> Toggle Menu / Settings
      if (justPressed(9)) {
        setInputModality('gamepad');
        soundManager.unlock();
        const modal = getTopOpenModal();
        if (modal) {
          dispatchSyntheticKey('Escape');
        } else {
          const menuBtn =
            document.querySelector<HTMLElement>('[data-reaction-target="menu-btn"]') ??
            document.querySelector<HTMLElement>('[data-platform-settings-btn="true"]');
          menuBtn?.click();
        }
      }

      lastButtons = pressed;
    }

    rafId = window.requestAnimationFrame(pollGamepads);
  };

  const ensureGamepadPolling = () => {
    if (rafId === null && hasConnectedGamepad()) {
      rafId = window.requestAnimationFrame(pollGamepads);
    }
  };

  const onGamepadConnected = () => ensureGamepadPolling();
  window.addEventListener('gamepadconnected', onGamepadConnected);
  ensureGamepadPolling();

  return () => {
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('gamepadconnected', onGamepadConnected);
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}
