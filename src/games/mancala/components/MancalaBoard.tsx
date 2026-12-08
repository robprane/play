import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { getPlatformColorMeta } from '../../../platform/colors';
import { SeededRNG } from '../../../platform/SeededRNG';
import { MancalaAnimStep, MancalaEngine, MancalaMovePreview } from '../engine/MancalaEngine';
import { useMancalaT } from '../i18n';

export interface MancalaBoardHandle {
  animateSteps: (
    steps: MancalaAnimStep[],
    callbacks: {
      onStoneLanded: (
        step: Extract<MancalaAnimStep, { type: 'MOVE_STONE' }>,
        index: number,
        liveScores: [number, number]
      ) => void;
      onRelayPause?: (pit: number) => void;
    },
    options?: { fast?: boolean }
  ) => Promise<boolean>;
  syncToPits: (pits: number[], reseedMarbles?: boolean) => void;
  cancelAnimations: () => void;
  getBoardElement: () => HTMLDivElement | null;
}

interface MancalaBoardProps {
  engine: MancalaEngine;
  marbleSeed: string;
  version: number;
  canInteract: boolean;
  showPreview: boolean;
  modalOpen?: boolean;
  onOrientationChange?: (isPortrait: boolean) => void;
  onSowPit: (pitIndex: number) => void;
  onHoverPreviewChange?: (preview: MancalaMovePreview | null) => void;
}

const PIT_AREA_CLASS: Record<number, string> = {
  0: 'mancala-area-house00',
  1: 'mancala-area-house01',
  2: 'mancala-area-house02',
  3: 'mancala-area-house03',
  4: 'mancala-area-house04',
  5: 'mancala-area-house05',
  6: 'mancala-area-store0',
  7: 'mancala-area-house10',
  8: 'mancala-area-house11',
  9: 'mancala-area-house12',
  10: 'mancala-area-house13',
  11: 'mancala-area-house14',
  12: 'mancala-area-house15',
  13: 'mancala-area-store1',
};

// DOM render order mirrors a.oreki.co/prod/mancala
const PIT_RENDER_ORDER = [13, 12, 11, 10, 9, 8, 7, 0, 1, 2, 3, 4, 5, 6];

function parseTranslate(el: HTMLElement): { x: number; y: number } | null {
  const match = el.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
  if (!match) return null;
  return { x: parseFloat(match[1]), y: parseFloat(match[2]) };
}

/**
 * Exact physics circle-packing + Web Animations FLIP solver adapted from a.oreki.co/prod/mancala.
 */
function runUpdatePitLayout(
  pit: HTMLDivElement,
  animate: boolean,
  incomingMarble: HTMLDivElement | null = null,
  incomingFirstRect: DOMRect | null = null,
  durationMs = 300
): Promise<void> {
  const marbles = Array.from(pit.querySelectorAll<HTMLDivElement>('.mancala-marble'));
  pit.dataset.count = String(marbles.length);

  if (marbles.length === 0) return Promise.resolve();

  const pitRect = pit.getBoundingClientRect();
  if (pitRect.width <= 0 || pitRect.height <= 0) return Promise.resolve();

  const firstMarbleWidth = marbles[0].getBoundingClientRect().width;
  const diameter = (firstMarbleWidth || 20) * 1.05;
  const rx = Math.max((pitRect.width / 2) * 0.7, 1);
  const ry = Math.max((pitRect.height / 2) * 0.7, 1);

  const FLUID_LIMIT = 15;
  const ACTIVE_TAIL = 4;
  const freezeThreshold = marbles.length - ACTIVE_TAIL;

  const firstRects = new Map<HTMLDivElement, DOMRect>();
  if (animate) {
    for (const m of marbles) {
      firstRects.set(
        m,
        m === incomingMarble && incomingFirstRect
          ? incomingFirstRect
          : m.getBoundingClientRect()
      );
    }
  }

  const positions = marbles.map((m, index) => {
    const parsed = parseTranslate(m);
    const isFixed = marbles.length > FLUID_LIMIT && index < freezeThreshold;
    let x = parsed ? parsed.x : (Math.random() - 0.5) * 10;
    let y = parsed ? parsed.y : (Math.random() - 0.5) * 10;

    // Gentle jostle for settled marbles when a new stone arrives
    if (incomingMarble && parsed && m !== incomingMarble) {
      x += (Math.random() - 0.5) * 3;
      y += (Math.random() - 0.5) * 3;
    }

    return { m, x, y, isFixed };
  });

  for (let step = 0; step < 100; step++) {
    for (let i = 0; i < positions.length; i++) {
      const p1 = positions[i];
      if (!p1.isFixed) {
        p1.x -= p1.x * 0.05;
        p1.y -= p1.y * 0.05;
      }

      for (let j = i + 1; j < positions.length; j++) {
        const p2 = positions[j];
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.1;

        if (dist < diameter) {
          const overlap = diameter - dist;
          const nx = dx / dist;
          const ny = dy / dist;

          if (!p1.isFixed && !p2.isFixed) {
            p1.x += nx * (overlap / 2);
            p1.y += ny * (overlap / 2);
            p2.x -= nx * (overlap / 2);
            p2.y -= ny * (overlap / 2);
          } else if (!p1.isFixed && p2.isFixed) {
            p1.x += nx * overlap;
            p1.y += ny * overlap;
          } else if (p1.isFixed && !p2.isFixed) {
            p2.x -= nx * overlap;
            p2.y -= ny * overlap;
          }
        }
      }

      if (!p1.isFixed) {
        const normalizedDist = Math.sqrt((p1.x / rx) ** 2 + (p1.y / ry) ** 2);
        if (normalizedDist > 1) {
          p1.x /= normalizedDist;
          p1.y /= normalizedDist;
        }
      }
    }
  }

  if (!animate) {
    for (const p of positions) {
      p.m.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
    return Promise.resolve();
  }

  const animations = positions.map((p) => {
    p.m.style.transform = `translate(${p.x}px, ${p.y}px)`;
    const lastRect = p.m.getBoundingClientRect();
    const firstRect = firstRects.get(p.m) ?? lastRect;
    const deltaX = firstRect.left - lastRect.left;
    const deltaY = firstRect.top - lastRect.top;

    if (typeof p.m.animate !== 'function') {
      return Promise.resolve();
    }

    const anim = p.m.animate(
      [
        { transform: `translate(${p.x + deltaX}px, ${p.y + deltaY}px)` },
        { transform: `translate(${p.x}px, ${p.y}px)` },
      ],
      {
        duration: durationMs,
        easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)',
      }
    );
    return anim.finished.catch(() => undefined);
  });

  return Promise.all(animations).then(() => undefined);
}

export const MancalaBoard = forwardRef<MancalaBoardHandle, MancalaBoardProps>(
  (
    {
      engine,
      marbleSeed,
      version,
      canInteract,
      showPreview,
      modalOpen = false,
      onOrientationChange,
      onSowPit,
      onHoverPreviewChange,
    },
    ref
  ) => {
    const { t } = useMancalaT();
    const stageRef = useRef<HTMLDivElement | null>(null);
    const boardRef = useRef<HTMLDivElement | null>(null);
    const pitRefs = useRef<(HTMLDivElement | null)[]>(Array(14).fill(null));
    const animTokenRef = useRef(0);
    const hueRngRef = useRef<{ baseHue: number; count: number }>({
      baseHue: 0,
      count: 0,
    });

    const [stageSize, setStageSize] = useState<{
      w: number;
      h: number;
      outerW: number;
      outerH: number;
    }>(() => {
      const initW = typeof window !== 'undefined' ? window.innerWidth : 960;
      const initH = typeof window !== 'undefined' ? Math.max(360, window.innerHeight - 140) : 640;
      return {
        w: Math.max(220, initW - 24),
        h: Math.max(220, initH - 80),
        outerW: initW,
        outerH: initH,
      };
    });

    const isPortrait = stageSize.outerH > stageSize.outerW * 1.05;

    const measureStage = useCallback(() => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cs = window.getComputedStyle(el);
      const pt = parseFloat(cs.paddingTop) || 0;
      const pb = parseFloat(cs.paddingBottom) || 0;
      const pl = parseFloat(cs.paddingLeft) || 0;
      const pr = parseFloat(cs.paddingRight) || 0;
      const innerW = Math.max(180, rect.width - pl - pr);
      const innerH = Math.max(180, rect.height - pt - pb);
      setStageSize((prev) =>
        Math.abs(prev.w - innerW) < 1 &&
        Math.abs(prev.h - innerH) < 1 &&
        Math.abs(prev.outerW - rect.width) < 1 &&
        Math.abs(prev.outerH - rect.height) < 1
          ? prev
          : { w: innerW, h: innerH, outerW: rect.width, outerH: rect.height }
      );
    }, []);

    useEffect(() => {
      const el = stageRef.current;
      if (!el || typeof ResizeObserver === 'undefined') return;
      measureStage();
      const ro = new ResizeObserver(measureStage);
      ro.observe(el);
      return () => ro.disconnect();
    }, [measureStage]);

    useLayoutEffect(() => {
      measureStage();
    }, [isPortrait, measureStage]);

    useEffect(() => {
      onOrientationChange?.(isPortrait);
    }, [isPortrait, onOrientationChange]);

    // Compute exact 4:1 / 1:4 neumorphic board dimensions inside padded stage area
    const { boardW, boardH } = useMemo(() => {
      const gap = 8;
      const availW = Math.max(220, stageSize.w);
      const availH = Math.max(220, stageSize.h - 64);
      if (!isPortrait) {
        const maxWByH = (availH - gap) * 4 + 7 * gap;
        const w = Math.max(260, Math.min(availW, maxWByH, 980));
        const h = (w - 7 * gap) / 4 + gap;
        return { boardW: Math.round(w), boardH: Math.round(h) };
      }
      const maxHByW = (availW - gap) * 4 + 7 * gap;
      const h = Math.max(260, Math.min(availH, maxHByW, 840));
      const w = (h - 7 * gap) / 4 + gap;
      return { boardW: Math.round(w), boardH: Math.round(h) };
    }, [stageSize.w, stageSize.h, isPortrait]);

    const createMarbleElement = useCallback((hueDeg: number): HTMLDivElement => {
      const m = document.createElement('div');
      m.className = 'mancala-marble';
      m.style.setProperty('--marble-hue', hueDeg.toFixed(2));
      m.style.transform = `translate(${(Math.random() - 0.5) * 10}px, ${(Math.random() - 0.5) * 10}px)`;
      return m;
    }, []);

    const cancelActiveAnimations = useCallback(() => {
      animTokenRef.current += 1;
      for (const pit of pitRefs.current) {
        if (!pit) continue;
        pit.style.zIndex = '';
        for (const m of pit.querySelectorAll<HTMLDivElement>('.mancala-marble')) {
          if (typeof m.getAnimations === 'function') {
            for (const anim of m.getAnimations()) {
              anim.cancel();
            }
          }
        }
      }
    }, []);

    const syncToPits = useCallback(
      (targetPits: number[], reseedMarbles = false) => {
        cancelActiveAnimations();
        if (reseedMarbles) {
          const rng = new SeededRNG(`${marbleSeed}:marbles`);
          hueRngRef.current = { baseHue: rng.nextFloat() * 360, count: 0 };
          for (let i = 0; i < 14; i++) {
            const pit = pitRefs.current[i];
            if (!pit) continue;
            pit.querySelectorAll('.mancala-marble').forEach((el) => el.remove());
            const targetCount = targetPits[i] ?? 0;
            for (let k = 0; k < targetCount; k++) {
              const hue = (hueRngRef.current.baseHue + rng.nextFloat() * 100) % 360;
              hueRngRef.current.count += 1;
              pit.appendChild(createMarbleElement(hue));
            }
            void runUpdatePitLayout(pit, false);
          }
          return;
        }

        // Non-reseed reconciliation (preserving existing marble elements where possible)
        const pool: HTMLDivElement[] = [];
        for (let i = 0; i < 14; i++) {
          const pit = pitRefs.current[i];
          if (!pit) continue;
          const existing = Array.from(pit.querySelectorAll<HTMLDivElement>('.mancala-marble'));
          const want = targetPits[i] ?? 0;
          if (existing.length > want) {
            for (let k = want; k < existing.length; k++) {
              existing[k].remove();
              pool.push(existing[k]);
            }
          }
        }
        for (let i = 0; i < 14; i++) {
          const pit = pitRefs.current[i];
          if (!pit) continue;
          const existing = Array.from(pit.querySelectorAll<HTMLDivElement>('.mancala-marble'));
          const want = targetPits[i] ?? 0;
          for (let k = existing.length; k < want; k++) {
            const recycled = pool.pop();
            if (recycled) {
              pit.appendChild(recycled);
            } else {
              const hue = (hueRngRef.current.baseHue + ((hueRngRef.current.count * 29) % 100)) % 360;
              hueRngRef.current.count += 1;
              pit.appendChild(createMarbleElement(hue));
            }
          }
          void runUpdatePitLayout(pit, false);
        }
      },
      [cancelActiveAnimations, createMarbleElement, marbleSeed]
    );

    const movePebble = useCallback(
      async (
        pebble: HTMLDivElement,
        targetPit: HTMLDivElement,
        durationMs: number
      ): Promise<void> => {
        const startPit = pebble.parentElement as HTMLDivElement | null;
        const firstRect = pebble.getBoundingClientRect();

        targetPit.appendChild(pebble);
        targetPit.style.zIndex = '100';

        if (startPit) {
          startPit.dataset.count = String(startPit.querySelectorAll('.mancala-marble').length);
        }

        try {
          await runUpdatePitLayout(targetPit, true, pebble, firstRect, durationMs);
        } finally {
          targetPit.style.zIndex = '';
        }

        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate([10 + (Math.random() - 0.5) * 4]);
          }
        } catch {
          // ignore vibration permission restrictions
        }
      },
      []
    );

    const animateSteps = useCallback(
      async (
        steps: MancalaAnimStep[],
        callbacks: {
          onStoneLanded: (
            step: Extract<MancalaAnimStep, { type: 'MOVE_STONE' }>,
            index: number,
            liveScores: [number, number]
          ) => void;
          onRelayPause?: (pit: number) => void;
        },
        options?: { fast?: boolean }
      ): Promise<boolean> => {
        const myToken = animTokenRef.current + 1;
        animTokenRef.current = myToken;

        const fast = Boolean(options?.fast);
        const totalMoves = steps.filter((s) => s.type === 'MOVE_STONE').length;
        const sowDurationMs = fast || totalMoves > 18 ? 190 : 300;
        let moveIdx = 0;

        for (const step of steps) {
          if (animTokenRef.current !== myToken) return false;

          if (step.type === 'RELAY_PAUSE') {
            callbacks.onRelayPause?.(step.pit);
            await new Promise<void>((resolve) => window.setTimeout(resolve, 140));
            continue;
          }

          const fromPitEl = pitRefs.current[step.fromPit];
          const toPitEl = pitRefs.current[step.toPit];
          if (!fromPitEl || !toPitEl) continue;

          const marblesInSource = Array.from(
            fromPitEl.querySelectorAll<HTMLDivElement>('.mancala-marble')
          );
          const marbleToMove = marblesInSource.pop();
          if (!marbleToMove) continue;

          if (marblesInSource.length > 0 && step.kind === 'sow') {
            void runUpdatePitLayout(fromPitEl, true, null, null, sowDurationMs);
          }

          const dur =
            step.kind === 'sweep'
              ? 145
              : step.kind === 'capture'
                ? 240
                : sowDurationMs;

          await movePebble(marbleToMove, toPitEl, dur);
          if (animTokenRef.current !== myToken) return false;

          const liveScore0 = pitRefs.current[6]?.querySelectorAll('.mancala-marble').length ?? 0;
          const liveScore1 = pitRefs.current[13]?.querySelectorAll('.mancala-marble').length ?? 0;
          callbacks.onStoneLanded(step, moveIdx, [liveScore0, liveScore1]);
          moveIdx += 1;
        }

        return animTokenRef.current === myToken;
      },
      [movePebble]
    );

    useImperativeHandle(
      ref,
      () => ({
        animateSteps,
        syncToPits,
        cancelAnimations: cancelActiveAnimations,
        getBoardElement: () => boardRef.current,
      }),
      [animateSteps, syncToPits, cancelActiveAnimations]
    );

    // Seed initial marbles cleanly before paint whenever marbleSeed changes
    useLayoutEffect(() => {
      syncToPits(engine.pits, true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [marbleSeed]);

    // Repack marbles cleanly on resize / portrait-landscape orientation swap (debounced 120ms)
    useEffect(() => {
      const timer = window.setTimeout(() => {
        for (const pit of pitRefs.current) {
          if (pit && pit.querySelectorAll('.mancala-marble').length > 0) {
            void runUpdatePitLayout(pit, false);
          }
        }
      }, 120);
      return () => window.clearTimeout(timer);
    }, [boardW, boardH, isPortrait]);

    const currentPlayer = engine.getCurrentPlayer();
    const activeColor = getPlatformColorMeta(currentPlayer.color);
    const p0Color = getPlatformColorMeta(engine.players[0]?.color ?? 2);
    const p1Color = getPlatformColorMeta(engine.players[1]?.color ?? 0);

    const [hoveredPit, setHoveredPit] = useState<number | null>(null);
    const [focusedSlot, setFocusedSlot] = useState<number>(0);
    const [keyboardActive, setKeyboardActive] = useState<boolean>(
      () =>
        typeof document !== 'undefined' &&
        (document.documentElement.dataset.inputModality === 'keyboard' ||
          document.documentElement.dataset.inputModality === 'gamepad')
    );

    const activeVisualPits = useMemo(() => {
      return currentPlayer.id === 0 ? [0, 1, 2, 3, 4, 5] : [12, 11, 10, 9, 8, 7];
    }, [currentPlayer.id]);

    useEffect(() => {
      if (!canInteract) {
        setHoveredPit(null);
        return;
      }
      if (
        typeof document !== 'undefined' &&
        (document.documentElement.dataset.inputModality === 'keyboard' ||
          document.documentElement.dataset.inputModality === 'gamepad')
      ) {
        setKeyboardActive(true);
      }
      setFocusedSlot((prev) => {
        const focusedPit = activeVisualPits[prev] ?? activeVisualPits[0];
        if (focusedPit !== undefined && engine.canSow(focusedPit, currentPlayer.id)) {
          return prev;
        }
        const firstLegal = activeVisualPits.findIndex((p) => engine.canSow(p, currentPlayer.id));
        return firstLegal !== -1 ? firstLegal : 0;
      });
    }, [canInteract, activeVisualPits, engine, currentPlayer.id, version]);

    useEffect(() => {
      if (!canInteract || modalOpen) return;
      const stepLegalSlot = (delta: 1 | -1) => {
        setFocusedSlot((prev) => {
          for (let step = 1; step <= 6; step++) {
            const nextIdx = (prev + delta * step + 6) % 6;
            const pit = activeVisualPits[nextIdx];
            if (pit !== undefined && engine.canSow(pit, currentPlayer.id)) {
              return nextIdx;
            }
          }
          return prev;
        });
      };

      const onKeyDown = (e: KeyboardEvent) => {
        const target = e.target instanceof Element ? e.target : null;
        if (target && (target.closest('header') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;

        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          setKeyboardActive(true);
          setHoveredPit(null);
          stepLegalSlot(-1);
        } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          setKeyboardActive(true);
          setHoveredPit(null);
          stepLegalSlot(1);
        } else if (e.key === 'Enter' || e.key === ' ') {
          const pit = activeVisualPits[focusedSlot];
          if (pit !== undefined && engine.canSow(pit, currentPlayer.id)) {
            e.preventDefault();
            onSowPit(pit);
          }
        } else if (e.key >= '1' && e.key <= '6') {
          const idx = Number(e.key) - 1;
          const pit = activeVisualPits[idx];
          setKeyboardActive(true);
          setHoveredPit(null);
          setFocusedSlot(idx);
          if (pit !== undefined && engine.canSow(pit, currentPlayer.id)) {
            e.preventDefault();
            onSowPit(pit);
          }
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [canInteract, modalOpen, activeVisualPits, focusedSlot, engine, currentPlayer.id, onSowPit]);

    const focusedPit = activeVisualPits[focusedSlot];
    const activePreviewPit =
      canInteract && hoveredPit !== null && engine.canSow(hoveredPit, currentPlayer.id)
        ? hoveredPit
        : canInteract &&
            keyboardActive &&
            hoveredPit === null &&
            focusedPit !== undefined &&
            engine.canSow(focusedPit, currentPlayer.id)
          ? focusedPit
          : null;

    const hoverPreview = useMemo(() => {
      if (activePreviewPit === null) return null;
      return engine.previewMove(activePreviewPit, currentPlayer.id);
    }, [activePreviewPit, engine, currentPlayer.id, version]);

    useEffect(() => {
      onHoverPreviewChange?.(hoverPreview);
    }, [hoverPreview, onHoverPreviewChange]);

    const previewVisitedSet = useMemo(() => {
      if (!showPreview || !hoverPreview) return new Set<number>();
      return new Set(hoverPreview.visitedPits);
    }, [showPreview, hoverPreview]);

    const p0Active = !engine.isGameOver() && currentPlayer.id === 0;
    const p1Active = !engine.isGameOver() && currentPlayer.id === 1;

    return (
      <div
        ref={stageRef}
        style={{
          paddingTop: isPortrait ? '1rem' : '0.75rem',
          paddingBottom: isPortrait
            ? 'calc(4rem + env(safe-area-inset-bottom, 0px))'
            : 'calc(3.5rem + env(safe-area-inset-bottom, 0px))',
          paddingLeft: '0.75rem',
          paddingRight: '0.75rem',
        }}
        className="relative z-0 isolate w-full h-full flex flex-col items-center justify-center gap-2 select-none"
      >
        {/* Top Side Ownership Label (Player 1) */}
        <div className="flex items-center justify-center gap-2 text-sm font-medium shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0"
            style={{ backgroundColor: p1Color.hex }}
          />
          <span className={p1Active ? 'game-text-primary' : 'game-text-muted'}>
            {engine.players[1]?.name}
          </span>
        </div>

        {/* Neumorphic Recessed Board */}
        <div
          ref={boardRef}
          data-reaction-target="mancala-board"
          className={`mancala-board ${isPortrait ? 'is-portrait' : ''}`}
          style={{ width: `${boardW}px`, height: `${boardH}px` }}
        >
          {PIT_RENDER_ORDER.map((pitIndex) => {
            const isStore = pitIndex === 6 || pitIndex === 13;
            const ownerId = pitIndex <= 6 ? 0 : 1;
            const playable = !isStore && canInteract && engine.canSow(pitIndex, currentPlayer.id);
            const visualIndex = !isStore ? activeVisualPits.indexOf(pitIndex) : -1;
            const isKeyboardFocused =
              canInteract && keyboardActive && hoveredPit === null && visualIndex === focusedSlot;
            const inPreviewPath = !isStore && showPreview && previewVisitedSet.has(pitIndex);
            const isPreviewLanding = showPreview && hoverPreview?.landingPit === pitIndex;
            const isPreviewCapture = showPreview && hoverPreview?.capturedPit === pitIndex;

            const slotNumber = ownerId === 0 ? pitIndex + 1 : 13 - pitIndex;
            const classNames = [
              'mancala-pit',
              'mancala-concave',
              PIT_AREA_CLASS[pitIndex],
              playable ? 'mancala-pit-playable' : '',
              playable && isKeyboardFocused ? 'mancala-pit-focused' : '',
              isPreviewCapture
                ? 'mancala-pit-preview-capture'
                : isPreviewLanding
                  ? 'mancala-pit-preview-land'
                  : inPreviewPath
                    ? 'mancala-pit-preview-path'
                    : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={pitIndex}
                ref={(el) => {
                  pitRefs.current[pitIndex] = el;
                }}
                className={classNames}
                style={{ '--pit-ring-color': activeColor.lightHex } as React.CSSProperties}
                role={playable ? 'button' : undefined}
                aria-label={
                  playable
                    ? t('game.pitLabel', {
                        pit: slotNumber,
                        stones: engine.pits[pitIndex],
                      })
                    : isStore
                      ? t('game.storeLabel', {
                          name: engine.players[ownerId]?.name || '',
                          stones: engine.pits[pitIndex],
                        })
                      : undefined
                }
                onMouseEnter={() => {
                  if (playable) {
                    setKeyboardActive(false);
                    setHoveredPit(pitIndex);
                    if (visualIndex !== -1) setFocusedSlot(visualIndex);
                  }
                }}
                onMouseLeave={() => {
                  setHoveredPit((prev) => (prev === pitIndex ? null : prev));
                }}
                onClick={(e) => {
                  if (!playable) return;
                  e.stopPropagation();
                  onSowPit(pitIndex);
                }}
              />
            );
          })}
        </div>

        {/* Bottom Side Ownership Label (Player 0) */}
        <div className="flex items-center justify-center gap-2 text-sm font-medium shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0"
            style={{ backgroundColor: p0Color.hex }}
          />
          <span className={p0Active ? 'game-text-primary' : 'game-text-muted'}>
            {engine.players[0]?.name}
          </span>
        </div>
      </div>
    );
  }
);

MancalaBoard.displayName = 'MancalaBoard';
