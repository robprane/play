import { useEffect, useRef } from 'react';
import {
  blurHeaderIfBoardActive,
  focusInitialElementIfKeyboardOrGamepad,
} from './input/spatialNavigation';
import {
  playDialogClose,
  playDialogOpen,
  suppressDialogCloseSound,
  wasDialogOpenedRecently,
} from './uiAudio';

interface DialogEntry {
  id: number;
  onClose: () => void;
  closeOnEscapeInInput?: boolean;
}

const stack: DialogEntry[] = [];
let nextId = 1;
let guardActive = false;
let pendingProgrammaticBacks = 0;
let cleanupTimer: number | null = null;
let escapeListenerBound = false;

function isCurrentStateDialogGuard(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window.history.state as { __playDialogGuard?: boolean } | null)?.__playDialogGuard
  );
}

function pushGuard(): void {
  if (typeof window === 'undefined' || guardActive) return;
  try {
    window.history.pushState(
      { playGuard: 'dialog', __playDialogGuard: true },
      '',
      window.location.href
    );
    guardActive = true;
  } catch {
    // ignore history restriction errors
  }
}

function ensureEscapeListener(): void {
  if (typeof window === 'undefined' || escapeListenerBound) return;
  escapeListenerBound = true;
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || stack.length === 0) return;
    const isEsc = e.key === 'Escape';
    const isZ = e.code === 'KeyZ';
    if (!isEsc && !isZ) return;

    const top = stack[stack.length - 1];
    const target = e.target instanceof HTMLElement ? e.target : null;
    const inInput = Boolean(
      target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
    );
    if (inInput && (!isEsc || !top.closeOnEscapeInInput)) {
      return;
    }
    e.preventDefault();
    top.onClose();
  });
}

function unregisterDialogBack(id: number): void {
  const idx = stack.findIndex((entry) => entry.id === id);
  if (idx === -1) return;
  stack.splice(idx, 1);

  if (stack.length === 0 && guardActive && typeof window !== 'undefined') {
    if (cleanupTimer !== null) {
      window.clearTimeout(cleanupTimer);
    }
    // Defer via setTimeout(0) so modal-to-modal transitions preserve the guard seamlessly
    cleanupTimer = window.setTimeout(() => {
      cleanupTimer = null;
      if (stack.length > 0 || !guardActive) return;
      guardActive = false;
      if (isCurrentStateDialogGuard()) {
        pendingProgrammaticBacks += 1;
        window.history.back();
      }
    }, 0);
  }

  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      if (!wasDialogOpenedRecently(45)) {
        playDialogClose();
      }
    }, 20);
    window.requestAnimationFrame(() => {
      blurHeaderIfBoardActive();
      focusInitialElementIfKeyboardOrGamepad();
    });
  } else {
    playDialogClose();
  }
}

export function registerDialogBack(
  onClose: () => void,
  options?: { closeOnEscapeInInput?: boolean }
): () => void {
  ensureEscapeListener();
  if (typeof window !== 'undefined' && cleanupTimer !== null) {
    window.clearTimeout(cleanupTimer);
    cleanupTimer = null;
  }

  const id = nextId++;
  stack.push({
    id,
    onClose,
    closeOnEscapeInInput: options?.closeOnEscapeInInput,
  });

  playDialogOpen();

  if (typeof window !== 'undefined') {
    window.requestAnimationFrame(() => {
      blurHeaderIfBoardActive();
      focusInitialElementIfKeyboardOrGamepad();
    });
  }

  if (!guardActive && pendingProgrammaticBacks === 0) {
    pushGuard();
  }

  return () => unregisterDialogBack(id);
}

/**
 * Invoked at the top of App.tsx's `popstate` handler.
 * Returns true if the popstate was consumed by dialog stack bookkeeping or closed a dialog.
 */
export function handleDialogPopState(): boolean {
  if (pendingProgrammaticBacks > 0) {
    pendingProgrammaticBacks -= 1;
    if (pendingProgrammaticBacks === 0 && stack.length > 0 && !guardActive) {
      pushGuard();
    }
    return true;
  }

  if (stack.length > 0) {
    if (typeof window !== 'undefined' && cleanupTimer !== null) {
      window.clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
    guardActive = false;
    const top = stack.pop()!;
    if (stack.length > 0) {
      // Re-arm guard immediately for any remaining underlying nested dialogs
      pushGuard();
    }
    top.onClose();
    return true;
  }

  return false;
}

/**
 * Called before forward history transitions (navigateScreen / pushGameHistoryEntry)
 * so an active dialog guard entry is overwritten cleanly rather than left behind.
 */
export function consumeDialogGuardForNavigation(): boolean {
  if (typeof window !== 'undefined' && cleanupTimer !== null) {
    window.clearTimeout(cleanupTimer);
    cleanupTimer = null;
  }
  suppressDialogCloseSound(180);
  const replacingGuard = isCurrentStateDialogGuard();
  guardActive = false;
  return replacingGuard;
}

export function useDialogBackHandler(
  isOpen: boolean,
  onClose: () => void,
  options?: { closeOnEscapeInInput?: boolean }
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeOnEscapeInInput = Boolean(options?.closeOnEscapeInInput);

  useEffect(() => {
    if (!isOpen) return;
    return registerDialogBack(() => onCloseRef.current(), { closeOnEscapeInInput });
  }, [isOpen, closeOnEscapeInInput]);
}
