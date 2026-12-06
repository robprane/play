import { Locale, createGameTranslator } from '../../platform/i18n';

const CARCASSONNE_MESSAGES_EN = {
  // Setup Options
  'setup.expansions': 'Expansions',
  'setup.rules': 'Rules',
  'setup.tilesTotal': '{{count}} tiles',
  'setup.figuresPerPlayer': 'Figures per player:',
  'setup.tilesCount': '{{count}} tiles',
  'setup.tilesCountMulti': '{{total}} tiles ({{perSet}} × {{sets}})',
  'setup.moreTiles': '+{{count}} tiles',
  'setup.customCount': 'Custom count:',
  'setup.resetAuto': 'Reset Auto',
  'setup.auto': 'Auto',
  'setup.autoValue': 'Auto ({{count}})',
  'setup.autoTag': '{{count}} (auto)',
  'setup.customTag': '{{count}} (custom)',

  // Deck & Expansion Names
  'deck.Basic.title': 'Base Game',
  'deck.Basic.desc': 'Classic 72 Carcassonne tiles (1–10 sets).',
  'deck.Basic.followerLabel': 'Meeples',
  'deck.Basic.followerHint': 'Auto: 7 meeples per 2 deck sets (1–2 → 7, 3–4 → 14, …)',

  'deck.TavernsAndCathedrals.title': 'Inns & Cathedrals',
  'deck.TavernsAndCathedrals.desc':
    'Large Follower (2× strength), Cathedrals (3 pts/tile or 0), and Inns (2 pts/road tile or 0).',
  'deck.TavernsAndCathedrals.followerLabel': 'Large Meeple',
  'deck.TavernsAndCathedrals.followerHint': 'Auto: 1 large meeple per 2 deck sets',

  'deck.River.title': 'The River II',
  'deck.River.desc':
    'Start the game by building a branching river with an inn, cloister, and pig farm.',

  'deck.TradersAndBuilders.title': 'Traders & Builders',
  'deck.TradersAndBuilders.desc':
    'Trade Goods (+10 bonus), Builder (double turn), and Pig (+1 pt per completed city).',
  'deck.TradersAndBuilders.followerLabel': 'Builder & Pig',
  'deck.TradersAndBuilders.followerHint': 'Auto: 1 Builder and 1 Pig per 2 deck sets',

  'deck.Festival.title': 'The Festival',
  'deck.Festival.desc': 'Return any of your placed followers instead of placing a new one.',

  'deck.CropCircles.title': 'Crop Circles',
  'deck.CropCircles.desc':
    'Special tiles that allow players to add or remove a follower from matching features.',

  // Board Canvas Controls
  'board.rotate': 'Rotate',
  'board.place': 'Place',
  'board.back': 'Back',
  'board.backTitle': 'Go back and move/rotate tile',
  'board.skip': 'Skip',
  'board.skipTitle': 'End turn without placing a follower',
  'board.followerMeeple': 'Follower (Meeple)',
  'board.followerBig': 'Large Follower (×2)',
  'board.followerBuilder': 'Builder',
  'board.followerPig': 'Pig',
  'board.festivalTitle': 'Festival: return one of your followers',
  'board.segCity': 'City',
  'board.segRoad': 'Road',
  'board.segCloister': 'Cloister',
  'board.segField': 'Field (Farmer)',
  'board.segFeature': 'Feature',

  // In-Game View & HUD
  'game.loading': 'Loading Carcassonne…',
  'game.error': 'Error: {{message}}',
  'game.backToMenu': 'Back to Menu',
  'game.you': '(You)',
  'game.highlight': 'Highlight: {{name}}',
  'game.highlightClear': 'Clear highlight for {{name}}',
  'game.highlightTitle': "Click to highlight {{name}}'s followers and features",
  'game.highlightFollowers': '• followers: {{count}}',
  'game.highlightNoFollowers': '• no followers on board',
  'game.undo': 'Undo',
  'game.react': 'React',
  'game.cancel': 'Cancel',
  'game.cancelReaction': 'Cancel reaction',
  'game.placeReaction': 'Place reaction',
  'game.reactTitle': 'Place a reaction bubble (or right-click / long-press board)',
  'game.menu': 'Menu',
  'game.aiThinking': 'AI Thinking: {{name}}…',
  'game.turnOf': 'Turn: {{name}}…',
  'game.finalScoring': 'Final Scoring ({{step}} / {{total}})',
  'game.pts': 'pts',
  'game.resultsNext': 'Results →',
  'game.replayScoring': 'Replay Scoring',
  'game.matchResults': 'Match Results',
  'game.undoVote': 'Undo Vote',
  'game.yesCount': 'Yes: {{yes}} / {{total}}',
  'game.undoRequestText': 'requests reverting to step #{{step}} (Turn {{turn}}).',
  'game.undoRejected': 'Undo request rejected.',
  'game.decline': 'Decline',
  'game.accept': 'Accept',
  'game.waitingPlayers': 'Waiting for other players…',
  'game.builderBonusTurn': 'Builder bonus turn ({{name}})!',
  'game.cropCircles': 'Crop Circles ({{target}})',
  'game.cropTargetFields': 'Fields',
  'game.cropTargetRoads': 'Roads',
  'game.cropTargetCities': 'Cities',
  'game.cropChoose': 'Choose the effect for all players:',
  'game.cropAdd': '+1 Follower on Feature',
  'game.cropRemove': 'Remove a Follower',
  'game.cropSelectHint': ': click a highlighted follower or tile.',
  'game.quickSettingsTitle': 'Quick Settings — Carcassonne',
  'game.rulesGuide': 'Rules & Expansions Guide',
  'game.gameplay': 'Gameplay',
  'game.animTitle': 'Animations & Camera Pan',
  'game.animDesc': 'Turn off for instant AI moves without camera movement',
  'game.autoSkipTitle': 'Auto-Skip When No Follower Moves',
  'game.autoSkipDesc': 'Skip the follower step if you have no valid placements',
  'game.on': 'On',
  'game.off': 'Off',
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
  'game.moveUndone': 'Move undone (Turn {{turn}}).',
  'game.tileAlt': 'Tile',

  // Deck Overview Modal
  'deckModal.title': 'Remaining Tiles',
  'deckModal.stats': 'In deck: {{deck}} • On board: {{board}}',
  'deckModal.tileAlt': 'Tile {{id}}',

  // Game Over Modal
  'gameOver.title': 'Game Over',
  'gameOver.winner': 'Winner:',
  'gameOver.inspectBoard': 'Inspect Board',
  'gameOver.rank': 'Rank',
  'gameOver.player': 'Player',
  'gameOver.cities': 'Cities',
  'gameOver.roads': 'Roads',
  'gameOver.cloisters': 'Cloisters',
  'gameOver.fields': 'Fields',
  'gameOver.incomplete': 'Incomplete',
  'gameOver.goods': 'Goods',
  'gameOver.total': 'Total',
  'gameOver.aiBot': 'AI Bot',
  'gameOver.human': 'Human',
  'gameOver.backToRoom': 'Back to Room',
  'gameOver.backToMenu': 'Back to Menu',
  'gameOver.playAgain': 'Play Again',

  // Rules Modal
  'rules.modalTitle': 'Carcassonne Rules & Expansions',
  'rules.activeFirst': 'Active expansions for this match appear first',
  'rules.baseTitle': 'Base Game Rules',
  'rules.tilesPerSet': '{{count}} tiles / set',
  'rules.active': 'Active',
  'rules.off': 'Off',
  'rules.selected': 'Selected ×{{count}}',
  'rules.baseIntroPrefix':
    'On your turn, place the drawn terrain tile matching all touching roads, cities, fields, and rivers, then optionally deploy one follower onto a free feature on',
  'rules.baseIntroBold': 'that tile',
  'rules.midGameTitle': 'Mid-Game Scoring',
  'rules.midCityTitle': 'City:',
  'rules.midCityText': '2 pts per tile and pennant once fully enclosed by walls.',
  'rules.midRoadTitle': 'Road:',
  'rules.midRoadText': '1 pt per tile when both ends are closed.',
  'rules.midCloisterTitle': 'Cloister:',
  'rules.midCloisterText':
    '9 pts once surrounded by all 8 neighboring tiles. Scored followers return to supply.',
  'rules.finalTitle': 'Final Scoring & Majorities',
  'rules.finalFieldsTitle': 'Fields (Farmers):',
  'rules.finalFieldsText': 'Remain until end of game; score 3 pts per adjacent completed city.',
  'rules.finalIncompleteTitle': 'Incomplete Features:',
  'rules.finalIncompleteText': 'Score 1 pt per tile/pennant (1 pt per tile for cloisters).',
  'rules.finalTiesTitle': 'Ties:',
  'rules.finalTiesText':
    'If multiple players share a feature, highest total meeple strength scores full points (ties share equally).',
  'rules.activeExpansions': 'Active Expansions ({{count}})',
  'rules.allExpansions': 'Expansions',
  'rules.inactiveExpansions': 'Inactive in This Match ({{count}})',
} as const;

export type CarcassonneMessageKey = keyof typeof CARCASSONNE_MESSAGES_EN;

const CARCASSONNE_MESSAGES_RU: Record<CarcassonneMessageKey, string> = {
  // Setup Options
  'setup.expansions': 'Дополнения',
  'setup.rules': 'Правила',
  'setup.tilesTotal': '{{count}} тайлов',
  'setup.figuresPerPlayer': 'Фигурок на игрока:',
  'setup.tilesCount': '{{count}} тайлов',
  'setup.tilesCountMulti': '{{total}} тайлов ({{perSet}} × {{sets}})',
  'setup.moreTiles': '+{{count}} тайлов',
  'setup.customCount': 'Своё число:',
  'setup.resetAuto': 'Сбросить',
  'setup.auto': 'Авто',
  'setup.autoValue': 'Авто ({{count}})',
  'setup.autoTag': '{{count}} (авто)',
  'setup.customTag': '{{count}} (вручную)',

  // Deck & Expansion Names
  'deck.Basic.title': 'Базовая игра',
  'deck.Basic.desc': 'Классические 72 тайла Каркассона (1–10 наборов).',
  'deck.Basic.followerLabel': 'Миплы',
  'deck.Basic.followerHint': 'Авто: 7 миплов на каждые 2 набора (1–2 → 7, 3–4 → 14, …)',

  'deck.TavernsAndCathedrals.title': 'Таверны и соборы',
  'deck.TavernsAndCathedrals.desc':
    'Большой мипл (сила ×2), соборы (3 очка/тайл или 0) и таверны (2 очка/тайл или 0).',
  'deck.TavernsAndCathedrals.followerLabel': 'Большой мипл',
  'deck.TavernsAndCathedrals.followerHint': 'Авто: 1 большой мипл на 2 набора колоды',

  'deck.River.title': 'Река II',
  'deck.River.desc':
    'Начните партию с разветвлённой реки с таверной, монастырём и свинарником.',

  'deck.TradersAndBuilders.title': 'Купцы и строители',
  'deck.TradersAndBuilders.desc':
    'Товары (+10 бонус), строитель (двойной ход) и свинья (+1 очко за город).',
  'deck.TradersAndBuilders.followerLabel': 'Строитель и свинья',
  'deck.TradersAndBuilders.followerHint': 'Авто: по 1 строителю и 1 свинье на 2 набора',

  'deck.Festival.title': 'Фестиваль',
  'deck.Festival.desc': 'Можно вернуть любого своего мипла с поля вместо выставления нового.',

  'deck.CropCircles.title': 'Круги на полях',
  'deck.CropCircles.desc':
    'Особые тайлы, позволяющие всем игрокам добавить или убрать мипла на указанном объекте.',

  // Board Canvas Controls
  'board.rotate': 'Повернуть',
  'board.place': 'Поставить',
  'board.back': 'Назад',
  'board.backTitle': 'Вернуться и переставить или повернуть тайл',
  'board.skip': 'Пропуск',
  'board.skipTitle': 'Завершить ход без выставления фишки',
  'board.followerMeeple': 'Подданный (мипл)',
  'board.followerBig': 'Большой мипл (×2)',
  'board.followerBuilder': 'Строитель',
  'board.followerPig': 'Свинья',
  'board.festivalTitle': 'Фестиваль: вернуть одну из своих фишек',
  'board.segCity': 'Город',
  'board.segRoad': 'Дорога',
  'board.segCloister': 'Монастырь',
  'board.segField': 'Поле (крестьянин)',
  'board.segFeature': 'Объект',

  // In-Game View & HUD
  'game.loading': 'Загрузка Каркассона…',
  'game.error': 'Ошибка: {{message}}',
  'game.backToMenu': 'В меню',
  'game.you': '(Вы)',
  'game.highlight': 'Подсветка: {{name}}',
  'game.highlightClear': 'Снять подсветку для {{name}}',
  'game.highlightTitle': 'Нажмите, чтобы подсветить фишки и объекты игрока {{name}}',
  'game.highlightFollowers': '• фишек: {{count}}',
  'game.highlightNoFollowers': '• нет фишек на поле',
  'game.undo': 'Отмена',
  'game.react': 'Реакция',
  'game.cancel': 'Отмена',
  'game.cancelReaction': 'Отменить реакцию',
  'game.placeReaction': 'Поставить реакцию',
  'game.reactTitle': 'Поставить реакцию (или ПКМ / долгое удержание по полю)',
  'game.menu': 'Меню',
  'game.aiThinking': 'Думает ИИ: {{name}}…',
  'game.turnOf': 'Ход: {{name}}…',
  'game.finalScoring': 'Финальный подсчёт ({{step}} / {{total}})',
  'game.pts': 'оч.',
  'game.resultsNext': 'Итоги →',
  'game.replayScoring': 'Повторить подсчёт',
  'game.matchResults': 'Итоги партии',
  'game.undoVote': 'Голосование за отмену',
  'game.yesCount': 'За: {{yes}} / {{total}}',
  'game.undoRequestText': 'предлагает откатиться к шагу #{{step}} (ход {{turn}}).',
  'game.undoRejected': 'Запрос на откат отклонён.',
  'game.decline': 'Отклонить',
  'game.accept': 'Принять',
  'game.waitingPlayers': 'Ожидание остальных игроков…',
  'game.builderBonusTurn': 'Двойной ход строителя ({{name}})!',
  'game.cropCircles': 'Круги на полях ({{target}})',
  'game.cropTargetFields': 'Поля',
  'game.cropTargetRoads': 'Дороги',
  'game.cropTargetCities': 'Города',
  'game.cropChoose': 'Выберите эффект для всех игроков:',
  'game.cropAdd': '+1 фишка на объект',
  'game.cropRemove': 'Убрать фишку',
  'game.cropSelectHint': ': нажмите на подсвеченную фишку или тайл.',
  'game.quickSettingsTitle': 'Настройки — Каркассон',
  'game.rulesGuide': 'Правила и дополнения',
  'game.gameplay': 'Игровой процесс',
  'game.animTitle': 'Анимации и камера',
  'game.animDesc': 'Отключите для мгновенных ходов ИИ без перемещения камеры',
  'game.autoSkipTitle': 'Автопропуск шага фишки',
  'game.autoSkipDesc': 'Пропускать фазу мипла, если нет доступных позиций',
  'game.on': 'Вкл',
  'game.off': 'Выкл',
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
  'game.moveUndone': 'Ход отменён (ход {{turn}}).',
  'game.tileAlt': 'Тайл',

  // Deck Overview Modal
  'deckModal.title': 'Оставшиеся тайлы',
  'deckModal.stats': 'В колоде: {{deck}} • На поле: {{board}}',
  'deckModal.tileAlt': 'Тайл {{id}}',

  // Game Over Modal
  'gameOver.title': 'Игра окончена',
  'gameOver.winner': 'Победитель:',
  'gameOver.inspectBoard': 'Осмотреть поле',
  'gameOver.rank': 'Место',
  'gameOver.player': 'Игрок',
  'gameOver.cities': 'Города',
  'gameOver.roads': 'Дороги',
  'gameOver.cloisters': 'Монастыри',
  'gameOver.fields': 'Поля',
  'gameOver.incomplete': 'Незаверш.',
  'gameOver.goods': 'Товары',
  'gameOver.total': 'Всего',
  'gameOver.aiBot': 'ИИ-бот',
  'gameOver.human': 'Игрок',
  'gameOver.backToRoom': 'В комнату',
  'gameOver.backToMenu': 'В меню',
  'gameOver.playAgain': 'Сыграть снова',

  // Rules Modal
  'rules.modalTitle': 'Правила Каркассона и дополнений',
  'rules.activeFirst': 'Активные дополнения этой партии показаны первыми',
  'rules.baseTitle': 'Базовые правила',
  'rules.tilesPerSet': '{{count}} тайлов / набор',
  'rules.active': 'Вкл',
  'rules.off': 'Выкл',
  'rules.selected': 'Выбрано ×{{count}}',
  'rules.baseIntroPrefix':
    'В свой ход выложите тайл местности так, чтобы стыковались все дороги, города, поля и реки, затем при желании поставьте одну фишку на свободный объект на',
  'rules.baseIntroBold': 'этом тайле',
  'rules.midGameTitle': 'Подсчёт в ходе игры',
  'rules.midCityTitle': 'Город:',
  'rules.midCityText': '2 очка за каждый тайл и щит после полного окружения стенами.',
  'rules.midRoadTitle': 'Дорога:',
  'rules.midRoadText': '1 очко за тайл, когда оба конца дороги закрыты.',
  'rules.midCloisterTitle': 'Монастырь:',
  'rules.midCloisterText':
    '9 очков при окружении всеми 8 соседними тайлами. Фишки возвращаются в запас.',
  'rules.finalTitle': 'Финальный подсчёт и большинство',
  'rules.finalFieldsTitle': 'Поля (крестьяне):',
  'rules.finalFieldsText':
    'Остаются до конца игры; дают 3 очка за каждый прилегающий завершённый город.',
  'rules.finalIncompleteTitle': 'Незавершённые объекты:',
  'rules.finalIncompleteText':
    'По 1 очку за каждый тайл и щит (для монастырей — 1 очко за тайл).',
  'rules.finalTiesTitle': 'Равенство силы:',
  'rules.finalTiesText':
    'Очки получает игрок с наибольшей суммой сил фишек; при ничьей полные очки достаются всем лидерам.',
  'rules.activeExpansions': 'Активные дополнения ({{count}})',
  'rules.allExpansions': 'Дополнения',
  'rules.inactiveExpansions': 'Отключены в этой партии ({{count}})',
};

export const useCarcassonneT = createGameTranslator<Record<CarcassonneMessageKey, string>>({
  en: CARCASSONNE_MESSAGES_EN,
  ru: CARCASSONNE_MESSAGES_RU,
});

export function translateCarcassonneDeckCategory(category: string, locale: Locale): string {
  if (locale !== 'ru') return category;
  switch (category) {
    case 'Base Game':
      return 'Базовая игра';
    case 'The River II':
      return 'Река II';
    case 'Inns & Cathedrals':
      return 'Таверны и соборы';
    case 'Traders & Builders':
      return 'Купцы и строители';
    case 'Crop Circles':
      return 'Круги на полях';
    case 'The Festival':
      return 'Фестиваль';
    default:
      return category;
  }
}

export function translateCarcassonneScoreDescription(desc: string, locale: Locale): string {
  if (locale !== 'ru') return desc;
  switch (desc) {
    case 'City Completed':
      return 'Город завершён';
    case 'Road Completed':
      return 'Дорога завершена';
    case 'Cloister Completed':
      return 'Монастырь завершён';
    case 'Incomplete Road':
      return 'Незавершённая дорога';
    case 'Incomplete City':
      return 'Незавершённый город';
    case 'Incomplete Cloister':
      return 'Незавершённый монастырь';
    case 'Trade Goods Bonus (Wine)':
      return 'Бонус товаров (Вино)';
    case 'Trade Goods Bonus (Grain)':
      return 'Бонус товаров (Зерно)';
    case 'Trade Goods Bonus (Cloth)':
      return 'Бонус товаров (Ткань)';
    default: {
      const fieldMatch = desc.match(/^Field \((\d+) (?:city|cities)\)$/);
      if (fieldMatch) {
        return `Поле (${fieldMatch[1]} гор.)`;
      }
      return desc;
    }
  }
}
