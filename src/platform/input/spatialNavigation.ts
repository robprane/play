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

function isBoardInteractive(): boolean {
  if (typeof document === 'undefined') return false;
  const boardRoot = document.querySelector<HTMLElement>('[data-board-anchor="root"]');
  if (!boardRoot || !isElementVisible(boardRoot)) return false;
  return boardRoot.getAttribute('data-board-interactive') !== 'false';
}

function isGameBoardActive(): boolean {
  if (typeof document === 'undefined') return false;
  if (getTopOpenModal()) return false;
  if (!isBoardInteractive()) return false;
  const modality = document.documentElement.dataset.inputModality;
  const active = document.activeElement;
  if (
    (modality === 'keyboard' || modality === 'gamepad') &&
    active instanceof HTMLElement &&
    active.closest('header')
  ) {
    return false;
  }
  return true;
}

function getFocusableCandidates(scope: HTMLElement, excludeBoard: boolean): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if ((el as HTMLButtonElement).disabled) return false;
    if (el.getAttribute('aria-disabled') === 'true') return false;
    if (el.closest('[data-spatial-nav="ignore"]')) return false;
    if (excludeBoard && el.closest('[data-board-anchor="root"]')) return false;
    return isElementVisible(el);
  });
}

function pickInitialFocus(
  candidates: HTMLElement[],
  modal: HTMLElement | null
): HTMLElement | undefined {
  if (candidates.length === 0) return undefined;
  const primary = candidates.find((el) => el.getAttribute('data-autofocus') === 'primary');
  if (primary) return primary;
  const card = candidates.find((el) => el.getAttribute('data-autofocus') === 'card');
  if (card) return card;
  const preferred = candidates.find((el) => el.getAttribute('data-autofocus') === 'true');
  if (preferred) return preferred;
  if (!modal) {
    const mainNonBack = candidates.find(
      (el) => Boolean(el.closest('main')) && el.getAttribute('data-nav-back') !== 'true'
    );
    if (mainNonBack) return mainNonBack;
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

  let bestAligned: HTMLElement | null = null;
  let bestAlignedScore = Infinity;
  let bestCone: HTMLElement | null = null;
  let bestConeScore = Infinity;

  for (const cand of candidates) {
    if (cand === current) continue;
    const b = cand.getBoundingClientRect();
    const bx = (b.left + b.right) / 2;
    const by = (b.top + b.bottom) / 2;

    if (dir === 'right' || dir === 'left') {
      const isRight = dir === 'right';
      const ahead = isRight
        ? b.left >= a.left + 8 && bx > ax + 4 && b.right > a.right + 4
        : b.right <= a.right - 8 && bx < ax - 4 && b.left < a.left - 4;
      if (!ahead) continue;

      const vOverlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      const edgeGap = isRight ? Math.max(0, b.left - a.right) : Math.max(0, a.left - b.right);
      const dy = Math.abs(by - ay);
      const dx = Math.abs(bx - ax);

      if (vOverlap >= -6) {
        const score = edgeGap + dy * 0.45;
        if (score < bestAlignedScore) {
          bestAlignedScore = score;
          bestAligned = cand;
        }
      } else if ((isRight ? b.left >= a.right - 12 : b.right <= a.left + 12) && dx >= dy * 0.65) {
        const score = edgeGap * 1.2 + dy * 3.0 + dx * 0.25;
        if (score < bestConeScore) {
          bestConeScore = score;
          bestCone = cand;
        }
      }
    } else {
      const isDown = dir === 'down';
      const ahead = isDown
        ? b.top >= a.top + 8 && by > ay + 4 && b.bottom > a.bottom + 4
        : b.bottom <= a.bottom - 8 && by < ay - 4 && b.top < a.top - 4;
      if (!ahead) continue;

      const hOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const edgeGap = isDown ? Math.max(0, b.top - a.bottom) : Math.max(0, a.top - b.bottom);
      const dx = Math.abs(bx - ax);
      const dy = Math.abs(by - ay);

      if (hOverlap >= -6) {
        const score = edgeGap + dx * 0.45;
        if (score < bestAlignedScore) {
          bestAlignedScore = score;
          bestAligned = cand;
        }
      } else if ((isDown ? b.top >= a.bottom - 12 : b.bottom <= a.top + 12) && dy >= dx * 0.65) {
        const score = edgeGap * 1.2 + dx * 3.0 + dy * 0.25;
        if (score < bestConeScore) {
          bestConeScore = score;
          bestCone = cand;
        }
      }
    }
  }

  return bestAligned ?? bestCone;
}

function openGameMenu(): boolean {
  if (typeof document === 'undefined') return false;
  const menuBtn = document.querySelector<HTMLElement>('[data-reaction-target="menu-btn"]');
  if (menuBtn && !(menuBtn as HTMLButtonElement).disabled && isElementVisible(menuBtn)) {
    menuBtn.click();
    return true;
  }
  return false;
}

export function blurHeaderIfBoardActive(): void {
  if (typeof document === 'undefined') return;
  if (!getTopOpenModal() && isBoardInteractive()) {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.closest('header')) {
      active.blur();
    }
  }
}

function triggerExitInspectBoard(): boolean {
  if (typeof document === 'undefined') return false;
  const btn = document.querySelector<HTMLElement>('[data-match-results-btn="true"]');
  if (btn && !(btn as HTMLButtonElement).disabled && isElementVisible(btn)) {
    btn.click();
    return true;
  }
  return false;
}

function triggerNavigateBack(): boolean {
  if (typeof document === 'undefined') return false;
  const backBtn = Array.from(
    document.querySelectorAll<HTMLElement>('[data-nav-back="true"]')
  ).find((el) => !(el as HTMLButtonElement).disabled && isElementVisible(el));
  if (backBtn) {
    backBtn.click();
    return true;
  }
  return false;
}

function isTextEditable(el: HTMLElement | null): boolean {
  if (!el) return false;
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable;
}

function findScrollableInModal(modal: HTMLElement): HTMLElement | null {
  const marked = modal.querySelector<HTMLElement>(
    '[data-modal-scroll="true"], [data-reaction-scroll-clip="true"]'
  );
  if (marked && marked.scrollHeight > marked.clientHeight + 6) {
    return marked;
  }
  const all = [modal, ...Array.from(modal.querySelectorAll<HTMLElement>('*'))];
  for (const el of all) {
    if (el.scrollHeight <= el.clientHeight + 6) continue;
    const st = window.getComputedStyle(el);
    if (st.overflowY === 'auto' || st.overflowY === 'scroll') {
      return el;
    }
  }
  return null;
}

function scrollModalBy(modal: HTMLElement, deltaY: number): boolean {
  const scroller = findScrollableInModal(modal);
  if (!scroller) return false;
  const maxScroll = scroller.scrollHeight - scroller.clientHeight;
  if (deltaY > 0 && scroller.scrollTop >= maxScroll - 2) return false;
  if (deltaY < 0 && scroller.scrollTop <= 2) return false;
  scroller.scrollBy({ top: deltaY, behavior: 'smooth' });
  return true;
}

/**
 * Ensures keyboard/gamepad focus lands immediately on the default action or first card
 * after a screen or modal transition, preserving pointer behavior untouched.
 */
export function focusInitialElementIfKeyboardOrGamepad(): boolean {
  if (typeof document === 'undefined') return false;
  const modality = document.documentElement.dataset.inputModality;
  if (modality !== 'keyboard' && modality !== 'gamepad') return false;

  const modal = getTopOpenModal();
  const boardInteractive = isBoardInteractive();
  if (!modal && boardInteractive) return false;

  const scope = modal ?? document.body;
  const candidates = getFocusableCandidates(scope, !modal && boardInteractive);
  if (candidates.length === 0) return false;

  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (active && scope.contains(active) && candidates.includes(active)) {
    return true;
  }

  const target = pickInitialFocus(candidates, modal);
  if (!target) return false;

  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  return true;
}

function moveSpatialFocus(dir: NavDir, modality: InputModality): boolean {
  setInputModality(modality);
  const modal = getTopOpenModal();
  const scope = modal ?? document.body;
  const boardInteractive = isBoardInteractive();
  const candidates = getFocusableCandidates(scope, !modal && boardInteractive);
  if (candidates.length === 0) {
    if (modal && (dir === 'up' || dir === 'down')) {
      return scrollModalBy(modal, dir === 'down' ? 180 : -180);
    }
    return false;
  }

  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!active || !scope.contains(active) || !candidates.includes(active)) {
    const first = pickInitialFocus(candidates, modal);
    if (!first) return false;
    first.focus();
    first.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    playFocusTick();
    return true;
  }

  // Allow Down arrow from in-game top header to return control back to an interactive board
  if (!modal && boardInteractive && dir === 'down' && active.closest('header')) {
    const inMain = candidates.find((el) => Boolean(el.closest('main')));
    if (!inMain) {
      active.blur();
      playFocusTick();
      return true;
    }
  }

  const neighbor = findSpatialNeighbor(active, candidates, dir);
  if (!neighbor) {
    if (modal && (dir === 'up' || dir === 'down')) {
      return scrollModalBy(modal, dir === 'down' ? 180 : -180);
    }
    return false;
  }

  neighbor.focus();
  neighbor.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  playFocusTick();
  return true;
}

function dispatchSyntheticKey(key: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  const ev = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  const target =
    document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
  return target.dispatchEvent(ev);
}

/**
 * Installs global 2D arrow-key spatial navigation across menus/modals
 * plus Gamepad API D-pad/stick/button support across both UI chrome and game boards.
 */
export function installSpatialAndGamepadNavigation(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => { };
  }

  const onPointerDown = () => {
    setInputModality('pointer');
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;

    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const inTextInput = isTextEditable(active);

    if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') {
      if (!inTextInput) {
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
        if (active && active.closest('header')) {
          active.blur();
        }
        setInputModality('keyboard');
        return;
      }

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

    // PageUp / PageDown inside modals scrolls body smoothly
    if (e.key === 'PageDown' || e.key === 'PageUp') {
      const modal = getTopOpenModal();
      if (modal) {
        e.preventDefault();
        e.stopPropagation();
        scrollModalBy(modal, e.key === 'PageDown' ? 320 : -320);
        return;
      }
    }

    // X key -> Confirm active element or trigger board confirm
    if (e.code === 'KeyX' && !inTextInput) {
      const boardActive = isGameBoardActive();
      setInputModality('keyboard');
      e.preventDefault();
      e.stopPropagation();
      if (boardActive) {
        if (active && active.closest('header')) {
          active.blur();
        }
        dispatchSyntheticKey('Enter');
        return;
      }
      const modal = getTopOpenModal();
      const scope = modal ?? document.body;
      const boardInteractive = isBoardInteractive();
      const candidates = getFocusableCandidates(scope, !modal && boardInteractive);
      if (active && scope.contains(active) && active !== document.body && candidates.includes(active)) {
        active.click();
      } else {
        const first = pickInitialFocus(candidates, modal);
        if (first) {
          first.focus();
          first.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
          playFocusTick();
        }
      }
      return;
    }

    // Z / Escape -> Cancel in game or Back in menus (modals handled by dialogBackStack)
    if (isGameBoardActive()) {
      if (e.code === 'KeyZ' && !inTextInput) {
        if (e.repeat) {
          e.preventDefault();
          return;
        }
        if (active && active.closest('header')) {
          active.blur();
        }
        setInputModality('keyboard');
        e.preventDefault();
        e.stopPropagation();
        const uncancelled = dispatchSyntheticKey('Escape');
        if (uncancelled) {
          openGameMenu();
        }
        return;
      }
      if (e.key === 'Escape' && e.isTrusted) {
        if (e.repeat) {
          e.preventDefault();
          return;
        }
        if (active && active.closest('header')) {
          active.blur();
        }
        setInputModality('keyboard');
        // Wait a macrotask so the entire keydown dispatch (including dialogBackStack) completes first
        window.setTimeout(() => {
          if (!e.defaultPrevented && !getTopOpenModal() && isGameBoardActive()) {
            openGameMenu();
          }
        }, 0);
      }
      return;
    }

    if ((e.key === 'Escape' || e.code === 'KeyZ') && !getTopOpenModal()) {
      if (e.repeat) {
        e.preventDefault();
        return;
      }
      if (inTextInput) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          active?.blur();
        }
        return;
      }
      setInputModality('keyboard');
      if (active && active.closest('header') && isBoardInteractive()) {
        e.preventDefault();
        e.stopPropagation();
        active.blur();
        openGameMenu();
        return;
      }
      if (triggerExitInspectBoard() || triggerNavigateBack() || openGameMenu()) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    if (e.key === 'Backspace' && !isGameBoardActive()) {
      if (inTextInput) return;
      e.preventDefault();
      e.stopPropagation();
      const modal = getTopOpenModal();
      if (modal) {
        dispatchSyntheticKey('Escape');
      } else if (!triggerExitInspectBoard()) {
        triggerNavigateBack();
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
            const boardInteractive = isBoardInteractive();
            const first = pickInitialFocus(
              getFocusableCandidates(scope, !modal && boardInteractive),
              modal
            );
            first?.focus();
            if (first) playFocusTick();
          }
        }
      }

      // Right Stick Y -> smooth scroll open modal (e.g. RulesModal)
      const modalForStick = getTopOpenModal();
      const rY = pad.axes[3] ?? 0;
      if (modalForStick && Math.abs(rY) > 0.35) {
        const scroller = findScrollableInModal(modalForStick);
        scroller?.scrollBy({ top: rY * 14 });
      }

      // B / Circle -> Cancel / Back (or open game pause menu if nothing to cancel)
      if (justPressed(1)) {
        setInputModality('gamepad');
        soundManager.unlock();
        const modal = getTopOpenModal();
        if (modal) {
          dispatchSyntheticKey('Escape');
        } else if (isGameBoardActive()) {
          const uncancelled = dispatchSyntheticKey('Escape');
          if (uncancelled) {
            openGameMenu();
          }
        } else {
          const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          if (active && active.closest('header') && isBoardInteractive()) {
            active.blur();
            openGameMenu();
          } else if (!triggerExitInspectBoard() && !triggerNavigateBack()) {
            openGameMenu();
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
