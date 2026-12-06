import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MessageCircle, Send, X } from 'lucide-react';
import { PlatformMessageKey, useI18n } from '../i18n';
import { BoardReaction, ReactionAnchor } from '../types';

export interface ReactionScreenPoint {
  x: number;
  y: number;
  visible?: boolean;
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
        return {
          scope: 'lobby-card',
          targetId,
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
  const reactionsRef = useRef(reactions);
  reactionsRef.current = reactions;
  const resolveAnchorRef = useRef(resolveAnchorPosition);
  resolveAnchorRef.current = resolveAnchorPosition;

  const computeScreenPoint = useCallback(
    (reaction: BoardReaction, rect: DOMRect): ReactionScreenPoint | null => {
      if (resolveAnchorRef.current) {
        const custom = resolveAnchorRef.current(reaction.anchor, rect);
        if (custom) return custom;
      }
      if (reaction.anchor.scope === 'lobby-card') {
        const target = findReactionTargetElement(reaction.anchor.targetId);
        if (!target) {
          return { x: 0, y: 0, visible: false };
        }
        const tRect = target.getBoundingClientRect();
        return {
          x: tRect.left - rect.left + reaction.anchor.x * tRect.width,
          y: tRect.top - rect.top + reaction.anchor.y * tRect.height,
          visible: true,
        };
      }
      if (reaction.anchor.scope === 'board-normalized') {
        return {
          x: reaction.anchor.x * rect.width,
          y: reaction.anchor.y * rect.height,
          visible: true,
        };
      }
      return null;
    },
    []
  );

  const syncBubblePositions = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    for (const r of reactionsRef.current) {
      const node = bubbleNodesRef.current.get(r.id);
      if (!node) continue;
      const pt = computeScreenPoint(r, rect);
      if (!pt || pt.visible === false) {
        node.style.visibility = 'hidden';
      } else {
        node.style.visibility = 'visible';
        node.style.transform = `translate3d(${pt.x}px, ${pt.y}px, 0)`;
      }
    }
  }, [computeScreenPoint]);

  useLayoutEffect(() => {
    if (reactions.length > 0) {
      syncBubblePositions();
    }
  }, [reactions, syncBubblePositions]);

  useEffect(() => {
    if (reactions.length === 0) return undefined;
    let rafId = 0;
    const tick = () => {
      syncBubblePositions();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [reactions.length, syncBubblePositions]);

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

  const openPickerAtClientPoint = (clientX: number, clientY: number) => {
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
  };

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

  return (
    <div
      ref={containerRef}
      data-reaction-overlay="true"
      className={`no-touch-select absolute inset-0 z-25 ${
        pickMode ? 'pointer-events-auto cursor-crosshair bg-slate-950/25' : 'pointer-events-none'
      }`}
      onClick={(e) => {
        if (!pickMode) return;
        e.stopPropagation();
        openPickerAtClientPoint(e.clientX, e.clientY);
      }}
    >
      {pickMode && (
        <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 play-glass border-cyan-500/60 play-text px-4 py-1.5 rounded-full flex items-center gap-2 text-sm font-medium whitespace-nowrap">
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

      {reactions.map((r) => {
        const pt = rect ? computeScreenPoint(r, rect) : null;
        const isVisible = Boolean(pt && pt.visible !== false);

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
                ? `translate3d(${pt.x}px, ${pt.y}px, 0)`
                : 'translate3d(-9999px, -9999px, 0)',
            }}
            className="pointer-events-none absolute z-30"
          >
            <div className="animate-reaction-bubble">
              <div
                className="relative play-glass border-2 rounded-2xl px-3 py-1.5 shadow-2xl flex items-center gap-2 max-w-[230px]"
                style={{ borderColor: r.colorHex }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: r.colorHex }}
                />
                <div className="min-w-0">
                  <div className="text-sm play-text-muted leading-none truncate">
                    {r.senderName}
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
              </div>
            </div>
          </div>
        );
      })}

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
