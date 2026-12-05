import React, { useState } from 'react';
import { AlertTriangle, Archive, Play, Trash2, Users, X } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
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
    `${gameTitle} • ${new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })} ${new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    })}`
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="play-glass max-w-md w-full rounded-3xl p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-200">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
            <h3 className="text-lg font-medium text-white">Active Match In Progress</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-slate-950/75 border border-white/12 rounded-2xl p-3 flex items-center gap-3">
          <GameIcon gameId={existingAutosave.gameId} className="w-10 h-10 rounded-xl shrink-0" />
          <div className="min-w-0 text-sm space-y-0.5">
            <div className="text-white font-medium truncate">
              {existingAutosave.playersConfig.map((p) => p.name).join(', ')}
            </div>
            <div className="text-slate-400 flex items-center gap-2 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-cyan-300" />
                {existingAutosave.playersConfig.length}
              </span>
              <span>•</span>
              <span>{existingAutosave.moveHistory.length} moves</span>
              {existingAutosave.roomCode && (
                <>
                  <span>•</span>
                  <span className="font-mono text-cyan-300">{existingAutosave.roomCode}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm text-indigo-100/80 font-medium">
            Save slot name if archiving
          </label>
          <input
            type="text"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            className="w-full bg-slate-950/75 border border-white/15 rounded-xl px-3 h-10 text-sm sm:text-base text-white focus:outline-none focus:border-cyan-400"
          />
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={() => onSaveToManualAndProceed(manualName)}
            className="w-full h-11 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-medium text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow whitespace-nowrap"
          >
            <Archive className="w-4 h-4 shrink-0" />
            <span>Archive & Start New Match</span>
          </button>

          <button
            type="button"
            onClick={onResumeExisting}
            className="w-full h-11 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-medium text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current shrink-0" />
            <span>Resume Existing Match</span>
          </button>

          <button
            type="button"
            onClick={onOverwriteAndProceed}
            className="w-full h-10 px-4 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 font-medium text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>Overwrite Autosave</span>
          </button>
        </div>
      </div>
    </div>
  );
};
