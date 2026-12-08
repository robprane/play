import React, { useState } from 'react';
import { Check, User } from 'lucide-react';
import { useDialogBackHandler } from '../dialogBackStack';
import { useI18n } from '../i18n';

interface IdentityModalProps {
  variant?: 'platform' | 'game';
  initialName: string;
  onSubmitName: (name: string) => void;
  onClose: () => void;
}

export const IdentityModal: React.FC<IdentityModalProps> = ({
  variant = 'platform',
  initialName,
  onSubmitName,
  onClose,
}) => {
  const { t } = useI18n();
  const isGame = variant !== 'platform';
  const [name, setName] = useState(
    initialName === 'Player' || initialName === 'Игрок' ? '' : initialName
  );

  useDialogBackHandler(true, onClose, { closeOnEscapeInInput: true });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitName(name.trim() || t('app.defaultPlayer'));
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 play-modal-backdrop-enter ${
        isGame ? 'game-modal-backdrop' : 'play-backdrop'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('nav.editName')}
        className={`rounded-2xl sm:rounded-3xl max-w-md w-full p-5 space-y-4 play-modal-enter ${
          isGame ? 'game-modal' : 'play-glass'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between gap-3 pb-3 border-b ${
            isGame ? 'game-divider' : 'play-divider'
          }`}
        >
          <h2
            className={`text-xl font-medium flex items-center gap-2 min-w-0 truncate ${
              isGame ? 'game-text' : 'play-text'
            }`}
          >
            <User
              className={`w-5 h-5 shrink-0 ${
                isGame ? 'game-accent-text' : 'text-orange-500'
              }`}
            />
            <span className="truncate">{t('nav.editName')}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className={`min-w-[6rem] px-3 h-9 rounded-xl text-sm font-medium inline-flex items-center justify-center whitespace-nowrap shrink-0 ${
              isGame ? 'game-control' : 'play-chip'
            }`}
          >
            {t('nav.close')}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className={`text-sm ${isGame ? 'game-text-muted' : 'play-text-muted'}`}>
            {t('identity.subtitle')}
          </p>

          <div className="relative">
            <User
              className={`w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                isGame ? 'game-accent-text' : 'text-orange-500'
              }`}
            />
            <input
              type="text"
              maxLength={24}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('identity.placeholder')}
              className={`w-full rounded-2xl pl-11 pr-4 py-3 text-base ${
                isGame ? 'game-input' : 'play-input'
              }`}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`h-11 px-4 rounded-xl text-sm font-medium inline-flex items-center justify-center whitespace-nowrap ${
                isGame ? 'game-control' : 'play-chip'
              }`}
            >
              {t('nav.close')}
            </button>
            <button
              type="submit"
              data-autofocus="primary"
              className={`flex-1 h-11 px-4 rounded-xl font-medium text-sm sm:text-base inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                isGame
                  ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 shadow'
                  : 'play-gradient-btn'
              }`}
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{t('nav.save')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
