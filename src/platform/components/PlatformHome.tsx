import React, { useState } from 'react';
import {
  BookOpen,
  Download,
  FolderOpen,
  Gamepad2,
  HardDrive,
  Play,
  Plus,
  Sparkles,
  Trash2,
  User,
  Users,
  Wifi,
} from 'lucide-react';
import { ALL_GAME_MANIFESTS, getGameManifest } from '../../games/manifests';
import {
  GameManifest,
  RoomHistoryEntry,
  UniversalSaveRecord,
  UserProfile,
} from '../types';

interface PlatformHomeProps {
  profile: UserProfile;
  onUpdatePlayerName: (name: string) => void;
  saves: UniversalSaveRecord[];
  recentRooms: RoomHistoryEntry[];
  storagePersisted: boolean;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onSelectLocalGame: (gameId: string) => void;
  onResumeSave: (save: UniversalSaveRecord) => void;
  onDeleteSave: (saveId: string) => void;
  onCreateOrJoinRoom: (roomCode?: string) => void;
  onDeleteRoomHistory: (roomCode: string) => void;
  onOpenSaveManager: () => void;
}

export const PlatformHome: React.FC<PlatformHomeProps> = ({
  profile,
  onUpdatePlayerName,
  saves,
  recentRooms,
  storagePersisted,
  canInstallPwa,
  onInstallPwa,
  onSelectLocalGame,
  onResumeSave,
  onDeleteSave,
  onCreateOrJoinRoom,
  onDeleteRoomHistory,
  onOpenSaveManager,
}) => {
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [roomCodeInput, setRoomCodeInput] = useState('');

  const unfinishedSaves = saves.filter((s) => !s.isFinished).slice(0, 6);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateOrJoinRoom(roomCodeInput.trim() || undefined);
  };

  return (
    <div
      className="app-dvh w-screen overflow-y-auto overflow-x-hidden text-stone-100 flex flex-col items-center py-5 px-4"
      style={{
        backgroundImage: `linear-gradient(rgba(18, 12, 7, 0.86), rgba(10, 7, 4, 0.96)), url('/assets/ui/table2.png')`,
        backgroundRepeat: 'repeat',
      }}
    >
      <div className="max-w-6xl w-full flex flex-col gap-6 pb-10">
        {/* Platform Top Header */}
        <header className="bg-stone-900/95 border border-amber-600/40 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/icons/icon-192.png"
              alt="Play.oreki.co"
              className="w-14 h-14 rounded-2xl border-2 border-amber-500/80 shadow-lg shrink-0"
            />
            <div>
              <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-amber-100">
                PLAY.OREKI.CO
              </h1>
              <p className="text-sm sm:text-base text-stone-300">
                Модульная платформа настольных игр — с ИИ, на одном экране или по одной ссылке
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Local Nickname Input */}
            <div className="flex items-center gap-2 bg-stone-950/90 border border-stone-700 rounded-xl px-3 py-1.5">
              <User className="w-4 h-4 text-amber-400 shrink-0" />
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onBlur={() => onUpdatePlayerName(nameInput)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="Ваше имя"
                aria-label="Имя игрока"
                className="bg-transparent text-sm sm:text-base font-medium text-white w-32 sm:w-40 focus:outline-none"
              />
            </div>

            {canInstallPwa && (
              <button
                type="button"
                onClick={onInstallPwa}
                className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium shadow transition"
              >
                <Download className="w-4 h-4" />
                <span>Установить приложение</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSaveManager}
              className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 hover:border-amber-500/60 text-amber-100 text-sm font-medium transition"
            >
              <FolderOpen className="w-4 h-4 text-amber-400" />
              <span>Сохранения ({saves.length})</span>
            </button>
          </div>
        </header>

        {/* Online Room Entry + Recent Rooms */}
        <section className="bg-stone-900/90 border border-sky-600/45 rounded-3xl p-4 sm:p-5 shadow-xl flex flex-col gap-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sky-200">
                <Wifi className="w-5 h-5 text-sky-400" />
                <h2 className="text-lg sm:text-xl font-medium">
                  Онлайн-комната по одной ссылке
                </h2>
              </div>
              <p className="text-sm sm:text-base text-stone-300">
                Создайте общую комнату, отправьте ссылку друзьям и выбирайте любые игры внутри без переподключений.
              </p>
            </div>

            <form
              onSubmit={handleJoinSubmit}
              className="flex flex-wrap items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                placeholder="Код (например PLAY-7421)"
                className="bg-stone-950 border border-stone-700 rounded-xl px-3.5 py-2.5 text-sm sm:text-base font-mono font-medium text-amber-200 focus:outline-none focus:border-sky-500 w-52 sm:w-56"
              />
              <button
                type="submit"
                className="cursor-pointer px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm sm:text-base font-medium shadow-lg flex items-center gap-2 transition"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {roomCodeInput.trim() ? 'Войти в комнату' : 'Создать комнату'}
                </span>
              </button>
            </form>
          </div>

          {recentRooms.length > 0 && (
            <div className="pt-3 border-t border-stone-800/80 space-y-2">
              <div className="text-sm font-medium text-stone-400">
                Недавние комнаты:
              </div>
              <div className="flex flex-wrap gap-2">
                {recentRooms.map((room) => {
                  const lastGame = room.lastGameId ? getGameManifest(room.lastGameId) : null;
                  return (
                    <div
                      key={room.roomCode}
                      className="flex items-center gap-1.5 bg-stone-950/90 border border-stone-800 hover:border-sky-500/60 rounded-xl pl-3 pr-1.5 py-1.5 transition"
                    >
                      <button
                        type="button"
                        onClick={() => onCreateOrJoinRoom(room.roomCode)}
                        className="cursor-pointer flex items-center gap-2 text-left text-sm"
                      >
                        <span className="font-mono font-medium text-sky-300">
                          {room.roomCode}
                        </span>
                        {lastGame && (
                          <span className="text-stone-300">• {lastGame.titleRu}</span>
                        )}
                        {room.peerNames.length > 0 && (
                          <span className="text-stone-400 hidden sm:inline">
                            ({room.peerNames.slice(0, 3).join(', ')})
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoomHistory(room.roomCode)}
                        title="Убрать из списка недавних"
                        className="p-1 rounded-lg text-stone-500 hover:text-rose-300 hover:bg-rose-950/60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Continue Saved Games */}
        {unfinishedSaves.length > 0 && (
          <section className="bg-stone-900/90 border border-emerald-600/45 rounded-3xl p-4 sm:p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-200">
                <Play className="w-5 h-5 text-emerald-400 fill-current" />
                <h2 className="text-lg sm:text-xl font-medium">Продолжить партии</h2>
              </div>
              <button
                type="button"
                onClick={onOpenSaveManager}
                className="text-sm font-medium text-amber-300 hover:text-amber-200"
              >
                Все сохранения ({saves.length}) →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {unfinishedSaves.map((s) => {
                const manifest = getGameManifest(s.gameId);
                return (
                  <div
                    key={s.id}
                    className="bg-stone-950/90 border border-stone-800 hover:border-emerald-500/60 rounded-2xl p-3.5 flex flex-col justify-between gap-3 transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-medium text-amber-100 truncate">
                          {manifest?.titleRu || s.gameId}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-sm font-medium border shrink-0 ${
                            s.mode === 'webrtc'
                              ? 'bg-sky-950/80 border-sky-600/50 text-sky-200'
                              : 'bg-stone-900 border-stone-700 text-stone-300'
                          }`}
                        >
                          {s.mode === 'webrtc' ? s.roomCode || 'Онлайн' : 'Локально'}
                        </span>
                      </div>
                      <div className="text-sm text-stone-300 truncate">
                        {s.playersConfig.map((p) => p.name).join(', ')}
                      </div>
                      <div className="text-sm text-stone-400">
                        {s.slotType === 'manual' ? `Слот: ${s.name}` : 'Автосохранение'} • Ходов:{' '}
                        {s.moveHistory.length}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onResumeSave(s)}
                        className="cursor-pointer flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm flex items-center justify-center gap-1.5 shadow transition"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Продолжить</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSave(s.id)}
                        title="Удалить сохранение"
                        className="p-2 rounded-xl bg-stone-900 hover:bg-rose-950 text-stone-400 hover:text-rose-300 border border-stone-800"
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

        {/* Modular Games Catalog */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-amber-400" />
              <h2 className="text-xl font-medium text-amber-100">Библиотека игр</h2>
            </div>
            <div className="text-sm text-stone-400 flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-emerald-400" />
              <span>
                {storagePersisted
                  ? 'Постоянное хранилище браузера активно (PWA)'
                  : 'Офлайн-кэш и автосохранения активны'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ALL_GAME_MANIFESTS.map((game: GameManifest<unknown>) => {
              const isPlayable = game.status === 'playable';
              const gameSavesCount = saves.filter((s) => s.gameId === game.id && !s.isFinished).length;

              return (
                <div
                  key={game.id}
                  className={`rounded-3xl border p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xl transition ${
                    isPlayable
                      ? 'bg-stone-900/95 border-amber-500/60 hover:border-amber-400'
                      : 'bg-stone-900/70 border-stone-800 opacity-85'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {game.coverImage ? (
                          <img
                            src={game.coverImage}
                            alt={game.titleRu}
                            className="w-14 h-14 rounded-2xl object-cover border-2 shrink-0"
                            style={{ borderColor: game.accentHex }}
                          />
                        ) : (
                          <div
                            className="w-14 h-14 rounded-2xl border-2 flex items-center justify-center bg-stone-950 text-amber-200 shrink-0"
                            style={{ borderColor: game.accentHex }}
                          >
                            <Sparkles className="w-6 h-6" style={{ color: game.accentHex }} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="text-lg font-medium text-amber-100 truncate">
                            {game.titleRu}
                          </h3>
                          <div className="text-sm text-stone-400 truncate">
                            {game.subtitleEn}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-sm font-medium border shrink-0 ${
                          isPlayable
                            ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-300'
                            : 'bg-stone-950 border-stone-700 text-stone-400'
                        }`}
                      >
                        {isPlayable ? 'Доступна' : `Этап ${game.releaseStage}`}
                      </span>
                    </div>

                    <p className="text-sm text-stone-300 leading-relaxed">
                      {game.shortDescriptionRu}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-sm text-stone-400">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-stone-950 border border-stone-800">
                        <Users className="w-3.5 h-3.5 text-amber-400" />
                        {game.minPlayers === game.maxPlayers
                          ? `${game.minPlayers} игрока`
                          : `${game.minPlayers}–${game.maxPlayers} игроков`}
                      </span>
                      {gameSavesCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-950/60 border border-emerald-600/50 text-emerald-300">
                          <BookOpen className="w-3.5 h-3.5" />
                          Сохранений: {gameSavesCount}
                        </span>
                      )}
                    </div>
                  </div>

                  {isPlayable ? (
                    <button
                      type="button"
                      onClick={() => onSelectLocalGame(game.id)}
                      className="cursor-pointer w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-medium text-base flex items-center justify-center gap-2 shadow transition"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Играть (ИИ / Локально)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2.5 px-4 rounded-xl bg-stone-950/70 border border-stone-800 text-stone-500 font-medium text-sm cursor-not-allowed"
                    >
                      Модуль запланирован (Этап {game.releaseStage})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
