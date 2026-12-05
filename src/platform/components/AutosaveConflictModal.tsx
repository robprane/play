import React, { useState } from 'react';
import { AlertTriangle, Archive, Play, Trash2, X } from 'lucide-react';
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
  const [manualName, setManualName] = useState(
    `${gameTitle} • ${new Date().toLocaleDateString('ru-RU')} ${new Date().toLocaleTimeString(
      'ru-RU',
      { hour: '2-digit', minute: '2-digit' }
    )}`
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="max-w-md w-full bg-stone-900 border-2 border-amber-500/60 rounded-2xl p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-200">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <h3 className="text-lg font-medium">Найдено активное автосохранение</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-stone-950/90 border border-stone-800 rounded-xl p-3 text-sm space-y-1">
          <div className="text-amber-100 font-medium truncate">
            {existingAutosave.playersConfig.map((p) => p.name).join(', ')}
          </div>
          <div className="text-stone-400">
            {existingAutosave.mode === 'webrtc'
              ? `Онлайн (${existingAutosave.roomCode || 'P2P'})`
              : 'Локальная игра'}{' '}
            • Ходов: {existingAutosave.moveHistory.length} •{' '}
            {new Date(existingAutosave.updatedAt).toLocaleString('ru-RU')}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm text-stone-300 font-medium">
            Название для переноса в ручные сохранения:
          </label>
          <input
            type="text"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            className="w-full bg-stone-950 border border-stone-700 rounded-xl px-3 py-2 text-sm sm:text-base text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => onSaveToManualAndProceed(manualName)}
            className="cursor-pointer w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm sm:text-base flex items-center justify-center gap-2 shadow transition"
          >
            <Archive className="w-4 h-4" />
            <span>Перенести в ручные и начать новую</span>
          </button>

          <button
            type="button"
            onClick={onResumeExisting}
            className="cursor-pointer w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-medium text-sm sm:text-base flex items-center justify-center gap-2 shadow transition"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Продолжить существующую партию</span>
          </button>

          <button
            type="button"
            onClick={onOverwriteAndProceed}
            className="cursor-pointer w-full py-2 px-4 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-700/60 text-rose-200 font-medium text-sm flex items-center justify-center gap-2 transition"
          >
            <Trash2 className="w-4 h-4" />
            <span>Перезаписать без сохранения</span>
          </button>
        </div>
      </div>
    </div>
  );
};
