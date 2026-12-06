import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import { GameIcon } from '../../games/GameIcon';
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
            onClick={onBack}
            className="h-9 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/14 text-zinc-200 text-sm font-medium inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-medium text-white">Online Room</h1>
          <div className="w-16" />
        </div>

        <button
          type="button"
          onClick={onCreateRoom}
          className="play-gradient-btn w-full h-13 rounded-2xl font-medium text-base inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-5 h-5" />
          <span>Create New Room</span>
        </button>

        <div className="flex items-center gap-3 text-sm text-zinc-400">
          <div className="h-px flex-1 bg-white/12" />
          <span>or join by code</span>
          <div className="h-px flex-1 bg-white/12" />
        </div>

        <form onSubmit={handleJoin} className="grid grid-cols-[1fr_auto] gap-2.5">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="PLAY-1234"
            className="bg-zinc-950/75 border border-white/15 focus:border-orange-400 rounded-xl px-4 h-11 text-base font-mono text-white placeholder-zinc-500 focus:outline-none min-w-0"
          />
          <button
            type="submit"
            disabled={!code.trim()}
            className="w-28 h-11 rounded-xl bg-orange-400 hover:bg-orange-300 disabled:opacity-40 text-zinc-950 font-medium text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>Join</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {recentRooms.length > 0 && (
          <div className="pt-2 border-t border-white/10 space-y-2.5">
            <div className="text-sm font-medium text-zinc-400">Recent Rooms</div>
            <div className="flex flex-wrap gap-2">
              {recentRooms.map((room) => (
                <div
                  key={room.roomCode}
                  className="inline-flex items-center gap-2 bg-zinc-950/65 border border-white/12 hover:border-orange-400/50 rounded-xl pl-2.5 pr-1.5 py-1.5 transition"
                >
                  <button
                    type="button"
                    onClick={() => onJoinRoom(room.roomCode)}
                    className="inline-flex items-center gap-2 text-sm font-medium text-white"
                  >
                    {room.lastGameId && (
                      <GameIcon gameId={room.lastGameId} className="w-5 h-5 rounded-md shrink-0" />
                    )}
                    <span className="font-mono text-orange-300">{room.roomCode}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRoomHistory(room.roomCode)}
                    title="Remove"
                    className="w-6 h-6 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-500/20 flex items-center justify-center"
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
