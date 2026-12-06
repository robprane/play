import React, { useState } from 'react';
import { Check, Copy, Crown, LogOut, MessageCircle, X } from 'lucide-react';
import { useI18n } from '../i18n';
import { ConnectedPeerInfo, PlatformMultiplayerManager } from '../MultiplayerSync';

interface RoomBannerProps {
  mpManager: PlatformMultiplayerManager;
  roomCode: string;
  connectedPeers: ConnectedPeerInfo[];
  isHost: boolean;
  hostPeerId: string;
  reactionPickMode: boolean;
  onToggleReactionPickMode: () => void;
  onTransferHost: (peerId: string) => void;
  onLeaveRoom: () => void;
  insideGameTheme?: boolean;
}

export const RoomBanner: React.FC<RoomBannerProps> = ({
  mpManager,
  roomCode,
  connectedPeers,
  isHost,
  hostPeerId,
  reactionPickMode,
  onToggleReactionPickMode,
  onTransferHost,
  onLeaveRoom,
  insideGameTheme = false,
}) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/room/${encodeURIComponent(roomCode)}`
      : `/room/${roomCode}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const peers = [
    {
      peerId: mpManager.localPeer.peerId,
      name: mpManager.localPeer.playerName,
      isLocal: true,
    },
    ...connectedPeers.map((p) => ({
      peerId: p.peerId,
      name: p.playerName,
      isLocal: false,
    })),
  ];

  return (
    <div
      className={`rounded-2xl p-3.5 grid grid-cols-1 lg:grid-cols-[auto_1fr_auto] items-center gap-3 transition-[background-color,border-color,color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        insideGameTheme ? 'game-panel' : 'play-glass'
      }`}
    >
      {/* Room Code + Copy Link */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <div
          className={`px-3 h-9 rounded-xl inline-flex items-center font-mono text-sm font-medium tracking-wide border ${
            insideGameTheme ? 'game-accent-badge' : 'play-accent-pill'
          }`}
        >
          {roomCode}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`min-w-[8rem] px-3 h-9 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
            copied
              ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
              : insideGameTheme
                ? 'game-control'
                : 'play-chip'
          }`}
        >
          {copied ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 shrink-0" />}
          <span>{copied ? t('room.copied') : t('room.copyLink')}</span>
        </button>
      </div>

      {/* Peer Badges */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        {peers.map((peer) => {
          const peerIsHost = peer.peerId === hostPeerId;
          return (
            <div
              key={peer.peerId}
              className={`h-8 px-2.5 rounded-lg border text-sm font-medium inline-flex items-center gap-1.5 ${
                peerIsHost
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-600 dark:text-amber-400'
                  : insideGameTheme
                    ? 'game-surface game-text-secondary'
                    : 'play-surface play-text-secondary'
              }`}
            >
              {peerIsHost && (
                <Crown className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="truncate max-w-[9rem]">
                {peer.name}
                {peer.isLocal ? t('players.youSuffix') : ''}
              </span>
              {isHost && !peer.isLocal && !peerIsHost && (
                <button
                  type="button"
                  onClick={() => onTransferHost(peer.peerId)}
                  title={t('room.makeHost')}
                  className="ml-0.5 p-0.5 rounded hover:bg-amber-500/30 opacity-75 hover:opacity-100"
                >
                  <Crown className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Single Room React button + Leave button */}
      <div className="flex items-center justify-end gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleReactionPickMode}
          title={t('room.reactTitle')}
          className={`min-w-[7rem] px-3 h-9 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
            reactionPickMode
              ? 'bg-amber-400 border-amber-300 text-zinc-950'
              : insideGameTheme
                ? 'game-control'
                : 'play-chip'
          }`}
        >
          {reactionPickMode ? (
            <>
              <X className="w-4 h-4 shrink-0" />
              <span>{t('room.cancel')}</span>
            </>
          ) : (
            <>
              <MessageCircle className="w-4 h-4 text-orange-500 shrink-0" />
              <span>{t('room.react')}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onLeaveRoom}
          className="min-w-[6rem] px-3 h-9 rounded-xl bg-rose-500/18 hover:bg-rose-500/30 border border-rose-500/45 text-rose-600 dark:text-rose-400 text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>{t('room.leave')}</span>
        </button>
      </div>
    </div>
  );
};
