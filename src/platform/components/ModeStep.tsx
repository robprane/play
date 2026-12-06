import React from 'react';
import { ArrowRight, FolderOpen, Globe, Monitor, Play, Trash2, Users } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { getGameManifest } from '../../games/manifests';
import { useI18n } from '../i18n';
import { UniversalSaveRecord } from '../types';

interface ModeStepProps {
  unfinishedSaves: UniversalSaveRecord[];
  totalSavesCount: number;
  onChooseLocal: () => void;
  onChooseOnline: () => void;
  onResumeSave: (save: UniversalSaveRecord) => void;
  onDeleteSave: (saveId: string) => void;
  onOpenSaveManager: () => void;
}

export const ModeStep: React.FC<ModeStepProps> = ({
  unfinishedSaves,
  totalSavesCount,
  onChooseLocal,
  onChooseOnline,
  onResumeSave,
  onDeleteSave,
  onOpenSaveManager,
}) => {
  const { t, localize } = useI18n();
  const recentUnfinished = unfinishedSaves.slice(0, 3);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl flex flex-col gap-8">
        <div className="text-center space-y-1">
          <h1 className="play-text text-3xl sm:text-4xl font-medium tracking-tight">
            {t('mode.title')}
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
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 flex items-center justify-center shadow-lg shrink-0">
                <Monitor className="w-7 h-7" />
              </div>
              <ArrowRight className="play-text-muted w-5 h-5 group-hover:text-orange-500 group-hover:translate-x-1 transition-transform" />
            </div>

            <div className="space-y-1.5">
              <h2 className="play-text text-2xl font-medium">{t('mode.localTitle')}</h2>
              <p className="play-text-muted text-sm sm:text-base">
                {t('mode.localDesc')}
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
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-400 to-rose-500 text-zinc-950 flex items-center justify-center shadow-lg shrink-0">
                <Globe className="w-7 h-7" />
              </div>
              <ArrowRight className="play-text-muted w-5 h-5 group-hover:text-rose-500 group-hover:translate-x-1 transition-transform" />
            </div>

            <div className="space-y-1.5">
              <h2 className="play-text text-2xl font-medium">{t('mode.onlineTitle')}</h2>
              <p className="play-text-muted text-sm sm:text-base">
                {t('mode.onlineDesc')}
              </p>
            </div>
          </button>
        </div>

        {totalSavesCount > 0 && (
          <section className="space-y-3">
            {recentUnfinished.length > 0 ? (
              <>
                <div className="flex items-center justify-between gap-3 px-1">
                  <h2 className="play-text-secondary text-base font-medium">
                    {t('mode.resumeRecent')}
                  </h2>
                  <button
                    type="button"
                    onClick={onOpenSaveManager}
                    className="play-chip h-9 px-3.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap tabular-nums shrink-0"
                  >
                    <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>{t('mode.allSaves', { count: totalSavesCount })}</span>
                  </button>
                </div>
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
                          <div className="play-text text-base font-medium truncate">
                            {manifest ? localize(manifest.title) : s.gameId}
                          </div>
                          <div className="play-text-muted text-sm flex items-center gap-2 truncate tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                              {s.playersConfig.length}
                            </span>
                            <span>•</span>
                            <span>{t('mode.movesShort', { count: s.moveHistory.length })}</span>
                            {s.roomCode && (
                              <>
                                <span>•</span>
                                <span className="play-code-text font-mono truncate">{s.roomCode}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onResumeSave(s)}
                            title={
                              s.mode === 'webrtc' && s.roomCode
                                ? t('mode.joinRoom')
                                : t('mode.resume')
                            }
                            className={`w-9 h-9 rounded-xl text-zinc-950 flex items-center justify-center shrink-0 ${
                              s.mode === 'webrtc' && s.roomCode
                                ? 'bg-orange-400 hover:bg-orange-300'
                                : 'bg-emerald-500 hover:bg-emerald-400'
                            }`}
                          >
                            {s.mode === 'webrtc' && s.roomCode ? (
                              <Globe className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4 fill-current" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSave(s.id)}
                            title={t('mode.delete')}
                            className="play-chip w-9 h-9 rounded-xl hover:text-rose-400 flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={onOpenSaveManager}
                  className="play-chip h-10 px-4 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap tabular-nums"
                >
                  <FolderOpen className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>{t('mode.savedGames', { count: totalSavesCount })}</span>
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
