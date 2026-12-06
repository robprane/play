import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { OPEN_REACTION_EVENT } from './BoardReactionsOverlay';

export interface GameRulesModalProps {
  title: string;
  subtitle?: string;
  themeClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const GameRulesModal: React.FC<GameRulesModalProps> = ({
  title,
  subtitle,
  themeClass,
  onClose,
  children,
}) => {
  const { t } = useI18n();
  const longPressTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const dispatchOpenReaction = (clientX: number, clientY: number) => {
    if (typeof document === 'undefined') return;
    if (!document.querySelector('[data-reaction-overlay-active="true"]')) return;
    window.dispatchEvent(
      new CustomEvent(OPEN_REACTION_EVENT, {
        detail: { clientX, clientY },
      })
    );
  };

  const modal = (
    <div
      onClick={onClose}
      className={`${themeClass ?? ''} fixed inset-0 z-50 flex items-center justify-center game-modal-backdrop play-modal-backdrop-enter p-3 sm:p-4`}
    >
      <div
        data-reaction-target="rules-modal"
        data-reaction-fallback-target="rules-btn,menu-btn"
        data-reaction-context="rules"
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => {
          if (typeof document === 'undefined') return;
          if (!document.querySelector('[data-reaction-overlay-active="true"]')) return;
          e.preventDefault();
          dispatchOpenReaction(e.clientX, e.clientY);
        }}
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          if (!document.querySelector('[data-reaction-overlay-active="true"]')) return;
          const touch = e.touches[0];
          const cx = touch.clientX;
          const cy = touch.clientY;
          longPressTimerRef.current = window.setTimeout(() => {
            dispatchOpenReaction(cx, cy);
          }, 480);
        }}
        onTouchMove={() => {
          if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
        }}
        onTouchEnd={() => {
          if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
        }}
        onTouchCancel={() => {
          if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          }
        }}
        className="no-touch-select game-modal play-modal-enter rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 game-modal-header flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-6 h-6 game-accent-text shrink-0" />
            <div className="min-w-0">
              <h3 className="text-lg sm:text-xl font-medium game-text truncate">{title}</h3>
              {subtitle && <p className="text-sm game-accent-text truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[6.5rem] px-3 h-9 rounded-lg game-control text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4 shrink-0" />
            <span>{t('nav.close')}</span>
          </button>
        </div>

        <div
          data-reaction-scroll-clip="true"
          className="p-4 sm:p-5 overflow-y-auto space-y-5"
        >
          {children}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modal;
  return createPortal(modal, document.body);
};
