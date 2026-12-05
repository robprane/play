import React from 'react';
import { ArrowRight, Globe, Monitor, Play, Trash2, Users } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { getGameManifest } from '../../games/manifests';
import { UniversalSaveRecord } from '../types';

interface ModeStepProps {
  unfinishedSaves: UniversalSaveRecord[];
  onChooseLocal: () => void;
  onChooseOnline: () => void;
  onResumeSave: (save: UniversalSaveRecord) => void;
  onDeleteSave: (saveId: string) => void;
}

export const ModeStep: React.FC<ModeStepProps> = ({
  unfinishedSaves,
  onChooseLocal,
  onChooseOnline,
  onResumeSave,
  onDeleteSave,
}) => {
  const recentUnfinished = unfinishedSaves.slice(0, 3);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl flex flex-col gap-8">
        <div className="text-center space-y-1">
          <h1 className="text-3xl sm:text-4xl font-medium text-white tracking-tight">
            Choose Mode
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Local Play */}
          <button
            type="button"
            onClick={onChooseLocal}
            className="play-card rounded-3xl p-6 sm:p-7 text-left flex flex-col justify-between gap-6 group"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shadow-lg shrink-0">
                <Monitor className="w-7 h-7" />
              </div>
              <ArrowRight className="w-5 h-5 text-indigo-300 group-hover:text-cyan-300 group-hover:translate-x-1 transition-transform" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-2xl font-medium text-white">Local Play</h2>
              <p className="text-sm sm:text-base text-indigo-200/80">
                Solo vs AI or pass-and-play on one device
              </p>
            </div>
          </button>

          {/* Online Room */}
          <button
            type="button"
            onClick={onChooseOnline}
            className="play-card rounded-3xl p-6 sm:p-7 text-left flex flex-col justify-between gap-6 group"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-500 text-slate-950 flex items-center justify-center shadow-lg shrink-0">
                <Globe className="w-7 h-7" />
              </div>
              <ArrowRight className="w-5 h-5 text-indigo-300 group-hover:text-cyan-300 group-hover:translate-x-1 transition-transform" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-2xl font-medium text-white">Online Room</h2>
              <p className="text-sm sm:text-base text-indigo-200/80">
                Create or join a live lobby with friends
              </p>
            </div>
          </button>
        </div>

        {/* Compact Continue Strip (NO duplicate Saves button) */}
        {recentUnfinished.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-medium text-indigo-200 px-1">
              Resume Recent
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {recentUnfinished.map((s) => {
                const manifest = getGameManifest(s.gameId);
                return (
                  <div
                    key={s.id}
                    className="play-glass rounded-2xl p-3.5 grid grid-cols-[auto_1fr_auto] items-center gap-3"
                  >
                    <GameIcon gameId={s.gameId} className="w-11 h-11 rounded-xl shrink-0" />
                    <div className="min-w-0">
                      <div className="text-base font-medium text-white truncate">
                        {manifest?.title || s.gameId}
                      </div>
                      <div className="text-sm text-indigo-200/75 flex items-center gap-2 truncate tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                          {s.playersConfig.length}
                        </span>
                        <span>•</span>
                        <span>{s.moveHistory.length}m</span>
                        {s.roomCode && (
                          <>
                            <span>•</span>
                            <span className="text-cyan-300 font-mono truncate">{s.roomCode}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onResumeSave(s)}
                        title="Resume"
                        className="w-9 h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0"
                      >
                        <Play className="w-4 h-4 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSave(s.id)}
                        title="Delete"
                        className="w-9 h-9 rounded-xl bg-white/8 hover:bg-rose-500/30 text-slate-300 hover:text-rose-200 border border-white/10 flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
