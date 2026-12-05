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
  /** For 'board-normalized' / 'board-world', converts anchor to pixel coords relative to container. Return null to hide or fallback. */
  resolveAnchorPosition?: (
    anchor: ReactionAnchor,
    containerRect: DOMRect
  ) => ReactionScreenPoint | null;
  /** Called when user wants to place a reaction (e.g. via palette button). Returns an anchor if chosen cleanly. */
  onSubmitReaction: (
    kind: 'emoji' | 'phrase' | 'text',
    content: string,
    anchor: ReactionAnchor
  ) => void;
  /** Default scope used when picking a point on this surface via 💬 button or context-click/long-press */
  defaultScope: 'board-normalized' | 'board-world';
  /** External request opened by board right-click / long-press (e.g. Carcassonne canvas) */
  externalPickerRequest?: {
    anchor: ReactionAnchor;
    screenPos: { x: number; y: number };
    nonce: number;
  } | null;
  /** Optional custom world coordinate converter when defaultScope === 'board-world' */
  screenToAnchor?: (
    clientX: number,
    clientY: number,
    containerRect: DOMRect
  ) => ReactionAnchor | null;
  /** Hide the built-in floating 💬 trigger button if container mounts its own trigger */
  hideTriggerButton?: boolean;
  /** Position offset for the floating 💬 button */
  triggerBottomOffset?: string;
}

const PRESET_EMOJIS = ['👏', '🔥', '😱', '🤔', '😂', '👍', '💀', '🏰'];
const PRESET_PHRASES = ['Отличный ход!', 'Подожди…', 'Ой-ой!', 'Сюда!', 'Удачи!', 'GG!'];

export const BoardReactionsOverlay: React.FC<BoardReactionsOverlayProps> = ({
  reactions,
  resolveAnchorPosition,
  onSubmitReaction,
  defaultScope,
  externalPickerRequest = null,
  screenToAnchor,
  hideTriggerButton = false,
  triggerBottomOffset = 'calc(0.85rem + env(safe-area-inset-bottom, 0px))',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pickMode, setPickMode] = useState(false);
  const [pickerState, setPickerState] = useState<{
    anchor: ReactionAnchor;
    screenPos: { x: number; y: number };
  } | null>(null);
  const [customText, setCustomText] = useState('');
  const [, setTick] = useState(0);

  // Periodically refresh to keep animations/expiry smooth
  useEffect(() => {
    if (reactions.length === 0) return undefined;
    const id = window.setInterval(() => setTick((t) => t + 1), 250);
    return () => window.clearInterval(id);
  }, [reactions.length]);

  // Open picker when parent canvas triggers long-press or right-click
  useEffect(() => {
    if (!externalPickerRequest) return;
    setPickMode(false);
    setPickerState({
      anchor: externalPickerRequest.anchor,
      screenPos: externalPickerRequest.screenPos,
    });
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
      anchor =
        defaultScope === 'board-world'
          ? { scope: 'board-normalized', x: nx, y: ny }
          : { scope: 'board-normalized', x: nx, y: ny };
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
        pickMode ? 'pointer-events-auto cursor-crosshair bg-stone-950/20' : 'pointer-events-none'
      }`}
      onClick={(e) => {
        if (!pickMode) return;
        e.stopPropagation();
        openPickerAtClientPoint(e.clientX, e.clientY);
      }}
    >
      {/* Pick mode banner */}
      {pickMode && (
        <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 bg-amber-950/95 border border-amber-400 text-amber-100 px-4 py-1.5 rounded-full shadow-xl flex items-center gap-2 text-sm font-medium">
          <span>Нажмите на любое место поля для сообщения</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPickMode(false);
            }}
            className="p-0.5 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active floating reaction bubbles */}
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
                className="relative bg-stone-950/95 border-2 rounded-2xl px-3 py-1.5 shadow-2xl flex items-center gap-1.5 max-w-[230px]"
                style={{ borderColor: r.colorHex }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: r.colorHex }}
                />
                <div className="min-w-0">
                  <div className="text-sm text-stone-400 leading-none truncate">
                    {r.senderName}
                  </div>
                  <div
                    className={`leading-snug mt-0.5 break-words ${
                      r.kind === 'emoji'
                        ? 'text-2xl leading-none py-0.5'
                        : 'text-sm sm:text-base font-medium text-amber-100'
                    }`}
                  >
                    {r.content}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

      {/* Reaction Picker Popover */}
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
            className="absolute w-76 max-w-[calc(100vw-2rem)] bg-stone-900/95 border-2 border-amber-500/70 rounded-2xl p-3 shadow-2xl space-y-2.5 backdrop-blur-md"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-amber-200 flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-amber-400" />
                Реакция в этой точке
              </span>
              <button
                type="button"
                onClick={() => setPickerState(null)}
                className="p-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300"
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
                  className="h-9 rounded-lg bg-stone-950/90 hover:bg-amber-950 border border-stone-800 hover:border-amber-500/70 text-xl flex items-center justify-center transition"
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
                  className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-stone-100 border border-stone-700 text-sm font-medium transition"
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
                placeholder="Своё сообщение (до 60 симв.)"
                className="flex-1 min-w-0 bg-stone-950 border border-stone-700 rounded-lg px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={!customText.trim()}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 font-medium text-sm flex items-center gap-1 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Built-in floating trigger button */}
      {!hideTriggerButton && (
        <div
          style={{ bottom: triggerBottomOffset }}
          className="pointer-events-auto absolute right-3 z-20"
        >
          <button
            type="button"
            onClick={() => {
              setPickerState(null);
              setPickMode((v) => !v);
            }}
            title="Поставить эмодзи или сообщение на поле (или правый клик / долгое нажатие по полю)"
            className={`cursor-pointer flex items-center gap-1.5 px-3 py-2.5 rounded-2xl border-2 shadow-2xl text-sm font-medium transition ${
              pickMode
                ? 'bg-amber-500 border-amber-300 text-stone-950'
                : 'bg-stone-950/90 hover:bg-stone-900 border-amber-500/60 hover:border-amber-400 text-amber-200'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Реакция</span>
          </button>
        </div>
      )}
    </div>
  );
};
