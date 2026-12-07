import {
  ConnectedPeerInfo,
  RoomHistoryEntry,
  UniversalPlayerSlot,
  UniversalSaveRecord,
} from './types';

export interface SaveFilter {
  gameId?: string;
  slotType?: 'autosave' | 'manual';
  scopeKey?: string;
  includeFinished?: boolean;
}

export interface SaveRepository {
  listSaves(filter?: SaveFilter): Promise<UniversalSaveRecord[]>;
  getSave(id: string): Promise<UniversalSaveRecord | null>;
  getAutosave(gameId: string, scopeKey: string): Promise<UniversalSaveRecord | null>;
  putSave(record: UniversalSaveRecord): Promise<void>;
  cloneSaveToManual(sourceId: string, customName?: string): Promise<UniversalSaveRecord | null>;
  renameSave(id: string, newName: string): Promise<UniversalSaveRecord | null>;
  deleteSave(id: string): Promise<void>;
  listRecentRooms(): Promise<RoomHistoryEntry[]>;
  recordRoomVisit(entry: RoomHistoryEntry): Promise<void>;
  deleteRoomHistory(roomCode: string): Promise<void>;
  saveGamePreferences<T>(gameId: string, prefs: T): Promise<void>;
  loadGamePreferences<T>(gameId: string): Promise<T | null>;
}

const DB_NAME = 'play_oreki_db';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_ROOMS = 'rooms';
const STORE_PREFS = 'prefs';

const LS_FALLBACK_SAVES = 'play_oreki_saves_fallback_v1';
const LS_FALLBACK_ROOMS = 'play_oreki_rooms_fallback_v1';
const LS_FALLBACK_PREFS_PREFIX = 'play_oreki_prefs_v1_';

export function makeAutosaveId(gameId: string, scopeKey: string): string {
  return `auto:${gameId}:${scopeKey}`;
}

export function makeScopeKey(mode: 'local' | 'webrtc' | 'server', roomCode: string | null): string {
  if (mode === 'local') return 'local';
  const normalizedRoom = (roomCode || 'DIRECT').trim().toUpperCase();
  return `room:${normalizedRoom}`;
}

export async function ensurePersistentStorage(): Promise<{ persisted: boolean }> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const already = navigator.storage.persisted
        ? await navigator.storage.persisted()
        : false;
      if (already) return { persisted: true };
      const granted = await navigator.storage.persist();
      return { persisted: granted };
    }
  } catch {
    // ignore in restricted environments
  }
  return { persisted: false };
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          const savesStore = db.createObjectStore(STORE_SAVES, { keyPath: 'id' });
          savesStore.createIndex('gameId', 'gameId', { unique: false });
          savesStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_ROOMS)) {
          db.createObjectStore(STORE_ROOMS, { keyPath: 'roomCode' });
        }
        if (!db.objectStoreNames.contains(STORE_PREFS)) {
          db.createObjectStore(STORE_PREFS, { keyPath: 'gameId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function txGetAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function txGet<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function txPut<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function txDelete(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readLsArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLsArray<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // ignore quota errors in fallback mode
  }
}

class IndexedDBSaveRepository implements SaveRepository {
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  private getDb(): Promise<IDBDatabase | null> {
    if (!this.dbPromise) {
      this.dbPromise = openDb();
    }
    return this.dbPromise;
  }

  public async listSaves(filter?: SaveFilter): Promise<UniversalSaveRecord[]> {
    const db = await this.getDb();
    let all = db
      ? await txGetAll<UniversalSaveRecord>(db, STORE_SAVES)
      : readLsArray<UniversalSaveRecord>(LS_FALLBACK_SAVES);

    const finishedIds = all.filter((s) => s.isFinished).map((s) => s.id);
    if (finishedIds.length > 0) {
      all = all.filter((s) => !s.isFinished);
      if (db) {
        await Promise.all(finishedIds.map((id) => txDelete(db, STORE_SAVES, id)));
      } else {
        writeLsArray(LS_FALLBACK_SAVES, all);
      }
    }

    if (filter?.gameId) {
      all = all.filter((s) => s.gameId === filter.gameId);
    }
    if (filter?.slotType) {
      all = all.filter((s) => s.slotType === filter.slotType);
    }
    if (filter?.scopeKey) {
      all = all.filter((s) => s.scopeKey === filter.scopeKey);
    }
    if (filter && filter.includeFinished === false) {
      all = all.filter((s) => !s.isFinished);
    }

    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  public async getSave(id: string): Promise<UniversalSaveRecord | null> {
    const db = await this.getDb();
    let found: UniversalSaveRecord | null = null;
    if (db) {
      found = await txGet<UniversalSaveRecord>(db, STORE_SAVES, id);
    } else {
      const all = readLsArray<UniversalSaveRecord>(LS_FALLBACK_SAVES);
      found = all.find((s) => s.id === id) || null;
    }
    if (found?.isFinished) {
      await this.deleteSave(id);
      return null;
    }
    return found;
  }

  public async getAutosave(
    gameId: string,
    scopeKey: string
  ): Promise<UniversalSaveRecord | null> {
    return this.getSave(makeAutosaveId(gameId, scopeKey));
  }

  public async putSave(record: UniversalSaveRecord): Promise<void> {
    if (record.isFinished) {
      await this.deleteSave(record.id);
      return;
    }
    const db = await this.getDb();
    if (db) {
      await txPut(db, STORE_SAVES, record);
      return;
    }
    const all = readLsArray<UniversalSaveRecord>(LS_FALLBACK_SAVES);
    const idx = all.findIndex((s) => s.id === record.id);
    if (idx >= 0) all[idx] = record;
    else all.push(record);
    writeLsArray(LS_FALLBACK_SAVES, all);
  }

  public async cloneSaveToManual(
    sourceId: string,
    customName?: string
  ): Promise<UniversalSaveRecord | null> {
    const src = await this.getSave(sourceId);
    if (!src || src.isFinished) return null;

    const now = Date.now();
    const rand = Math.random().toString(36).slice(2, 7);
    const manualId = `man:${src.gameId}:${now}:${rand}`;
    const defaultLabel =
      customName?.trim() ||
      `${src.name} (${new Date(now).toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      })})`;

    const cloned: UniversalSaveRecord = {
      ...src,
      id: manualId,
      slotType: 'manual',
      name: defaultLabel,
      updatedAt: now,
    };
    await this.putSave(cloned);
    return cloned;
  }

  public async renameSave(
    id: string,
    newName: string
  ): Promise<UniversalSaveRecord | null> {
    const existing = await this.getSave(id);
    if (!existing) return null;
    const trimmed = newName.trim();
    if (!trimmed) return existing;
    const updated: UniversalSaveRecord = {
      ...existing,
      name: trimmed,
      updatedAt: Date.now(),
    };
    await this.putSave(updated);
    return updated;
  }

  public async deleteSave(id: string): Promise<void> {
    const db = await this.getDb();
    if (db) {
      await txDelete(db, STORE_SAVES, id);
      return;
    }
    const all = readLsArray<UniversalSaveRecord>(LS_FALLBACK_SAVES).filter(
      (s) => s.id !== id
    );
    writeLsArray(LS_FALLBACK_SAVES, all);
  }

  public async listRecentRooms(): Promise<RoomHistoryEntry[]> {
    const db = await this.getDb();
    const list = db
      ? await txGetAll<RoomHistoryEntry>(db, STORE_ROOMS)
      : readLsArray<RoomHistoryEntry>(LS_FALLBACK_ROOMS);
    return list.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 20);
  }

  public async recordRoomVisit(entry: RoomHistoryEntry): Promise<void> {
    const normalized: RoomHistoryEntry = {
      ...entry,
      roomCode: entry.roomCode.trim().toUpperCase(),
    };
    if (!normalized.roomCode) return;
    const db = await this.getDb();
    if (db) {
      await txPut(db, STORE_ROOMS, normalized);
      return;
    }
    const all = readLsArray<RoomHistoryEntry>(LS_FALLBACK_ROOMS);
    const idx = all.findIndex((r) => r.roomCode === normalized.roomCode);
    if (idx >= 0) all[idx] = normalized;
    else all.push(normalized);
    writeLsArray(LS_FALLBACK_ROOMS, all);
  }

  public async deleteRoomHistory(roomCode: string): Promise<void> {
    const normalized = roomCode.trim().toUpperCase();
    const db = await this.getDb();
    if (db) {
      await txDelete(db, STORE_ROOMS, normalized);
      return;
    }
    const all = readLsArray<RoomHistoryEntry>(LS_FALLBACK_ROOMS).filter(
      (r) => r.roomCode !== normalized
    );
    writeLsArray(LS_FALLBACK_ROOMS, all);
  }

  public async saveGamePreferences<T>(gameId: string, prefs: T): Promise<void> {
    const db = await this.getDb();
    if (db) {
      await txPut(db, STORE_PREFS, { gameId, prefs, updatedAt: Date.now() });
      return;
    }
    try {
      localStorage.setItem(LS_FALLBACK_PREFS_PREFIX + gameId, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }

  public async loadGamePreferences<T>(gameId: string): Promise<T | null> {
    const db = await this.getDb();
    if (db) {
      const rec = await txGet<{ gameId: string; prefs: T }>(db, STORE_PREFS, gameId);
      return rec ? rec.prefs : null;
    }
    try {
      const raw = localStorage.getItem(LS_FALLBACK_PREFS_PREFIX + gameId);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}

export const saveRepository: SaveRepository = new IndexedDBSaveRepository();

export interface ModeConversionResult {
  ok: boolean;
  save?: UniversalSaveRecord;
  error?: string;
}

/**
 * Bidirectional conversion between Local and Online (WebRTC Room) saves:
 * - Online -> Local: unbinds ownerPeerId and lets all human seats play locally.
 * - Local -> Online: validates human slot compatibility and binds human seats to active room peers.
 */
export function convertSaveBetweenModes(
  source: UniversalSaveRecord,
  targetMode: 'local' | 'webrtc',
  options?: {
    roomCode?: string | null;
    localPeerId?: string;
    connectedPeers?: ConnectedPeerInfo[];
    asAutosave?: boolean;
  }
): ModeConversionResult {
  if (targetMode === 'local') {
    const localPlayers: UniversalPlayerSlot[] = source.playersConfig.map((p) => ({
      ...p,
      ownerPeerId: undefined,
    }));
    const localPlayerIds = localPlayers
      .map((p, idx) => (!p.isAI ? idx : -1))
      .filter((id) => id !== -1);

    const scopeKey = 'local';
    const next: UniversalSaveRecord = {
      ...source,
      id: options?.asAutosave
        ? makeAutosaveId(source.gameId, scopeKey)
        : `man:${source.gameId}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
      slotType: options?.asAutosave ? 'autosave' : 'manual',
      scopeKey,
      mode: 'local',
      roomCode: null,
      localPlayerIds,
      playersConfig: localPlayers,
      updatedAt: Date.now(),
    };
    return { ok: true, save: next };
  }

  const roomCode = (options?.roomCode || 'DIRECT').trim().toUpperCase();
  const localPeerId = options?.localPeerId;
  const connectedPeers = options?.connectedPeers || [];
  if (!localPeerId) {
    return { ok: false, error: 'Missing local peer ID for online mode.' };
  }

  const humanSlotCount = source.playersConfig.filter((p) => !p.isAI).length;
  const allRoomPeerIds = [localPeerId, ...connectedPeers.map((p) => p.peerId)];

  if (humanSlotCount < 1) {
    return { ok: false, error: 'This save has no human player slots.' };
  }
  if (allRoomPeerIds.length > humanSlotCount) {
    return {
      ok: false,
      error: `Room has ${allRoomPeerIds.length} players, but this save only has ${humanSlotCount} human slots.`,
    };
  }

  let humanCursor = 0;
  const boundPlayers: UniversalPlayerSlot[] = source.playersConfig.map((p) => {
    if (p.isAI) return { ...p, ownerPeerId: undefined };
    const assignedPeer =
      allRoomPeerIds[humanCursor] ?? localPeerId;
    humanCursor++;
    return { ...p, ownerPeerId: assignedPeer };
  });

  const localPlayerIds = boundPlayers
    .map((p, idx) => (!p.isAI && p.ownerPeerId === localPeerId ? idx : -1))
    .filter((id) => id !== -1);

  const scopeKey = makeScopeKey('webrtc', roomCode);
  const next: UniversalSaveRecord = {
    ...source,
    id: options?.asAutosave
      ? makeAutosaveId(source.gameId, scopeKey)
      : `man:${source.gameId}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`,
    slotType: options?.asAutosave ? 'autosave' : 'manual',
    scopeKey,
    mode: 'webrtc',
    roomCode,
    localPlayerIds,
    playersConfig: boundPlayers,
    updatedAt: Date.now(),
  };

  return { ok: true, save: next };
}
