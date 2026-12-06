import React, { useState } from 'react';
import { ArrowRight, User } from 'lucide-react';

interface IdentityStepProps {
  initialName: string;
  pendingRoomCode?: string | null;
  onSubmitName: (name: string) => void;
}

export const IdentityStep: React.FC<IdentityStepProps> = ({
  initialName,
  pendingRoomCode = null,
  onSubmitName,
}) => {
  const [name, setName] = useState(initialName === 'Player' ? '' : initialName);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitName(name.trim() || 'Player');
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="play-glass w-full max-w-md rounded-3xl p-6 sm:p-8 flex flex-col items-center gap-6 text-center"
      >
        <img
          src="/icons/icon.svg?v=3"
          alt="PLAY"
          width={80}
          height={80}
          className="w-20 h-20 drop-shadow-[0_10px_28px_rgba(246,129,92,0.35)]"
        />

        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-medium text-white tracking-tight">
            {pendingRoomCode ? `Join ${pendingRoomCode}` : "Who's playing?"}
          </h1>
          <p className="text-sm text-zinc-400">
            Choose a nickname visible to other players
          </p>
        </div>

        <div className="w-full relative">
          <User className="w-5 h-5 text-orange-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            maxLength={24}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your nickname"
            className="w-full bg-zinc-950/75 border border-white/15 focus:border-orange-400 rounded-2xl pl-11 pr-4 py-3 text-base text-white placeholder-zinc-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="play-gradient-btn w-full h-12 rounded-2xl font-medium text-base inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <span>{pendingRoomCode ? `Enter ${pendingRoomCode}` : 'Continue'}</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
};
