import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { BoardReaction, ReactionAnchor } from '../types';

export interface ReactionScreenPoint {
  x: number;
  y: number;
  visible?: boolean;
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
const PRESET_PHRASES = ['Nice move!', 'Wait…', 'Whoa!', 'Right here!', 'Good luck!', 'GG!'];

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [internalPickMode, setInternalPickMode] = useState(false);
  const pickMode = externalPickMode !== undefined ? externalPickMode : internalPickMode;

  const setPickMode = (next: boolean) => {
    setInternalPickMode(next);
    onExternalPickModeChange?.(next);
  };

  const [pickerState, setPickerState] = useState<{
    anchor: ReactionAnchor;
    screenPos: { x: number; y: number };
  } | null>(null);
  const [customText, setCustomText] = useState('');
  const [, setTick] = useState(0);

  useEffect(() => {
    if (reactions.length === 0) return undefined;
    const id = window.setInterval(() => setTick((t) => t + 1), 250);
    return () => window.clearInterval(id);
  }, [reactions.length]);

  useEffect(() => {
    if (!externalPickerRequest) return;
    setPickMode(false);
    setPickerState({
      anchor: externalPickerRequest.anchor,
      screenPos: externalPickerRequest.screenPos,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPickerRequest]);

  const openPickerAtClientPoint = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    let anchor: ReactionAnchor | null = null;
    if (screenToAnchor) {
      anchor = screenToAnchor(clientX, clientY, rect);
    }
    if (!anchor) {
      const nx = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / Math.max(1, rect.width)));
      const ny = Math.max(0.05, Math.min(0.95, (clientY - rect.top) / Math.max(1, rect.height)));
      anchor = { scope: 'board-normalized', x: nx, y: ny };
    }
    setPickMode(false);
    setPickerState({
      anchor,
      screenPos: { x: clientX - rect.left, y: clientY - rect.top },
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

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 z-25 ${
        pickMode ? 'pointer-events-auto cursor-crosshair bg-slate-950/25' : 'pointer-events-none'
      }`}
      onClick={(e) => {
        if (!pickMode) return;
        e.stopPropagation();
        openPickerAtClientPoint(e.clientX, e.clientY);
      }}
    >
      {pickMode && (
        <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 bg-slate-900/95 border border-cyan-400 text-white px-4 py-1.5 rounded-full shadow-xl flex items-center gap-2 text-sm font-medium whitespace-nowrap">
          <span>Click anywhere to place a reaction</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPickMode(false);
            }}
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {rect &&
        reactions.map((r) => {
          let sx: number;
          let sy: number;
          if (resolveAnchorPosition) {
            const pt = resolveAnchorPosition(r.anchor, rect);
            if (!pt || pt.visible === false) return null;
            sx = pt.x;
            sy = pt.y;
          } else if (r.anchor.scope === 'board-normalized') {
            sx = r.anchor.x * rect.width;
            sy = r.anchor.y * rect.height;
          } else {
            return null;
          }

          return (
            <div
              key={r.id}
              style={{ left: `${sx}px`, top: `${sy}px` }}
              className="pointer-events-none absolute z-30 animate-reaction-bubble"
            >
              <div
                className="relative bg-slate-950/95 border-2 rounded-2xl px-3 py-1.5 shadow-2xl flex items-center gap-2 max-w-[230px]"
                style={{ borderColor: r.colorHex }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: r.colorHex }}
                />
                <div className="min-w-0">
                  <div className="text-sm text-slate-400 leading-none truncate">
                    {r.senderName}
                  </div>
                  <div
                    className={`leading-snug mt-0.5 break-words ${
                      r.kind === 'emoji'
                        ? 'text-2xl leading-none py-0.5'
                        : 'text-sm sm:text-base font-medium text-white'
                    }`}
                  >
                    {r.content}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

      {pickerState && (
        <div
          className="pointer-events-auto fixed inset-0 z-40"
          onClick={() => setPickerState(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${Math.max(16, Math.min((rect?.width ?? 400) - 310, pickerState.screenPos.x - 140))}px`,
              top: `${Math.max(16, Math.min((rect?.height ?? 500) - 240, pickerState.screenPos.y - 110))}px`,
            }}
            className="absolute w-76 max-w-[calc(100vw-2rem)] bg-zinc-900/95 border-2 border-orange-400/70 rounded-2xl p-3 shadow-2xl space-y-2.5 backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-orange-200 flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-orange-300" />
                Quick Reaction
              </span>
              <button
                type="button"
                onClick={() => setPickerState(null)}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-300 flex items-center justify-center"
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
                  className="h-9 rounded-lg bg-zinc-950/90 hover:bg-orange-500/20 border border-white/10 hover:border-orange-400 text-xl flex items-center justify-center"
                >
                  {em}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_PHRASES.map((ph) => (
                <button
                  key={ph}
                  type="button"
                  onClick={() => handleSend('phrase', ph)}
                  className="px-2.5 h-8 rounded-lg bg-white/10 hover:bg-orange-400 hover:text-zinc-950 text-white border border-white/15 text-sm font-medium"
                >
                  {ph}
                </button>
              ))}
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
                placeholder="Custom message (60 chars)"
                className="flex-1 min-w-0 bg-zinc-950 border border-white/15 rounded-lg px-2.5 h-9 text-sm text-white focus:outline-none focus:border-orange-400"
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
      )}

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
            title="Place a reaction bubble (or right-click / long-press)"
            className={`w-28 h-10 rounded-2xl border-2 shadow-2xl text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
              pickMode
                ? 'bg-amber-400 border-amber-300 text-zinc-950'
                : 'bg-zinc-950/90 hover:bg-zinc-900 border-orange-400/60 hover:border-orange-300 text-orange-200'
            }`}
          >
            {pickMode ? (
              <>
                <X className="w-4 h-4 shrink-0" />
                <span>Cancel</span>
              </>
            ) : (
              <>
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>React</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
