import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
import { useI18n } from '../i18n';
import { RoomHistoryEntry } from '../types';

interface RoomEntryStepProps {
  recentRooms: RoomHistoryEntry[];
  onCreateRoom: () => void;
  onJoinRoom: (roomCode: string) => void;
  onDeleteRoomHistory: (roomCode: string) => void;
  onBack: () => void;
}

export const RoomEntryStep: React.FC<RoomEntryStepProps> = ({
  recentRooms,
  onCreateRoom,
  onJoinRoom,
  onDeleteRoomHistory,
  onBack,
}) => {
  const { t } = useI18n();
  const [code, setCode] = useState('');

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    onJoinRoom(cleaned);
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="play-glass w-full max-w-lg rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            data-nav-back="true"
            onClick={onBack}
            className="play-chip h-9 px-3 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('nav.back')}</span>
          </button>
          <h1 className="play-text text-xl sm:text-2xl font-medium truncate">{t('roomEntry.title')}</h1>
          <div className="w-16 shrink-0" />
        </div>

        <button
          type="button"
          data-autofocus="primary"
          onClick={onCreateRoom}
          className="play-gradient-btn w-full h-13 rounded-2xl font-medium text-base inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-5 h-5" />
          <span>{t('roomEntry.create')}</span>
        </button>

        <div className="flex items-center gap-3 text-sm play-text-muted">
          <div className="h-px flex-1 play-divider-bg" />
          <span>{t('roomEntry.orJoin')}</span>
          <div className="h-px flex-1 play-divider-bg" />
        </div>

        <form onSubmit={handleJoin} className="grid grid-cols-[1fr_auto] gap-2.5">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="PLAY-1234"
            className="play-input rounded-xl px-4 h-11 text-base font-mono min-w-0"
          />
          <button
            type="submit"
            disabled={!code.trim()}
            className="w-28 h-11 rounded-xl bg-orange-400 hover:bg-orange-300 disabled:opacity-40 text-zinc-950 font-medium text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>{t('roomEntry.join')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {recentRooms.length > 0 && (
          <div className="pt-2 border-t play-divider space-y-2.5">
            <div className="play-text-muted text-sm font-medium">{t('roomEntry.recent')}</div>
            <div className="flex flex-wrap gap-2">
              {recentRooms.map((room) => (
                <div
                  key={room.roomCode}
                  className="play-surface inline-flex items-center gap-2 rounded-xl pl-2.5 pr-1.5 py-1.5 transition"
                >
                  <button
                    type="button"
                    onClick={() => onJoinRoom(room.roomCode)}
                    className="play-text inline-flex items-center gap-2 text-sm font-medium"
                  >
                    {room.lastGameId && (
                      <GameIcon gameId={room.lastGameId} className="w-5 h-5 rounded-md shrink-0" />
                    )}
                    <span className="play-code-text font-mono">{room.roomCode}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRoomHistory(room.roomCode)}
                    title={t('roomEntry.remove')}
                    className="play-text-muted w-6 h-6 rounded-lg hover:text-rose-400 hover:bg-rose-500/20 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
