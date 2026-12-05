import React, { useState } from 'react';
import {
  Edit3,
  FolderOpen,
  Play,
  Trash2,
  Wifi,
  Monitor,
  Check,
  X,
  HardDrive,
} from 'lucide-react';
import { getGameManifest, ALL_GAME_MANIFESTS } from '../../games/manifests';
import { UniversalSaveRecord } from '../types';

interface SaveManagerModalProps {
  saves: UniversalSaveRecord[];
  storagePersisted: boolean;
  /** Non-null when opened by the Host inside an active online room */
  activeRoomContext?: {
    roomCode: string;
    isHost: boolean;
    connectedCount: number; // total peers including host
  } | null;
  initialGameFilter?: string;
  onResumeLocal: (save: UniversalSaveRecord) => void;
  onResumeInRoom?: (save: UniversalSaveRecord) => void;
  onRename: (id: string, newName: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

export const SaveManagerModal: React.FC<SaveManagerModalProps> = ({
  saves,
  storagePersisted,
  activeRoomContext = null,
  initialGameFilter = 'all',
  onResumeLocal,
  onResumeInRoom,
  onRename,
  onDelete,
  onClose,
}) => {
  const [gameFilter, setGameFilter] = useState<string>(initialGameFilter);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const filtered = saves.filter(
    (s) => gameFilter === 'all' || s.gameId === gameFilter
  );

  const autosaves = filtered.filter((s) => s.slotType === 'autosave');
  const manuals = filtered.filter((s) => s.slotType === 'manual');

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
        className="bg-stone-950/90 border border-stone-800 hover:border-amber-500/40 rounded-xl p-3 flex flex-col gap-2 transition"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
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
                      setEditingId(null);
                    }
                  }}
                  className="flex-1 min-w-0 bg-stone-900 border border-amber-500 rounded-lg px-2.5 py-1 text-sm text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (draftName.trim()) {
                      void onRename(s.id, draftName.trim());
                    }
                    setEditingId(null);
                  }}
                  className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-medium text-amber-100 truncate">
                  {s.name}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-stone-800 border border-stone-700 text-sm text-stone-300">
                  {manifest?.titleRu || s.gameId}
                </span>
                {s.mode === 'webrtc' ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-950/80 border border-sky-600/50 text-sky-200 text-sm">
                    <Wifi className="w-3.5 h-3.5" />
                    {s.roomCode || 'Онлайн'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-900 border border-stone-700 text-stone-300 text-sm">
                    <Monitor className="w-3.5 h-3.5" />
                    Локально
                  </span>
                )}
              </div>
            )}

            <div className="text-sm text-stone-400 mt-1 truncate">
              {s.playersConfig.map((p) => p.name).join(', ')} • Ходов: {s.moveHistory.length}{' '}
              {s.summaryText ? `• ${s.summaryText}` : ''}
            </div>
            <div className="text-sm text-stone-500">
              Обновлено: {new Date(s.updatedAt).toLocaleString('ru-RU')}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingId(s.id);
                setDraftName(s.name);
              }}
              title="Переименовать"
              className="p-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-amber-300 border border-stone-800"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void onDelete(s.id)}
              title="Удалить сохранение"
              className="p-2 rounded-lg bg-stone-900 hover:bg-rose-950 text-stone-400 hover:text-rose-300 border border-stone-800"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {!activeRoomContext && (
            <button
              type="button"
              onClick={() => onResumeLocal(s)}
              className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium shadow transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>
                {s.mode === 'webrtc' ? 'Продолжить локально (конвертация)' : 'Продолжить'}
              </span>
            </button>
          )}

          {activeRoomContext && (
            <>
              {canPushToRoom ? (
                <button
                  type="button"
                  onClick={() => onResumeInRoom?.(s)}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium shadow transition"
                >
                  <Wifi className="w-3.5 h-3.5" />
                  <span>
                    {s.mode === 'local'
                      ? `Запустить в комнате (${activeRoomContext.roomCode})`
                      : 'Продолжить в этой комнате'}
                  </span>
                </button>
              ) : (
                <span className="text-sm text-stone-400">
                  {activeRoomContext.isHost
                    ? `Нужно слотов для людей ≥ ${activeRoomContext.connectedCount} (в сохранении: ${humanCount})`
                    : 'Запустить в комнате может только хост'}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="max-w-3xl w-full max-h-[88dvh] bg-stone-900 border-2 border-amber-600/50 rounded-3xl p-5 shadow-2xl flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-xl font-medium text-amber-100">Менеджер сохранений</h2>
              <div className="text-sm text-stone-400 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  IndexedDB ({saves.length} сохр. без лимита) •{' '}
                  {storagePersisted
                    ? 'Защищено от очистки браузером'
                    : 'Локальное хранилище браузера'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Game Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setGameFilter('all')}
            className={`px-3 py-1 rounded-lg text-sm font-medium border transition ${
              gameFilter === 'all'
                ? 'bg-amber-500 text-stone-950 border-amber-400'
                : 'bg-stone-950 text-stone-300 border-stone-800 hover:border-stone-600'
            }`}
          >
            Все игры
          </button>
          {ALL_GAME_MANIFESTS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setGameFilter(m.id)}
              className={`px-3 py-1 rounded-lg text-sm font-medium border transition ${
                gameFilter === m.id
                  ? 'bg-amber-500 text-stone-950 border-amber-400'
                  : 'bg-stone-950 text-stone-300 border-stone-800 hover:border-stone-600'
              }`}
            >
              {m.titleRu}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto space-y-5 pr-1 flex-1">
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-stone-400 text-base">
              Пока нет сохранённых партий. Они появляются автоматически после первого хода.
            </div>
          ) : (
            <>
              {autosaves.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-base font-medium text-emerald-300">
                    Автосохранения ({autosaves.length})
                  </h3>
                  <div className="space-y-2">{autosaves.map(renderCard)}</div>
                </section>
              )}

              {manuals.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-base font-medium text-amber-300">
                    Ручные сохранения ({manuals.length})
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
