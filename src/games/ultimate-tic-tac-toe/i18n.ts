import { createGameTranslator } from '../../platform/i18n';

const UTTT_MESSAGES_EN = {
  // Setup Options
  'setup.title': 'Meta-Board Rules',
  'setup.rules': 'Rules',
  'setup.summaryClassic': '9×9 Meta • Free Choice on Won',
  'setup.summaryStrict': '9×9 Meta • Play in Won Allowed',
  'setup.freeChoiceTitle': 'Free Choice When Sent to Won Board',
  'setup.freeChoiceDesc':
    'If your move points to an already won or drawn mini-board, your opponent can play in any open mini-board.',
  'setup.tiebreakTitle': 'Sub-Board Tiebreak',
  'setup.tiebreakDesc':
    'If no 3-in-a-row meta-line exists when no legal moves remain, the player with more won mini-boards wins.',
  'setup.on': 'On',
  'setup.off': 'Off',

  // Rules Modal
  'rules.title': 'How to Play Ultimate Tic-Tac-Toe',
  'rules.goalTitle': 'Objective',
  'rules.goalBody':
    'Claim three 3×3 mini-boards in a row (horizontally, vertically, or diagonally) on the large 3×3 meta-board.',
  'rules.routingTitle': 'Forced Routing',
  'rules.routingBody':
    'The cell position you pick inside a mini-board determines which mini-board your opponent must play in next (e.g., playing top-right sends them to the top-right mini-board).',
  'rules.freeChoiceTitle': 'Won Mini-Boards & Free Choice',
  'rules.freeChoiceOn':
    'Once a mini-board is won or drawn, it is closed. If a move routes to a closed or full mini-board, the next player gets a free choice on any open mini-board.',
  'rules.freeChoiceOff':
    'Strict mode: you may still place marks in empty cells of an already won mini-board; free choice only triggers if the target mini-board is completely full.',
  'rules.controlsTitle': 'Controls',
  'rules.controlsBody':
    'Tap any cell inside a highlighted mini-board (hover previews the destination mini-board you will send your opponent to). Right-click or long-press in online rooms to react.',

  // In-Game HUD & Prompts
  'game.you': '(You)',
  'game.undo': 'Undo',
  'game.react': 'React',
  'game.cancel': 'Cancel',
  'game.cancelReaction': 'Cancel reaction',
  'game.placeReaction': 'Place reaction',
  'game.reactTitle': 'Place a reaction bubble (or right-click / long-press board)',
  'game.menu': 'Menu',
  'game.yourTurnAny': 'Your turn — play on any open mini-board',
  'game.yourTurnBoard': 'Your turn — play in the highlighted mini-board',
  'game.sendToFree': 'Sends opponent to: Free choice!',
  'game.sendToBoard': 'Sends opponent to board #{{num}}',
  'game.aiThinking': 'AI Thinking: {{name}}…',
  'game.turnOf': 'Turn: {{name}}…',
  'game.subBoardsLabel': '{{count}} boards',
  'game.quickSettingsTitle': 'Quick Settings — Ultimate Tic-Tac-Toe',
  'game.rulesGuide': 'Rules Guide',
  'game.gameplay': 'Gameplay',
  'game.animTitle': 'Animations',
  'game.animDesc': 'Smooth mark placement and mini-board capture highlights',
  'game.hintsTitle': 'Destination Preview',
  'game.hintsDesc': 'Highlight which mini-board your hovered cell sends your opponent to',
  'game.savesHistory': 'Saves & History ({{count}} moves)',
  'game.roomLabel': 'Room {{code}}',
  'game.localMatch': 'Local Match',
  'game.undoMove': 'Undo Move',
  'game.saveSnapshot': 'Save Snapshot',
  'game.snapshotSaved': 'Saved to a new manual slot.',
  'game.savedGames': 'Saved Games',
  'game.roomConnected': 'Room {{code}} • Connected: {{count}}',
  'game.roomLobby': 'Room Lobby',
  'game.leaveMatch': 'Leave Match (Auto-Saved)',
  'game.syncedState': 'Synced state ({{count}} moves).',
  'game.undoFailed': 'Undo failed!',
  'game.moveUndone': 'Move undone ({{count}} moves).',
  'game.undoVote': 'Undo Vote',
  'game.yesCount': 'Yes: {{yes}} / {{total}}',
  'game.undoRequestText': 'requests reverting to move #{{count}}.',
  'game.undoRejected': 'Undo request rejected.',
  'game.decline': 'Decline',
  'game.accept': 'Accept',
  'game.waitingPlayers': 'Waiting for other players…',
  'game.matchResults': 'Match Results',
  'game.wins': '{{name}} wins!',
  'game.draw': 'Draw — meta-board tied',

  // Game Over Modal
  'gameOver.winTitle': 'Victory!',
  'gameOver.defeatTitle': 'Defeat',
  'gameOver.completeTitle': 'Match Complete',
  'gameOver.drawTitle': 'Draw Game',
  'gameOver.winner': 'Winner:',
  'gameOver.drawDesc': 'No player formed a 3-in-a-row line on the meta-board.',
  'gameOver.tiebreakNote': 'Won by mini-board count tiebreak.',
  'gameOver.totalMoves': 'Total Moves',
  'gameOver.boardsWon': 'Mini-Boards Won',
  'gameOver.inspectBoard': 'Inspect Board',
  'gameOver.backToRoom': 'Back to Room',
  'gameOver.backToMenu': 'Back to Menu',
  'gameOver.playAgain': 'Play Again',
} as const;

export type UTTTMessageKey = keyof typeof UTTT_MESSAGES_EN;

const UTTT_MESSAGES_RU: Record<UTTTMessageKey, string> = {
  // Setup Options
  'setup.title': 'Правила мега-поля',
  'setup.rules': 'Правила',
  'setup.summaryClassic': '9×9 • Свободный выбор при закрытии',
  'setup.summaryStrict': '9×9 • Игра в выигранных полях',
  'setup.freeChoiceTitle': 'Свободный выбор на выигранном поле',
  'setup.freeChoiceDesc':
    'Если ход отправляет соперника в уже выигранное или ничейное мини-поле, он может ходить в любое открытое мини-поле.',
  'setup.tiebreakTitle': 'Победа по числу мини-полей',
  'setup.tiebreakDesc':
    'Если ходы закончились без линии 3 в ряд на большом поле, побеждает игрок с большим числом выигранных мини-полей.',
  'setup.on': 'Вкл',
  'setup.off': 'Выкл',

  // Rules Modal
  'rules.title': 'Правила «Мега крестиков-ноликов»',
  'rules.goalTitle': 'Цель игры',
  'rules.goalBody':
    'Выиграть три мини-поля 3×3 в ряд (по горизонтали, вертикали или диагонали) на большом мета-поле 3×3.',
  'rules.routingTitle': 'Направление следующего хода',
  'rules.routingBody':
    'Клетка, выбранная внутри мини-поля, определяет мини-поле для следующего хода соперника (например, верхний правый угол отправляет соперника в верхнее правое мини-поле).',
  'rules.freeChoiceTitle': 'Выигранные мини-поля и свободный выбор',
  'rules.freeChoiceOn':
    'Выигранное или ничейное мини-поле закрывается. Если ход ведёт в закрытое или заполненное мини-поле, соперник получает свободный выбор среди всех открытых полей.',
  'rules.freeChoiceOff':
    'Строгий режим: можно ходить в пустые клетки уже выигранных мини-полей; свободный выбор даётся только при полном заполнении целевого мини-поля.',
  'rules.controlsTitle': 'Управление',
  'rules.controlsBody':
    'Нажмите на свободную клетку в подсвеченном мини-поле (при наведении подсвечивается целевое мини-поле для соперника). ПКМ или долгое удержание по полю в онлайн-комнате открывает реакцию.',

  // In-Game HUD & Prompts
  'game.you': '(Вы)',
  'game.undo': 'Отмена',
  'game.react': 'Реакция',
  'game.cancel': 'Отмена',
  'game.cancelReaction': 'Отменить реакцию',
  'game.placeReaction': 'Поставить реакцию',
  'game.reactTitle': 'Поставить реакцию (или ПКМ / долгое удержание по полю)',
  'game.menu': 'Меню',
  'game.yourTurnAny': 'Ваш ход — выберите любое открытое мини-поле',
  'game.yourTurnBoard': 'Ваш ход — играйте в подсвеченном мини-поле',
  'game.sendToFree': 'Отправит соперника: свободный выбор!',
  'game.sendToBoard': 'Отправит соперника в поле №{{num}}',
  'game.aiThinking': 'Думает ИИ: {{name}}…',
  'game.turnOf': 'Ход: {{name}}…',
  'game.subBoardsLabel': 'Полей: {{count}}',
  'game.quickSettingsTitle': 'Настройки — Мега крестики-нолики',
  'game.rulesGuide': 'Правила игры',
  'game.gameplay': 'Игровой процесс',
  'game.animTitle': 'Анимации',
  'game.animDesc': 'Плавное появление меток и захват мини-полей',
  'game.hintsTitle': 'Предпросмотр направления',
  'game.hintsDesc': 'Показывать, в какое мини-поле отправится соперник',
  'game.savesHistory': 'Сохранения и история ({{count}} х.)',
  'game.roomLabel': 'Комната {{code}}',
  'game.localMatch': 'Локальная партия',
  'game.undoMove': 'Отменить ход',
  'game.saveSnapshot': 'Сохранить слот',
  'game.snapshotSaved': 'Сохранено в новый ручной слот.',
  'game.savedGames': 'Все сохранения',
  'game.roomConnected': 'Комната {{code}} • В сети: {{count}}',
  'game.roomLobby': 'В лобби комнаты',
  'game.leaveMatch': 'Выйти в меню (автосохранение)',
  'game.syncedState': 'Состояние синхронизировано ({{count}} х.).',
  'game.undoFailed': 'Не удалось отменить ход!',
  'game.moveUndone': 'Ход отменён ({{count}} х.).',
  'game.undoVote': 'Голосование за отмену',
  'game.yesCount': 'За: {{yes}} / {{total}}',
  'game.undoRequestText': 'предлагает откатиться к ходу #{{count}}.',
  'game.undoRejected': 'Запрос на откат отклонён.',
  'game.decline': 'Отклонить',
  'game.accept': 'Принять',
  'game.waitingPlayers': 'Ожидание остальных игроков…',
  'game.matchResults': 'Итоги партии',
  'game.wins': 'Победа: {{name}}!',
  'game.draw': 'Ничья',

  // Game Over Modal
  'gameOver.winTitle': 'Победа!',
  'gameOver.defeatTitle': 'Поражение',
  'gameOver.completeTitle': 'Партия завершена',
  'gameOver.drawTitle': 'Ничья',
  'gameOver.winner': 'Победитель:',
  'gameOver.drawDesc': 'Никому не удалось собрать линию из 3 мини-полей на мета-доске.',
  'gameOver.tiebreakNote': 'Победа по большему числу выигранных мини-полей.',
  'gameOver.totalMoves': 'Всего ходов',
  'gameOver.boardsWon': 'Выиграно мини-полей',
  'gameOver.inspectBoard': 'Осмотреть доску',
  'gameOver.backToRoom': 'В комнату',
  'gameOver.backToMenu': 'В меню',
  'gameOver.playAgain': 'Сыграть снова',
};

export const useUltimateTTTT = createGameTranslator<Record<UTTTMessageKey, string>>({
  en: UTTT_MESSAGES_EN,
  ru: UTTT_MESSAGES_RU,
});
