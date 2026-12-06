import React, { useState } from 'react';
import {
  Check,
  Edit3,
  FolderOpen,
  Globe,
  Monitor,
  Play,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { ACTIVE_GAME_MANIFESTS, getGameManifest } from '../../games/manifests';
import { getPlatformColorMeta } from '../colors';
import { useDialogBackHandler } from '../dialogBackStack';
import { useI18n } from '../i18n';
import { UniversalSaveRecord } from '../types';

interface SaveManagerModalProps {
  saves: UniversalSaveRecord[];
  activeRoomContext?: {
    roomCode: string;
    isHost: boolean;
    connectedCount: number;
  } | null;
  initialGameFilter?: string;
  onResumeLocal: (save: UniversalSaveRecord) => void;
  onJoinRoom?: (roomCode: string) => void;
  onResumeInRoom?: (save: UniversalSaveRecord) => void;
  onRename: (id: string, newName: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

export const SaveManagerModal: React.FC<SaveManagerModalProps> = ({
  saves,
  activeRoomContext = null,
  initialGameFilter = 'all',
  onResumeLocal,
  onJoinRoom,
  onResumeInRoom,
  onRename,
  onDelete,
  onClose,
}) => {
  useDialogBackHandler(true, onClose);
  const { t, localize, formatDateTime } = useI18n();
  const [gameFilter, setGameFilter] = useState<string>(initialGameFilter);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const filtered = saves.filter(
    (s) => gameFilter === 'all' || s.gameId === gameFilter
  );

  const autosaves = filtered.filter((s) => s.slotType === 'autosave');
  const manuals = filtered.filter((s) => s.slotType === 'manual');
  const showGameFilterTabs = ACTIVE_GAME_MANIFESTS.length > 1;

  const renderCard = (s: UniversalSaveRecord) => {
    const manifest = getGameManifest(s.gameId);
    const isEditing = editingId === s.id;
    const humanCount = s.playersConfig.filter((p) => !p.isAI).length;
    const canPushToRoom =
      activeRoomContext &&
      activeRoomContext.isHost &&
      onResumeInRoom &&
      humanCount >= activeRoomContext.connectedCount &&
      (!manifest || humanCount <= manifest.maxPlayers);

    return (
      <div
        key={s.id}
        className="play-surface rounded-2xl p-3.5 grid grid-cols-1 sm:grid-cols-[1fr_auto] items-center gap-3 transition"
      >
        <div className="grid grid-cols-[auto_1fr] items-center gap-3 min-w-0">
          <GameIcon gameId={s.gameId} className="w-11 h-11 rounded-xl shrink-0" />

          <div className="min-w-0 space-y-1">
            {isEditing ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={draftName}
                  autoFocus
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && draftName.trim()) {
                      void onRename(s.id, draftName.trim());
                      setEditingId(null);
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      setEditingId(null);
                    }
                  }}
                  className="play-input flex-1 min-w-0 rounded-lg px-2.5 h-8 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (draftName.trim()) {
                      void onRename(s.id, draftName.trim());
                    }
                    setEditingId(null);
                  }}
                  className="w-8 h-8 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 flex items-center justify-center shrink-0"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="play-text text-base font-medium truncate">
                  {s.name}
                </span>
                <span className="play-chip px-2 py-0.5 rounded-md text-sm inline-flex items-center gap-1 shrink-0">
                  {s.mode === 'webrtc' ? (
                    <>
                      <Globe className="w-3.5 h-3.5 text-orange-500" />
                      <span className="play-code-text font-mono">
                        {s.roomCode || t('saves.online')}
                      </span>
                    </>
                  ) : (
                    <>
                      <Monitor className="w-3.5 h-3.5 text-amber-500" />
                      <span>{t('saves.local')}</span>
                    </>
                  )}
                </span>
              </div>
            )}

            <div className="play-text-secondary flex flex-wrap items-center gap-2.5 text-sm tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <span>{s.playersConfig.length}</span>
              </span>

              <span
                className="inline-flex items-center gap-1"
                title={s.playersConfig.map((p) => p.name).join(', ')}
              >
                {s.playersConfig.slice(0, 6).map((p, idx) => (
                  <span
                    key={idx}
                    className="w-2.5 h-2.5 rounded-full inline-block ring-1 ring-black/25"
                    style={{ backgroundColor: getPlatformColorMeta(p.color).hex }}
                  />
                ))}
              </span>

              <span className="play-text-muted">•</span>
              <span>{t('saves.moves', { count: s.moveHistory.length })}</span>
              <span className="play-text-muted">•</span>
              <span className="play-text-muted">
                {formatDateTime(s.updatedAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          {!activeRoomContext &&
            (s.mode === 'webrtc' && s.roomCode && onJoinRoom ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onJoinRoom(s.roomCode!)}
                  className="min-w-[7.25rem] px-3 h-9 rounded-xl bg-orange-400 hover:bg-orange-300 text-zinc-950 text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow shrink-0"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('saves.joinRoom')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onResumeLocal(s)}
                  title={t('saves.playLocal')}
                  className="play-chip w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                >
                  <Monitor className="w-4 h-4 text-amber-500" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onResumeLocal(s)}
                className="min-w-[7.25rem] px-3 h-9 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>{t('saves.resume')}</span>
              </button>
            ))}

          {activeRoomContext &&
            (canPushToRoom ? (
              <button
                type="button"
                onClick={() => onResumeInRoom?.(s)}
                className="min-w-[8rem] px-3 h-9 rounded-xl bg-orange-400 hover:bg-orange-300 text-zinc-950 text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow shrink-0"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>{t('saves.loadHere')}</span>
              </button>
            ) : (
              <span className="play-text-muted text-sm px-2 whitespace-nowrap">
                {activeRoomContext.isHost
                  ? t('saves.needsSeats', { count: activeRoomContext.connectedCount })
                  : t('saves.hostOnly')}
              </span>
            ))}

          <button
            type="button"
            onClick={() => {
              setEditingId(s.id);
              setDraftName(s.name);
            }}
            title={t('saves.rename')}
            className="play-chip w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          >
            <Edit3 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => void onDelete(s.id)}
            title={t('saves.delete')}
            className="play-chip w-9 h-9 rounded-xl hover:text-rose-400 flex items-center justify-center shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="play-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 play-modal-backdrop-enter"
      onClick={onClose}
    >
      <div
        className="play-glass max-w-3xl w-full max-h-[86dvh] rounded-3xl p-5 sm:p-6 flex flex-col gap-4 play-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b play-divider pb-3">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-amber-500" />
            <h2 className="play-text text-xl font-medium">{t('saves.title')}</h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="play-chip w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {showGameFilterTabs && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setGameFilter('all')}
              className={`h-8 px-3 rounded-lg text-sm font-medium border transition ${
                gameFilter === 'all'
                  ? 'bg-orange-400 text-zinc-950 border-orange-300'
                  : 'play-chip'
              }`}
            >
              {t('saves.all')}
            </button>
            {ACTIVE_GAME_MANIFESTS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setGameFilter(m.id)}
                className={`h-8 px-3 rounded-lg text-sm font-medium border transition ${
                  gameFilter === m.id
                    ? 'bg-orange-400 text-zinc-950 border-orange-300'
                    : 'play-chip'
                }`}
              >
                {localize(m.title)}
              </button>
            ))}
          </div>
        )}

        <div className="overflow-y-auto space-y-5 pr-1 flex-1">
          {filtered.length === 0 ? (
            <div className="play-text-muted text-center py-12 text-base">
              {t('saves.empty')}
            </div>
          ) : (
            <>
              {autosaves.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium text-emerald-500 uppercase tracking-wider">
                    {t('saves.autosaves', { count: autosaves.length })}
                  </h3>
                  <div className="space-y-2">{autosaves.map(renderCard)}</div>
                </section>
              )}

              {manuals.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium text-amber-500 uppercase tracking-wider">
                    {t('saves.manuals', { count: manuals.length })}
                  </h3>
                  <div className="space-y-2">{manuals.map(renderCard)}</div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
