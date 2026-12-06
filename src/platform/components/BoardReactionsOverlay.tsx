import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, MessageCircle, Send, X } from 'lucide-react';
import { PlatformMessageKey, useI18n } from '../i18n';
import { BoardReaction, ReactionAnchor } from '../types';

export const OPEN_REACTION_EVENT = 'play:open-reaction-at';

export interface ReactionScreenPoint {
  x: number;
  y: number;
  visible?: boolean;
  viaFallback?: boolean;
  fallbackEl?: HTMLElement | null;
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
  const pickerOpenedAtRef = useRef(0);
  const bubbleNodesRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const badgeNodesRef = useRef<Map<string, HTMLSpanElement>>(new Map());
  const pingedElementsRef = useRef<Set<HTMLElement>>(new Set());
  const reactionsRef = useRef(reactions);
  reactionsRef.current = reactions;
  const resolveAnchorRef = useRef(resolveAnchorPosition);
  resolveAnchorRef.current = resolveAnchorPosition;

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
            if (vy < cRect.top - 10 || vy > cRect.bottom + 10) {
              return { x: vx, y: vy, visible: false, viaFallback: false };
            }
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
      } else {
        const clampedX = Math.max(24, Math.min(vw - 230, pt.x));
        const clampedY = Math.max(54, Math.min(vh - 14, pt.y));
        node.style.visibility = 'visible';
        node.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`;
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
          const clampedX = pt ? Math.max(24, Math.min(vw - 230, pt.x)) : -9999;
          const clampedY = pt ? Math.max(54, Math.min(vh - 14, pt.y)) : -9999;
          const hasRulesContext = r.anchor.scope === 'lobby-card' && r.anchor.contextKey === 'rules';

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
                  ? `translate3d(${clampedX}px, ${clampedY}px, 0)`
                  : 'translate3d(-9999px, -9999px, 0)',
              }}
              className="pointer-events-none fixed"
            >
              <div style={{ transform: 'translate(-20px, calc(-100% - 8px))' }}>
                <div className="animate-reaction-bubble">
                  <div
                    className="relative play-glass border-2 rounded-2xl px-3 py-1.5 shadow-2xl flex items-center gap-2 max-w-[240px]"
                    style={{ borderColor: r.colorHex }}
                  >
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
                      aria-hidden="true"
                      className="absolute -bottom-1.5 left-3.5 w-3 h-3 rotate-45 play-glass border-r-2 border-b-2"
                      style={{ borderColor: r.colorHex }}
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

  return (
    <div
      ref={containerRef}
      data-reaction-overlay="true"
      data-reaction-overlay-active="true"
      className={`no-touch-select fixed inset-0 z-25 pointer-events-none ${
        pickMode ? '!pointer-events-auto cursor-crosshair bg-slate-950/25' : ''
      }`}
      onClick={(e) => {
        if (!pickMode) return;
        e.stopPropagation();
        openPickerAtClientPoint(e.clientX, e.clientY);
      }}
    >
      {pickMode && (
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
      )}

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
