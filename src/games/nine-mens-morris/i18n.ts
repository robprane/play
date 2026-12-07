import { createGameTranslator } from '../../platform/i18n';

const NMM_MESSAGES_EN = {
  // Setup Options
  'setup.title': 'Board & Rules',
  'setup.rules': 'Rules',
  'setup.summaryClassic': 'Classic 9 Men • Flying',
  'setup.summaryStrict': 'Classic 9 Men • No Flying',
  'setup.summaryDiag': '12-Line Diagonals',
  'setup.flyingTitle': 'Flying at 3 Pieces',
  'setup.flyingDesc':
    'When reduced to 3 pieces on the board, a player may jump to any empty point instead of sliding.',
  'setup.diagonalsTitle': 'Corner Diagonals (12 Men)',
  'setup.diagonalsDesc':
    'Add 4 corner diagonal lines that allow diagonal movement and diagonal mills.',
  'setup.on': 'On',
  'setup.off': 'Off',

  // Rules Modal
  'rules.title': "How to Play Nine Men's Morris",
  'rules.goalTitle': 'Objective',
  'rules.goalBody':
    'Reduce your opponent to fewer than 3 pieces or leave them with no legal moves by forming 3-in-a-row mills.',
  'rules.phasesTitle': 'Three Phases',
  'rules.phasesBody':
    '1. Placing: take turns placing 9 pieces. 2. Moving: slide pieces along lines to adjacent empty spots. 3. Flying (if enabled): with 3 pieces left, jump to any empty spot.',
  'rules.millsTitle': 'Mills & Capturing',
  'rules.millsBody':
    'Aligning 3 of your pieces along a line forms a mill — immediately remove 1 opponent piece (pieces inside an opponent mill cannot be removed unless all of their pieces are in mills).',
  'rules.controlsTitle': 'Controls',
  'rules.controlsBody':
    'Tap any empty spot during Placing, tap your piece then destination during Moving, and tap a highlighted rival piece when capturing.',

  // In-Game HUD & Prompts
  'game.you': '(You)',
  'game.undo': 'Undo',
  'game.react': 'React',
  'game.cancel': 'Cancel',
  'game.cancelReaction': 'Cancel reaction',
  'game.placeReaction': 'Place reaction',
  'game.reactTitle': 'Place a reaction bubble (or right-click / long-press board)',
  'game.menu': 'Menu',
  'game.handAndBoard': 'Hand: {{hand}} • Board: {{board}}',
  'game.phasePlace': 'Your turn — place a piece ({{hand}} left)',
  'game.phaseMove': 'Your turn — move a piece',
  'game.phaseFly': 'Your turn — fly any piece to an empty point',
  'game.phaseRemove': 'Mill formed! Select an opponent piece to remove',
  'game.aiThinking': 'AI Thinking: {{name}}…',
  'game.turnOf': 'Turn: {{name}}…',
  'game.diagBadge': 'Diagonals',
  'game.quickSettingsTitle': "Quick Settings — Nine Men's Morris",
  'game.rulesGuide': 'Rules Guide',
  'game.gameplay': 'Gameplay',
  'game.animTitle': 'Animations',
  'game.animDesc': 'Smooth placement, sliding, and capture highlights',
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

  // Game Over Modal
  'gameOver.winTitle': 'Victory!',
  'gameOver.defeatTitle': 'Defeat',
  'gameOver.completeTitle': 'Match Complete',
  'gameOver.drawTitle': 'Draw Game',
  'gameOver.winner': 'Winner:',
  'gameOver.drawDesc': '50 consecutive moves were played without a capture.',
  'gameOver.totalMoves': 'Total Moves',
  'gameOver.remainingPieces': 'Pieces Left',
  'gameOver.inspectBoard': 'Inspect Board',
  'gameOver.backToRoom': 'Back to Room',
  'gameOver.backToMenu': 'Back to Menu',
  'gameOver.playAgain': 'Play Again',
} as const;

export type NMMMessageKey = keyof typeof NMM_MESSAGES_EN;

const NMM_MESSAGES_RU: Record<NMMMessageKey, string> = {
  // Setup Options
  'setup.title': 'Доска и правила',
  'setup.rules': 'Правила',
  'setup.summaryClassic': 'Классика • Полёты при 3',
  'setup.summaryStrict': 'Классика • Без полётов',
  'setup.summaryDiag': 'С диагоналями',
  'setup.flyingTitle': 'Полёты при 3 фишках',
  'setup.flyingDesc':
    'Когда у игрока остаётся ровно 3 фишки, он может переставлять любую из них на любую свободную точку доски.',
  'setup.diagonalsTitle': 'Угловые диагонали',
  'setup.diagonalsDesc':
    'Добавляет 4 диагональные линии по углам квадратов — можно двигаться и строить мельницы по диагонали.',
  'setup.on': 'Вкл',
  'setup.off': 'Выкл',

  // Rules Modal
  'rules.title': 'Правила «Мельницы»',
  'rules.goalTitle': 'Цель игры',
  'rules.goalBody':
    'Оставить сопернику меньше 3 фишек или заблокировать все его ходы, выстраивая «мельницы» (три фишки в ряд).',
  'rules.phasesTitle': 'Три фазы игры',
  'rules.phasesBody':
    '1. Выставление: игроки по очереди выставляют по 9 фишек. 2. Движение: фишки сдвигаются по линиям на соседнюю пустую точку. 3. Полёты (если включены): при 3 фишках можно прыгать в любую точку.',
  'rules.millsTitle': 'Мельница и снятие фишки',
  'rules.millsBody':
    'Три свои фишки в ряд по линии образуют мельницу — сразу снимите 1 фишку соперника (чужую мельницу трогать нельзя, пока есть другие фишки).',
  'rules.controlsTitle': 'Управление',
  'rules.controlsBody':
    'Нажимайте на пустые узлы в фазе выставления, выберите свою фишку и целевой узел в фазе движения, а при образовании мельницы выберите подсвеченную фишку соперника.',

  // In-Game HUD & Prompts
  'game.you': '(Вы)',
  'game.undo': 'Отмена',
  'game.react': 'Реакция',
  'game.cancel': 'Отмена',
  'game.cancelReaction': 'Отменить реакцию',
  'game.placeReaction': 'Поставить реакцию',
  'game.reactTitle': 'Поставить реакцию (или ПКМ / долгое удержание по полю)',
  'game.menu': 'Меню',
  'game.handAndBoard': 'В руке: {{hand}} • На доске: {{board}}',
  'game.phasePlace': 'Ваш ход — поставьте фишку (осталось {{hand}})',
  'game.phaseMove': 'Ваш ход — передвиньте фишку',
  'game.phaseFly': 'Ваш ход — перелетите в любую свободную точку',
  'game.phaseRemove': 'Мельница! Выберите фишку соперника для снятия',
  'game.aiThinking': 'Думает ИИ: {{name}}…',
  'game.turnOf': 'Ход: {{name}}…',
  'game.diagBadge': 'Диагонали',
  'game.quickSettingsTitle': 'Настройки — Мельница',
  'game.rulesGuide': 'Правила игры',
  'game.gameplay': 'Игровой процесс',
  'game.animTitle': 'Анимации',
  'game.animDesc': 'Плавное появление, перемещение и подсветка мельниц',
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

  // Game Over Modal
  'gameOver.winTitle': 'Победа!',
  'gameOver.defeatTitle': 'Поражение',
  'gameOver.completeTitle': 'Партия завершена',
  'gameOver.drawTitle': 'Ничья',
  'gameOver.winner': 'Победитель:',
  'gameOver.drawDesc': 'Сделано 50 ходов подряд без единого снятия фишки.',
  'gameOver.totalMoves': 'Всего ходов',
  'gameOver.remainingPieces': 'Осталось фишек',
  'gameOver.inspectBoard': 'Осмотреть доску',
  'gameOver.backToRoom': 'В комнату',
  'gameOver.backToMenu': 'В меню',
  'gameOver.playAgain': 'Сыграть снова',
};

export const useNMMT = createGameTranslator<Record<NMMMessageKey, string>>({
  en: NMM_MESSAGES_EN,
  ru: NMM_MESSAGES_RU,
});
