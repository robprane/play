import React, { useState } from 'react';
import { AlertTriangle, Archive, Play, Trash2, Users, X } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { useDialogBackHandler } from '../dialogBackStack';
import { useI18n } from '../i18n';
import { UniversalSaveRecord } from '../types';

interface AutosaveConflictModalProps {
  existingAutosave: UniversalSaveRecord;
  gameTitle: string;
  onSaveToManualAndProceed: (manualName: string) => void;
  onOverwriteAndProceed: () => void;
  onResumeExisting: () => void;
  onCancel: () => void;
}

export const AutosaveConflictModal: React.FC<AutosaveConflictModalProps> = ({
  existingAutosave,
  gameTitle,
  onSaveToManualAndProceed,
  onOverwriteAndProceed,
  onResumeExisting,
  onCancel,
}) => {
  useDialogBackHandler(true, onCancel);
  const { locale, t } = useI18n();
  const dateTag = new Date().toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
  const timeTag = new Date().toLocaleTimeString(locale === 'ru' ? 'ru-RU' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const [manualName, setManualName] = useState(`${gameTitle} • ${dateTag} ${timeTag}`);

  return (
    <div
      className="play-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 play-modal-backdrop-enter"
      onClick={onCancel}
    >
      <div
        className="play-glass max-w-md w-full rounded-3xl p-5 sm:p-6 space-y-4 play-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
            <h3 className="play-text text-lg font-medium">{t('conflict.title')}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="play-chip w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="play-surface rounded-2xl p-3 flex items-center gap-3">
          <GameIcon gameId={existingAutosave.gameId} className="w-10 h-10 rounded-xl shrink-0" />
          <div className="min-w-0 text-sm space-y-0.5">
            <div className="play-text font-medium truncate">
              {existingAutosave.playersConfig.map((p) => p.name).join(', ')}
            </div>
            <div className="play-text-muted flex items-center gap-2 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-orange-500" />
                {existingAutosave.playersConfig.length}
              </span>
              <span>•</span>
              <span>{t('conflict.moves', { count: existingAutosave.moveHistory.length })}</span>
              {existingAutosave.roomCode && (
                <>
                  <span>•</span>
                  <span className="play-code-text font-mono">{existingAutosave.roomCode}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="play-text-secondary block text-sm font-medium">
            {t('conflict.label')}
          </label>
          <input
            type="text"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            className="play-input w-full rounded-xl px-3 h-10 text-sm sm:text-base"
          />
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => onSaveToManualAndProceed(manualName)}
            className="w-full h-11 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-medium text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow whitespace-nowrap"
          >
            <Archive className="w-4 h-4 shrink-0" />
            <span>{t('conflict.archiveStart')}</span>
          </button>

          <button
            type="button"
            onClick={onResumeExisting}
            className="w-full h-11 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-medium text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>{t('conflict.resumeExisting')}</span>
          </button>

          <button
            type="button"
            onClick={onOverwriteAndProceed}
            className="w-full h-10 px-4 rounded-xl bg-rose-500/18 hover:bg-rose-500/30 border border-rose-500/45 text-rose-500 font-medium text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>{t('conflict.overwrite')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
