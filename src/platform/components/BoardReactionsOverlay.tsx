import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, BookOpen, MessageCircle, Send, X } from 'lucide-react';
import { useDialogBackHandler } from '../dialogBackStack';
import { PlatformMessageKey, useI18n } from '../i18n';
import { BoardReaction, ReactionAnchor } from '../types';

export const OPEN_REACTION_EVENT = 'play:open-reaction-at';

export interface ReactionRectBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ReactionScreenPoint {
  x: number;
  y: number;
  visible?: boolean;
  viaFallback?: boolean;
  fallbackEl?: HTMLElement | null;
  bounds?: ReactionRectBounds;
}

export function getReactionDurationMs(
  reaction: Pick<BoardReaction, 'kind' | 'content'>
): number {
  if (reaction.kind === 'emoji') return 5000;
  const len = reaction.content.trim().length;
  return Math.min(10000, Math.max(5000, 5000 + Math.max(0, len - 8) * 85));
}

function projectPointToBounds(
  rawX: number,
  rawY: number,
  vw: number,
  vh: number,
  customBounds?: ReactionRectBounds
): {
  x: number;
  y: number;
  innerTransform: string;
  offscreen: boolean;
  angleDeg: number;
  flipX: boolean;
  flipY: boolean;
} {
  const baseLeft = 12;
  const baseTop = 58;
  const baseRight = Math.max(baseLeft + 20, vw - 12);
  const baseBottom = Math.max(baseTop + 20, vh - 12);

  const bounds: ReactionRectBounds = customBounds
    ? {
        left: Math.max(baseLeft, customBounds.left),
        top: Math.max(baseTop, customBounds.top),
        right: Math.max(baseLeft + 20, Math.min(baseRight, customBounds.right)),
        bottom: Math.max(baseTop + 20, Math.min(baseBottom, customBounds.bottom)),
      }
    : { left: baseLeft, top: baseTop, right: baseRight, bottom: baseBottom };

  const isOffscreen =
    rawX < bounds.left ||
    rawX > bounds.right ||
    rawY < bounds.top ||
    rawY > bounds.bottom;

  if (!isOffscreen) {
    const x = Math.max(16, Math.min(vw - 16, rawX));
    const y = Math.max(bounds.top, Math.min(vh - 16, rawY));
    const flipX = x > vw - 245;
    const flipY = y < 115;
    const tx = flipX ? 'calc(-100% + 20px)' : '-20px';
    const ty = flipY ? '10px' : 'calc(-100% - 8px)';
    return {
      x,
      y,
      innerTransform: `translate(${tx}, ${ty})`,
      offscreen: false,
      angleDeg: 0,
      flipX,
      flipY,
    };
  }

  const edgeX = Math.max(bounds.left, Math.min(bounds.right, rawX));
  const edgeY = Math.max(bounds.top, Math.min(bounds.bottom, rawY));
  const dx = rawX - edgeX;
  const dy = rawY - edgeY;
  const angleDeg = dx === 0 && dy === 0 ? 0 : (Math.atan2(dy, dx) * 180) / Math.PI;

  const tx = edgeX <= bounds.left + 80 ? '0%' : edgeX >= bounds.right - 80 ? '-100%' : '-50%';
  const ty = edgeY <= bounds.top + 60 ? '0%' : edgeY >= bounds.bottom - 60 ? '-100%' : '-50%';

  return {
    x: edgeX,
    y: edgeY,
    innerTransform: `translate(${tx}, ${ty})`,
    offscreen: true,
    angleDeg,
    flipX: false,
    flipY: false,
  };
}

export function resolveDomReactionAnchor(
  clientX: number,
  clientY: number,
  containerRect: DOMRect
): ReactionAnchor {
  if (typeof document !== 'undefined' && typeof document.elementsFromPoint === 'function') {
    const stack = document.elementsFromPoint(clientX, clientY);
    for (const el of stack) {
      if (el.closest('[data-reaction-overlay="true"]')) continue;
      const targetEl = el.closest('[data-reaction-target]') as HTMLElement | null;
      const targetId = targetEl?.getAttribute('data-reaction-target');
      if (targetEl && targetId) {
        const tRect = targetEl.getBoundingClientRect();
        const nx = Math.max(0.04, Math.min(0.96, (clientX - tRect.left) / Math.max(1, tRect.width)));
        const ny = Math.max(0.04, Math.min(0.96, (clientY - tRect.top) / Math.max(1, tRect.height)));
        const fallbackTargetId =
          targetEl.closest('[data-reaction-fallback-target]')?.getAttribute(
            'data-reaction-fallback-target'
          ) || undefined;
        const rawContext = targetEl
          .closest('[data-reaction-context]')
          ?.getAttribute('data-reaction-context');
        const contextKey = rawContext === 'rules' ? 'rules' : undefined;
        return {
          scope: 'lobby-card',
          targetId,
          ...(fallbackTargetId ? { fallbackTargetId } : {}),
          ...(contextKey ? { contextKey } : {}),
          x: nx,
          y: ny,
        };
      }
    }
  }
  const nx = Math.max(0.05, Math.min(0.95, (clientX - containerRect.left) / Math.max(1, containerRect.width)));
  const ny = Math.max(0.05, Math.min(0.95, (clientY - containerRect.top) / Math.max(1, containerRect.height)));
  return { scope: 'board-normalized', x: nx, y: ny };
}

function findReactionTargetElement(targetId: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return document.querySelector(`[data-reaction-target="${CSS.escape(targetId)}"]`) as HTMLElement | null;
  }
  const all = document.querySelectorAll('[data-reaction-target]');
  for (const el of all) {
    if (el.getAttribute('data-reaction-target') === targetId) {
      return el as HTMLElement;
    }
  }
  return null;
}

function findFallbackTargetElement(fallbackList: string | undefined): HTMLElement | null {
  if (!fallbackList) return null;
  const ids = fallbackList
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const id of ids) {
    const el = findReactionTargetElement(id);
    if (el) return el;
  }
  return null;
}

interface BoardReactionsOverlayProps {
  reactions: BoardReaction[];
  resolveAnchorPosition?: (
    anchor: ReactionAnchor,
    containerRect: DOMRect
  ) => ReactionScreenPoint | null;
  onSubmitReaction: (
    kind: 'emoji' | 'phrase' | 'text',
    content: string,
    anchor: ReactionAnchor
  ) => void;
  defaultScope: 'board-normalized' | 'board-world';
  externalPickerRequest?: {
    anchor: ReactionAnchor;
    screenPos: { x: number; y: number };
    clientPos?: { x: number; y: number };
    nonce: number;
  } | null;
  /** Controlled pick-mode toggle (used in online room banner so only one React button exists) */
  externalPickMode?: boolean;
  onExternalPickModeChange?: (active: boolean) => void;
  screenToAnchor?: (
    clientX: number,
    clientY: number,
    containerRect: DOMRect
  ) => ReactionAnchor | null;
  onNavigateReaction?: (reaction: BoardReaction) => boolean | void;
  hideTriggerButton?: boolean;
  triggerBottomOffset?: string;
}

const PRESET_EMOJIS = ['👏', '🔥', '😱', '🤔', '😂', '👍', '💀', '🏰'];
const PRESET_PHRASE_KEYS: PlatformMessageKey[] = [
  'reactions.phrase.0',
  'reactions.phrase.1',
  'reactions.phrase.2',
  'reactions.phrase.3',
  'reactions.phrase.4',
  'reactions.phrase.5',
];

export const BoardReactionsOverlay: React.FC<BoardReactionsOverlayProps> = ({
  reactions,
  resolveAnchorPosition,
  onSubmitReaction,
  externalPickerRequest = null,
  externalPickMode,
  onExternalPickModeChange,
  screenToAnchor,
  onNavigateReaction,
  hideTriggerButton = false,
  triggerBottomOffset = 'calc(0.85rem + env(safe-area-inset-bottom, 0px))',
}) => {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [internalPickMode, setInternalPickMode] = useState(false);
  const pickMode = externalPickMode !== undefined ? externalPickMode : internalPickMode;

  const setPickMode = (next: boolean) => {
    setInternalPickMode(next);
    onExternalPickModeChange?.(next);
  };

  const [pickerState, setPickerState] = useState<{
    anchor: ReactionAnchor;
    clientPos: { x: number; y: number };
  } | null>(null);
  const [customText, setCustomText] = useState('');

  useDialogBackHandler(pickMode, () => setPickMode(false));
  useDialogBackHandler(
    pickerState !== null,
    () => {
      setPickerState(null);
      setCustomText('');
    },
    { closeOnEscapeInInput: true }
  );
  const pickerOpenedAtRef = useRef(0);
  const bubbleNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const innerOffsetNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const cardNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const tailNodesRef = useRef<Map<string, HTMLSpanElement>>(new Map());
  const arrowWrapNodesRef = useRef<Map<string, HTMLSpanElement>>(new Map());
  const arrowIconNodesRef = useRef<Map<string, SVGSVGElement>>(new Map());
  const badgeNodesRef = useRef<Map<string, HTMLSpanElement>>(new Map());
  const pingedElementsRef = useRef<Set<HTMLElement>>(new Set());
  const focusTimerRef = useRef<number | null>(null);
  const focusRetryTimerRef = useRef<number | null>(null);
  const focusedElRef = useRef<HTMLElement | null>(null);
  const reactionsRef = useRef(reactions);
  reactionsRef.current = reactions;
  const resolveAnchorRef = useRef(resolveAnchorPosition);
  resolveAnchorRef.current = resolveAnchorPosition;

  const clearFocusPulse = useCallback(() => {
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
    if (focusRetryTimerRef.current !== null) {
      window.clearTimeout(focusRetryTimerRef.current);
      focusRetryTimerRef.current = null;
    }
    if (focusedElRef.current) {
      focusedElRef.current.removeAttribute('data-reaction-focus');
      focusedElRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearFocusPulse();
  }, [clearFocusPulse]);

  const pulseFocusElement = useCallback(
    (el: HTMLElement) => {
      clearFocusPulse();
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      el.setAttribute('data-reaction-focus', 'true');
      focusedElRef.current = el;
      focusTimerRef.current = window.setTimeout(() => {
        el.removeAttribute('data-reaction-focus');
        if (focusedElRef.current === el) {
          focusedElRef.current = null;
        }
        focusTimerRef.current = null;
      }, 1400);
    },
    [clearFocusPulse]
  );

  const scrollToTargetWithRetry = useCallback(
    (targetId: string, maxAttempts = 12) => {
      let attempt = 0;
      const tryFind = () => {
        const el = findReactionTargetElement(targetId);
        if (el) {
          pulseFocusElement(el);
          return;
        }
        attempt += 1;
        if (attempt < maxAttempts) {
          focusRetryTimerRef.current = window.setTimeout(tryFind, 45);
        }
      };
      tryFind();
    },
    [pulseFocusElement]
  );

  const handleBubbleClick = useCallback(
    (reaction: BoardReaction) => {
      const handled = onNavigateReaction?.(reaction);
      if (handled === true) {
        if (reaction.anchor.scope === 'lobby-card') {
          scrollToTargetWithRetry(reaction.anchor.targetId);
        }
        return;
      }

      if (reaction.anchor.scope === 'lobby-card') {
        const target = findReactionTargetElement(reaction.anchor.targetId);
        if (target) {
          pulseFocusElement(target);
          return;
        }
        const fallbackEl = findFallbackTargetElement(reaction.anchor.fallbackTargetId);
        if (fallbackEl) {
          if (
            reaction.anchor.contextKey === 'rules' &&
            fallbackEl.getAttribute('data-reaction-target') === 'rules-btn'
          ) {
            fallbackEl.click();
            scrollToTargetWithRetry(reaction.anchor.targetId);
          } else {
            pulseFocusElement(fallbackEl);
          }
        }
      }
    },
    [onNavigateReaction, pulseFocusElement, scrollToTargetWithRetry]
  );

  const computeViewportPoint = useCallback(
    (reaction: BoardReaction, rect: DOMRect): ReactionScreenPoint | null => {
      if (resolveAnchorRef.current) {
        const custom = resolveAnchorRef.current(reaction.anchor, rect);
        if (custom) {
          return {
            x: rect.left + custom.x,
            y: rect.top + custom.y,
            visible: custom.visible,
            viaFallback: false,
            bounds: custom.bounds,
          };
        }
      }
      if (reaction.anchor.scope === 'lobby-card') {
        const target = findReactionTargetElement(reaction.anchor.targetId);
        if (target) {
          const tRect = target.getBoundingClientRect();
          const vx = tRect.left + reaction.anchor.x * tRect.width;
          const vy = tRect.top + reaction.anchor.y * tRect.height;
          const clipEl = target.closest('[data-reaction-scroll-clip="true"]');
          if (clipEl) {
            const cRect = clipEl.getBoundingClientRect();
            return {
              x: vx,
              y: vy,
              visible: true,
              viaFallback: false,
              bounds: {
                left: cRect.left + 12,
                top: cRect.top + 12,
                right: cRect.right - 12,
                bottom: cRect.bottom - 12,
              },
            };
          }
          return { x: vx, y: vy, visible: true, viaFallback: false };
        }

        const fallbackEl = findFallbackTargetElement(reaction.anchor.fallbackTargetId);
        if (fallbackEl) {
          const fRect = fallbackEl.getBoundingClientRect();
          return {
            x: fRect.left + fRect.width * 0.5,
            y: fRect.top + Math.min(8, fRect.height * 0.15),
            visible: true,
            viaFallback: true,
            fallbackEl,
          };
        }
        return { x: 0, y: 0, visible: false, viaFallback: false };
      }
      if (reaction.anchor.scope === 'board-normalized') {
        return {
          x: rect.left + reaction.anchor.x * rect.width,
          y: rect.top + reaction.anchor.y * rect.height,
          visible: true,
          viaFallback: false,
        };
      }
      return null;
    },
    []
  );

  const clearUnusedPings = useCallback((activeSet: Set<HTMLElement>) => {
    for (const prevEl of Array.from(pingedElementsRef.current)) {
      if (!activeSet.has(prevEl)) {
        prevEl.removeAttribute('data-reaction-ping');
        pingedElementsRef.current.delete(prevEl);
      }
    }
    for (const nextEl of activeSet) {
      if (!pingedElementsRef.current.has(nextEl)) {
        nextEl.setAttribute('data-reaction-ping', 'true');
        pingedElementsRef.current.add(nextEl);
      }
    }
  }, []);

  const syncBubblePositions = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const activeFallbackEls = new Set<HTMLElement>();

    for (const r of reactionsRef.current) {
      const node = bubbleNodesRef.current.get(r.id);
      const innerNode = innerOffsetNodesRef.current.get(r.id);
      const cardNode = cardNodesRef.current.get(r.id);
      const tailNode = tailNodesRef.current.get(r.id);
      const arrowWrap = arrowWrapNodesRef.current.get(r.id);
      const arrowIcon = arrowIconNodesRef.current.get(r.id);
      const badge = badgeNodesRef.current.get(r.id);

      const pt = computeViewportPoint(r, rect);
      if (pt?.viaFallback && pt.visible !== false && pt.fallbackEl) {
        activeFallbackEls.add(pt.fallbackEl);
      }
      if (badge) {
        badge.style.display = pt?.viaFallback ? 'inline-flex' : 'none';
      }
      if (!node) continue;
      if (!pt || pt.visible === false) {
        node.style.visibility = 'hidden';
        continue;
      }

      const projected = projectPointToBounds(pt.x, pt.y, vw, vh, pt.bounds);
      node.style.visibility = 'visible';
      node.style.transform = `translate3d(${projected.x}px, ${projected.y}px, 0)`;

      if (innerNode) {
        innerNode.style.transform = projected.innerTransform;
      }
      if (cardNode) {
        if (projected.offscreen) {
          cardNode.setAttribute('data-reaction-offscreen', 'true');
        } else {
          cardNode.removeAttribute('data-reaction-offscreen');
        }
      }
      if (tailNode) {
        if (projected.offscreen) {
          tailNode.style.display = 'none';
        } else {
          tailNode.style.display = 'block';
          tailNode.style.left = projected.flipX ? 'auto' : '14px';
          tailNode.style.right = projected.flipX ? '14px' : 'auto';
          tailNode.style.top = projected.flipY ? '-7px' : 'auto';
          tailNode.style.bottom = projected.flipY ? 'auto' : '-7px';
          tailNode.style.borderTopWidth = projected.flipY ? '2px' : '0px';
          tailNode.style.borderLeftWidth = projected.flipY ? '2px' : '0px';
          tailNode.style.borderRightWidth = projected.flipY ? '0px' : '2px';
          tailNode.style.borderBottomWidth = projected.flipY ? '0px' : '2px';
        }
      }
      if (arrowWrap) {
        arrowWrap.style.display = projected.offscreen ? 'inline-flex' : 'none';
      }
      if (arrowIcon && projected.offscreen) {
        arrowIcon.style.transform = `rotate(${projected.angleDeg}deg)`;
      }
    }
    clearUnusedPings(activeFallbackEls);
  }, [computeViewportPoint, clearUnusedPings]);

  useLayoutEffect(() => {
    syncBubblePositions();
  }, [reactions, syncBubblePositions]);

  useEffect(() => {
    if (reactions.length === 0) {
      clearUnusedPings(new Set());
      return undefined;
    }
    let rafId = 0;
    const tick = () => {
      syncBubblePositions();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      clearUnusedPings(new Set());
    };
  }, [reactions.length, syncBubblePositions, clearUnusedPings]);

  useEffect(() => {
    if (!externalPickerRequest) return;
    window.getSelection?.()?.removeAllRanges?.();
    setPickMode(false);
    const elRect = containerRef.current?.getBoundingClientRect();
    const clientPos =
      externalPickerRequest.clientPos ??
      (elRect
        ? {
            x: elRect.left + externalPickerRequest.screenPos.x,
            y: elRect.top + externalPickerRequest.screenPos.y,
          }
        : externalPickerRequest.screenPos);
    pickerOpenedAtRef.current = Date.now();
    setPickerState({
      anchor: externalPickerRequest.anchor,
      clientPos,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPickerRequest]);

  const openPickerAtClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const el = containerRef.current;
      if (!el) return;
      window.getSelection?.()?.removeAllRanges?.();
      const rect = el.getBoundingClientRect();
      const anchor =
        screenToAnchor?.(clientX, clientY, rect) ??
        resolveDomReactionAnchor(clientX, clientY, rect);
      setPickMode(false);
      pickerOpenedAtRef.current = Date.now();
      setPickerState({
        anchor,
        clientPos: { x: clientX, y: clientY },
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [screenToAnchor]
  );

  useEffect(() => {
    const onOpenEvent = (ev: Event) => {
      const customEv = ev as CustomEvent<{ clientX: number; clientY: number }>;
      if (customEv.detail && typeof customEv.detail.clientX === 'number') {
        openPickerAtClientPoint(customEv.detail.clientX, customEv.detail.clientY);
      }
    };
    window.addEventListener(OPEN_REACTION_EVENT, onOpenEvent);
    return () => window.removeEventListener(OPEN_REACTION_EVENT, onOpenEvent);
  }, [openPickerAtClientPoint]);

  const handleSend = (kind: 'emoji' | 'phrase' | 'text', content: string) => {
    if (!pickerState) return;
    const clean = content.trim().slice(0, 60);
    if (!clean) return;
    onSubmitReaction(kind, clean, pickerState.anchor);
    setCustomText('');
    setPickerState(null);
  };

  const rect = containerRef.current?.getBoundingClientRect() ?? null;

  const pickerModal = (() => {
    if (!pickerState) return null;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 600;
    const pickerW = Math.min(304, vw - 24);
    const pickerH = 290;
    const left = Math.max(12, Math.min(vw - pickerW - 12, pickerState.clientPos.x - pickerW / 2));
    const top =
      pickerState.clientPos.y + 18 + pickerH <= vh - 12
        ? pickerState.clientPos.y + 18
        : Math.max(12, pickerState.clientPos.y - pickerH - 18);

    const content = (
      <div
        data-reaction-overlay="true"
        className="no-touch-select pointer-events-auto fixed inset-0 z-50"
        onClick={() => {
          if (Date.now() - pickerOpenedAtRef.current < 380) return;
          setPickerState(null);
        }}
      >
        <div
          aria-hidden="true"
          style={{
            left: `${pickerState.clientPos.x - 6}px`,
            top: `${pickerState.clientPos.y - 6}px`,
          }}
          className="pointer-events-none fixed w-3 h-3 rounded-full bg-orange-400 ring-4 ring-orange-400/35 shadow"
        />

        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            left: `${left}px`,
            top: `${top}px`,
            width: `${pickerW}px`,
          }}
          className="no-touch-select fixed play-glass border-2 border-orange-500/70 rounded-2xl p-3 space-y-2.5 play-modal-enter"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-orange-600 dark:text-orange-200 flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-orange-500 dark:text-orange-300" />
              {t('reactions.title')}
            </span>
            <button
              type="button"
              onClick={() => setPickerState(null)}
              className="w-7 h-7 rounded-lg play-chip flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-8 gap-1">
            {PRESET_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => handleSend('emoji', em)}
                className="h-9 rounded-lg play-surface hover:bg-orange-500/20 hover:border-orange-400 text-xl flex items-center justify-center"
              >
                {em}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESET_PHRASE_KEYS.map((key) => {
              const ph = t(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSend('phrase', ph)}
                  className="px-2.5 h-8 rounded-lg play-chip hover:bg-orange-400 hover:text-zinc-950 text-sm font-medium"
                >
                  {ph}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (customText.trim()) handleSend('text', customText);
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              maxLength={60}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder={t('reactions.placeholder')}
              className="flex-1 min-w-0 play-input rounded-lg px-2.5 h-9 text-sm"
            />
            <button
              type="submit"
              disabled={!customText.trim()}
              className="w-10 h-9 rounded-lg bg-orange-400 hover:bg-orange-300 disabled:opacity-40 text-zinc-950 font-medium text-sm flex items-center justify-center shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );

    if (typeof document === 'undefined') return content;
    return createPortal(content, document.body);
  })();

  const bubblesLayer = (() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const content = (
      <div
        data-reaction-overlay="true"
        className="pointer-events-none fixed inset-0 z-[60] overflow-hidden"
      >
        {reactions.map((r) => {
          const pt = rect ? computeViewportPoint(r, rect) : null;
          const isVisible = Boolean(pt && pt.visible !== false);
          const projected = pt
            ? projectPointToBounds(pt.x, pt.y, vw, vh, pt.bounds)
            : {
                x: -9999,
                y: -9999,
                innerTransform: 'translate(-20px, calc(-100% - 8px))',
                offscreen: false,
                angleDeg: 0,
                flipX: false,
                flipY: false,
              };
          const hasRulesContext = r.anchor.scope === 'lobby-card' && r.anchor.contextKey === 'rules';
          const isNavigable =
            Boolean(onNavigateReaction && r.anchor.scope === 'board-world') ||
            r.anchor.scope === 'lobby-card';
          const durationMs = getReactionDurationMs(r);

          return (
            <div
              key={r.id}
              ref={(el) => {
                if (el) {
                  bubbleNodesRef.current.set(r.id, el);
                } else {
                  bubbleNodesRef.current.delete(r.id);
                }
              }}
              style={{
                left: 0,
                top: 0,
                willChange: 'transform',
                visibility: isVisible ? 'visible' : 'hidden',
                transform: pt
                  ? `translate3d(${projected.x}px, ${projected.y}px, 0)`
                  : 'translate3d(-9999px, -9999px, 0)',
              }}
              className="pointer-events-none fixed"
            >
              <div
                ref={(el) => {
                  if (el) {
                    innerOffsetNodesRef.current.set(r.id, el);
                  } else {
                    innerOffsetNodesRef.current.delete(r.id);
                  }
                }}
                style={{ transform: projected.innerTransform }}
              >
                <div
                  className="animate-reaction-bubble"
                  style={{ '--reaction-duration': `${durationMs}ms` } as React.CSSProperties}
                >
                  <div
                    ref={(el) => {
                      if (el) {
                        cardNodesRef.current.set(r.id, el);
                      } else {
                        cardNodesRef.current.delete(r.id);
                      }
                    }}
                    data-reaction-offscreen={projected.offscreen ? 'true' : undefined}
                    role={isNavigable ? 'button' : undefined}
                    tabIndex={isNavigable ? 0 : undefined}
                    title={isNavigable ? t('reactions.jumpTo') : undefined}
                    onPointerDown={isNavigable ? (e) => e.stopPropagation() : undefined}
                    onClick={
                      isNavigable
                        ? (e) => {
                            e.stopPropagation();
                            handleBubbleClick(r);
                          }
                        : undefined
                    }
                    onKeyDown={
                      isNavigable
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.stopPropagation();
                              handleBubbleClick(r);
                            }
                          }
                        : undefined
                    }
                    className={`relative play-glass border-2 rounded-2xl px-3 py-1.5 shadow-2xl flex items-center gap-2 max-w-[240px] ${
                      isNavigable
                        ? 'pointer-events-auto cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-transform'
                        : ''
                    }`}
                    style={{ borderColor: r.colorHex }}
                  >
                    <span
                      ref={(el) => {
                        if (el) {
                          arrowWrapNodesRef.current.set(r.id, el);
                        } else {
                          arrowWrapNodesRef.current.delete(r.id);
                        }
                      }}
                      style={{
                        display: projected.offscreen ? 'inline-flex' : 'none',
                        borderColor: r.colorHex,
                        color: r.colorHex,
                      }}
                      className="w-6 h-6 rounded-full border play-surface items-center justify-center shrink-0"
                    >
                      <ArrowRight
                        ref={(el) => {
                          if (el) {
                            arrowIconNodesRef.current.set(r.id, el);
                          } else {
                            arrowIconNodesRef.current.delete(r.id);
                          }
                        }}
                        style={{ transform: `rotate(${projected.angleDeg}deg)` }}
                        className="w-3.5 h-3.5 shrink-0"
                      />
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: r.colorHex }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm play-text-muted leading-none truncate">
                          {r.senderName}
                        </span>
                        {hasRulesContext && (
                          <span
                            ref={(el) => {
                              if (el) {
                                badgeNodesRef.current.set(r.id, el);
                              } else {
                                badgeNodesRef.current.delete(r.id);
                              }
                            }}
                            style={{ display: pt?.viaFallback ? 'inline-flex' : 'none' }}
                            className="items-center gap-1 px-1.5 py-0.5 rounded-md play-accent-pill text-sm font-medium leading-none shrink-0"
                          >
                            <BookOpen className="w-3 h-3 shrink-0" />
                            <span>{t('reactions.context.rules')}</span>
                          </span>
                        )}
                      </div>
                      <div
                        className={`leading-snug mt-0.5 break-words ${
                          r.kind === 'emoji'
                            ? 'text-2xl leading-none py-0.5'
                            : 'text-sm sm:text-base font-medium play-text'
                        }`}
                      >
                        {r.content}
                      </div>
                    </div>
                    <span
                      ref={(el) => {
                        if (el) {
                          tailNodesRef.current.set(r.id, el);
                        } else {
                          tailNodesRef.current.delete(r.id);
                        }
                      }}
                      aria-hidden="true"
                      style={{
                        borderColor: r.colorHex,
                        display: projected.offscreen ? 'none' : 'block',
                        left: projected.flipX ? 'auto' : '14px',
                        right: projected.flipX ? '14px' : 'auto',
                        top: projected.flipY ? '-7px' : 'auto',
                        bottom: projected.flipY ? 'auto' : '-7px',
                        borderTopWidth: projected.flipY ? '2px' : '0px',
                        borderLeftWidth: projected.flipY ? '2px' : '0px',
                        borderRightWidth: projected.flipY ? '0px' : '2px',
                        borderBottomWidth: projected.flipY ? '0px' : '2px',
                      }}
                      className="absolute w-3 h-3 rotate-45 play-glass"
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );

    if (typeof document === 'undefined') return null;
    return createPortal(content, document.body);
  })();

  const pickModeLayer = (() => {
    if (!pickMode) return null;
    const content = (
      <div
        data-reaction-overlay="true"
        className="no-touch-select pointer-events-auto fixed inset-0 z-[55] cursor-crosshair bg-slate-950/25"
        onClick={(e) => {
          e.stopPropagation();
          openPickerAtClientPoint(e.clientX, e.clientY);
        }}
      >
        <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 z-[61] play-glass border-cyan-500/60 play-text px-4 py-1.5 rounded-full flex items-center gap-2 text-sm font-medium whitespace-nowrap shadow-xl">
          <span>{t('reactions.pickHint')}</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPickMode(false);
            }}
            className="w-6 h-6 rounded-full play-chip flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
    if (typeof document === 'undefined') return content;
    return createPortal(content, document.body);
  })();

  return (
    <div
      ref={containerRef}
      data-reaction-overlay="true"
      data-reaction-overlay-active="true"
      className="no-touch-select pointer-events-none absolute inset-0 z-25"
    >
      {pickModeLayer}

      {bubblesLayer}

      {pickerModal}

      {!hideTriggerButton && (
        <div
          style={{ bottom: triggerBottomOffset }}
          className="pointer-events-auto absolute right-3 z-20"
        >
          <button
            type="button"
            onClick={() => {
              setPickerState(null);
              setPickMode(!pickMode);
            }}
            title={t('reactions.triggerTitle')}
            className={`min-w-[7rem] px-3 h-10 rounded-2xl border-2 shadow-2xl text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              pickMode
                ? 'bg-amber-400 border-amber-300 text-zinc-950'
                : 'game-panel border-orange-500/60 hover:border-orange-400 text-orange-600 dark:text-orange-200'
            }`}
          >
            {pickMode ? (
              <>
                <X className="w-4 h-4 shrink-0" />
                <span>{t('reactions.cancel')}</span>
              </>
            ) : (
              <>
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t('reactions.trigger')}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
