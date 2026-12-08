import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, User } from 'lucide-react';
import { useI18n } from '../i18n';

interface IdentityStepProps {
  initialName: string;
  pendingRoomCode?: string | null;
  onSubmitName: (name: string) => void;
  onBack?: () => void;
}

export const IdentityStep: React.FC<IdentityStepProps> = ({
  initialName,
  pendingRoomCode = null,
  onSubmitName,
  onBack,
}) => {
  const { t } = useI18n();
  const [name, setName] = useState(
    initialName === 'Player' || initialName === 'Игрок' ? '' : initialName
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitName(name.trim() || t('app.defaultPlayer'));
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="play-glass w-full max-w-md rounded-3xl p-6 sm:p-8 flex flex-col items-center gap-6 text-center"
      >
        {onBack && (
          <div className="w-full flex items-center justify-start">
            <button
              type="button"
              data-nav-back="true"
              onClick={onBack}
              className="play-chip h-9 px-3 rounded-xl text-sm font-medium inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('nav.back')}</span>
            </button>
          </div>
        )}

        <img
          src="/icons/icon.svg?v=3"
          alt="PLAY"
          width={80}
          height={80}
          className="w-20 h-20"
        />

        <div className="space-y-1">
          <h1 className="play-text text-2xl sm:text-3xl font-medium tracking-tight">
            {pendingRoomCode
              ? t('identity.joinTitle', { code: pendingRoomCode })
              : t('identity.defaultTitle')}
          </h1>
          <p className="play-text-muted text-sm">
            {t('identity.subtitle')}
          </p>
        </div>

        <div className="w-full relative">
          <User className="w-5 h-5 text-orange-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            maxLength={24}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('identity.placeholder')}
            className="play-input w-full rounded-2xl pl-11 pr-4 py-3 text-base"
          />
        </div>

        <button
          type="submit"
          data-autofocus="primary"
          className="play-gradient-btn w-full h-12 rounded-2xl font-medium text-base inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <span>
            {pendingRoomCode
              ? t('identity.enterRoom', { code: pendingRoomCode })
              : t('identity.continue')}
          </span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
};
