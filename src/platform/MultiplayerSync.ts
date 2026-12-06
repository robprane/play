import {
  computeCombinedSeed,
  generatePeerSeed,
  getOrCreateLocalPeerId,
} from './SeededRNG';
import {
  BoardReaction,
  ConnectedPeerInfo,
  PeerSeedEntry,
  RoomLobbyStep,
  UniversalPlayerSlot,
  UniversalRecordedMove,
  UniversalSaveRecord,
} from './types';

export type { ConnectedPeerInfo };

export interface RoomStatePayload {
  hostPeerId: string;
  hostExplicit?: boolean;
  selectedGameId: string | null;
  lobbyStep?: RoomLobbyStep;
  playersConfig: UniversalPlayerSlot[];
  spectatorPeerIds: string[];
  gameConfig: unknown;
  inGame: boolean;
}

export interface RollbackProposal {
  proposalId: string;
  proposerPeerId: string;
  proposerName: string;
  targetMoveCount: number;
  targetTurnNumber: number;
  votes: Record<string, boolean>;
  requiredPeerIds: string[];
  status: 'pending' | 'approved' | 'rejected';
}

export type GuestSeatAction =
  | { kind: 'pick-color'; color: number }
  | { kind: 'spectate' }
  | { kind: 'join-seat' };

export type P2PMessage =
  | {
      type: 'HELLO_PEER';
      peer: PeerSeedEntry;
      joinedAt?: number;
      activeSessionId?: string | null;
      moveCount?: number;
    }
  | {
      type: 'ROOM_STATE';
      state: RoomStatePayload;
    }
  | {
      type: 'HOST_TRANSFER';
      newHostPeerId: string;
      fromPeerId: string;
    }
  | {
      type: 'RETURN_TO_ROOM';
      fromPeerId: string;
    }
  | {
      type: 'START_GAME';
      session: UniversalSaveRecord;
    }
  | {
      type: 'MOVE_RECORD';
      sessionId: string;
      move: UniversalRecordedMove;
    }
  | {
      type: 'SYNC_REQUEST';
      sessionId: string;
      fromPeerId: string;
      moveCount: number;
    }
  | {
      type: 'SYNC_RESPONSE';
      session: UniversalSaveRecord;
    }
  | {
      type: 'ROLLBACK_PROPOSE';
      proposal: RollbackProposal;
    }
  | {
      type: 'ROLLBACK_VOTE';
      proposalId: string;
      peerId: string;
      approve: boolean;
    }
  | {
      type: 'ROLLBACK_EXECUTE';
      proposalId: string;
      targetMoveCount: number;
    }
  | {
      type: 'BOARD_REACTION';
      reaction: BoardReaction;
    }
  | {
      type: 'GUEST_SEAT_ACTION';
      peerId: string;
      action: GuestSeatAction;
    };

interface CompactTokenData {
  t: 'O' | 'A';
  c: string;
  p: string;
  n: string;
  s: string;
  d: string;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
  ],
};

const TOKEN_XOR_KEY = [0x50, 0x6c, 0x61, 0x79, 0x50, 0x32, 0x50, 0x21];

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) {
    b64 += '=';
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function xorObfuscate(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    out[i] = data[i] ^ TOKEN_XOR_KEY[i % TOKEN_XOR_KEY.length];
  }
  return out;
}

async function encodeCompactToken(payload: CompactTokenData): Promise<string> {
  const jsonStr = JSON.stringify(payload);
  const rawBytes = new TextEncoder().encode(jsonStr);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(rawBytes);
      writer.close();
      const compressedBuf = await new Response(cs.readable).arrayBuffer();
      const obfuscated = xorObfuscate(new Uint8Array(compressedBuf));
      return 'CC1-' + bytesToBase64Url(obfuscated);
    } catch {
      // fallback
    }
  }

  return 'CC0-' + bytesToBase64Url(xorObfuscate(rawBytes));
}

async function decodeCompactToken(tokenStr: string): Promise<CompactTokenData> {
  const trimmed = tokenStr.trim();
  if (!trimmed.startsWith('CC1-') && !trimmed.startsWith('CC0-')) {
    throw new Error('Invalid invite token format (expected CC1- or CC0-)');
  }
  const isCompressed = trimmed.startsWith('CC1-');
  const body = trimmed.slice(4);
  const obfuscated = base64UrlToBytes(body);
  const unxored = xorObfuscate(obfuscated);

  if (isCompressed && typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(unxored as unknown as BufferSource);
    writer.close();
    const decompressedBuf = await new Response(ds.readable).arrayBuffer();
    const jsonStr = new TextDecoder().decode(decompressedBuf);
    return JSON.parse(jsonStr) as CompactTokenData;
  }

  const jsonStr = new TextDecoder().decode(unxored);
  return JSON.parse(jsonStr) as CompactTokenData;
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = 2500): Promise<void> {
  if (pc.iceGatheringState === 'complete') {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', checkState);
      resolve();
    }, timeoutMs);

    const checkState = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', checkState);
        resolve();
      }
    };

    pc.addEventListener('icegatheringstatechange', checkState);
  });
}

interface PeerConnectionEntry {
  connId: string;
  remotePeerId: string | null;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
}

export interface PlatformMultiplayerCallbacks {
  onPeersUpdated: (peers: ConnectedPeerInfo[], combinedSeed: string) => void;
  onRoomStateReceived?: (state: RoomStatePayload) => void;
  onHostChanged?: (newHostPeerId: string) => void;
  onReturnToRoomReceived?: () => void;
  onStartGameReceived: (session: UniversalSaveRecord) => void;
  onMoveReceived: (sessionId: string, move: UniversalRecordedMove, fromPeerId: string) => void;
  onSyncRequested: (sessionId: string, fromPeerId: string, remoteMoveCount: number) => void;
  onSyncResponseReceived: (session: UniversalSaveRecord, fromPeerId: string) => void;
  onRollbackProposalUpdated: (proposal: RollbackProposal | null) => void;
  onRollbackExecuted: (targetMoveCount: number) => void;
  onReactionReceived?: (reaction: BoardReaction) => void;
  onGuestSeatAction?: (peerId: string, action: GuestSeatAction) => void;
}

const LOCAL_SEED_STORAGE_KEY = 'play_oreki_local_peer_seed_v1';

function getOrCreateLocalPeerSeed(): string {
  try {
    const existing = sessionStorage.getItem(LOCAL_SEED_STORAGE_KEY);
    if (existing && existing.length >= 16) return existing;
    const generated = generatePeerSeed();
    sessionStorage.setItem(LOCAL_SEED_STORAGE_KEY, generated);
    return generated;
  } catch {
    return generatePeerSeed();
  }
}

export class PlatformMultiplayerManager {
  public localPeer: PeerSeedEntry;
  public roomCode: string | null = null;
  public roomConnected = false;

  private callbacks: PlatformMultiplayerCallbacks;
  private connections = new Map<string, PeerConnectionEntry>();
  private knownPeers = new Map<string, ConnectedPeerInfo>();
  private sseSource: EventSource | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private localJoinedAt: number = Date.now();
  private manualRole: 'host' | 'guest' | null = null;
  private explicitHostPeerId: string | null = null;
  private roomPeersSynced = false;
  private lastRoomState: RoomStatePayload | null = null;
  private activeSessionInfo: { sessionId: string | null; moveCount: number } = {
    sessionId: null,
    moveCount: 0,
  };
  private currentProposal: RollbackProposal | null = null;
  private seenMessageFingerprints = new Set<string>();
  private lastReactionSentAt = 0;

  constructor(playerName: string, callbacks: PlatformMultiplayerCallbacks) {
    this.localPeer = {
      peerId: getOrCreateLocalPeerId(),
      playerName: playerName || 'Player',
      seed: getOrCreateLocalPeerSeed(),
    };
    this.callbacks = callbacks;
  }

  public getHostPeerId(): string {
    if (this.explicitHostPeerId) {
      if (this.explicitHostPeerId === this.localPeer.peerId) {
        return this.localPeer.peerId;
      }
      const p = this.knownPeers.get(this.explicitHostPeerId);
      if (p && p.connectionState !== 'disconnected') {
        return this.explicitHostPeerId;
      }
      // Former explicit host disconnected -> clear and fall back automatically
      this.explicitHostPeerId = null;
    }

    if (this.manualRole === 'host') {
      return this.localPeer.peerId;
    }
    if (this.manualRole === 'guest') {
      const firstRemote = Array.from(this.knownPeers.values()).find(
        (p) => p.connectionState !== 'disconnected'
      );
      if (firstRemote) return firstRemote.peerId;
    }

    const candidates: Array<{ peerId: string; joinedAt: number }> = [
      { peerId: this.localPeer.peerId, joinedAt: this.localJoinedAt },
    ];
    for (const p of this.knownPeers.values()) {
      if (p.connectionState === 'connected' || p.connectionState === 'connecting') {
        candidates.push({
          peerId: p.peerId,
          joinedAt: p.joinedAt ?? Number.MAX_SAFE_INTEGER,
        });
      }
    }
    candidates.sort((a, b) => {
      if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
      return a.peerId.localeCompare(b.peerId);
    });
    return candidates[0]?.peerId || this.localPeer.peerId;
  }

  public isLocalPeerHost(): boolean {
    return this.getHostPeerId() === this.localPeer.peerId;
  }

  public transferHost(newHostPeerId: string): void {
    if (!this.isLocalPeerHost()) return;
    if (newHostPeerId !== this.localPeer.peerId && !this.knownPeers.has(newHostPeerId)) {
      return;
    }
    this.explicitHostPeerId = newHostPeerId;
    this.manualRole = null;
    this.broadcastMessage({
      type: 'HOST_TRANSFER',
      newHostPeerId,
      fromPeerId: this.localPeer.peerId,
    });
    this.callbacks.onHostChanged?.(newHostPeerId);
    this.notifyPeersUpdated();
  }

  public broadcastRoomState(state: RoomStatePayload): void {
    const normalized: RoomStatePayload = {
      ...state,
      hostPeerId: this.getHostPeerId(),
      hostExplicit: Boolean(this.explicitHostPeerId),
    };
    this.lastRoomState = normalized;
    if (!this.isLocalPeerHost()) return;
    if (this.roomCode && !this.roomPeersSynced) return;
    this.broadcastMessage({
      type: 'ROOM_STATE',
      state: normalized,
    });
  }

  public broadcastReturnToRoom(): void {
    if (!this.isLocalPeerHost()) return;
    this.activeSessionInfo = { sessionId: null, moveCount: 0 };
    this.broadcastMessage({
      type: 'RETURN_TO_ROOM',
      fromPeerId: this.localPeer.peerId,
    });
  }

  public sendBoardReaction(reaction: BoardReaction): boolean {
    const now = Date.now();
    if (now - this.lastReactionSentAt < 600) {
      return false;
    }
    this.lastReactionSentAt = now;
    this.callbacks.onReactionReceived?.(reaction);
    if (this.roomCode || this.knownPeers.size > 0) {
      this.broadcastMessage({
        type: 'BOARD_REACTION',
        reaction,
      });
    }
    return true;
  }

  public sendGuestSeatAction(action: GuestSeatAction): void {
    if (this.isLocalPeerHost()) {
      this.callbacks.onGuestSeatAction?.(this.localPeer.peerId, action);
      return;
    }
    if (this.roomCode || this.knownPeers.size > 0) {
      this.broadcastMessage({
        type: 'GUEST_SEAT_ACTION',
        peerId: this.localPeer.peerId,
        action,
      });
    }
  }

  public setLocalPlayerName(name: string): void {
    this.localPeer.playerName = name.trim() || 'Player';
    this.broadcastMessage({
      type: 'HELLO_PEER',
      peer: this.localPeer,
      joinedAt: this.localJoinedAt,
      activeSessionId: this.activeSessionInfo.sessionId,
      moveCount: this.activeSessionInfo.moveCount,
    });
    this.notifyPeersUpdated();
  }

  public regenerateLocalSeed(): string {
    const newSeed = generatePeerSeed();
    this.localPeer.seed = newSeed;
    try {
      sessionStorage.setItem(LOCAL_SEED_STORAGE_KEY, newSeed);
    } catch {
      // ignore
    }
    this.broadcastMessage({
      type: 'HELLO_PEER',
      peer: this.localPeer,
      joinedAt: this.localJoinedAt,
      activeSessionId: this.activeSessionInfo.sessionId,
      moveCount: this.activeSessionInfo.moveCount,
    });
    this.notifyPeersUpdated();
    return newSeed;
  }

  public setActiveSessionMeta(sessionId: string | null, moveCount: number): void {
    this.activeSessionInfo = { sessionId, moveCount };
  }

  public getAllPeerSeeds(): PeerSeedEntry[] {
    const map = new Map<string, PeerSeedEntry>();
    map.set(this.localPeer.peerId, { ...this.localPeer });
    for (const peer of this.knownPeers.values()) {
      if (peer.seed && peer.connectionState !== 'disconnected') {
        map.set(peer.peerId, {
          peerId: peer.peerId,
          playerName: peer.playerName,
          seed: peer.seed,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.peerId.localeCompare(b.peerId));
  }

  public getCombinedSeed(): string {
    return computeCombinedSeed(this.getAllPeerSeeds());
  }

  public getConnectedPeers(): ConnectedPeerInfo[] {
    return Array.from(this.knownPeers.values()).filter(
      (p) => p.connectionState !== 'disconnected'
    );
  }

  // ============================================================================
  // MODE 1: SERVERLESS MANUAL WEBRTC (Offer / Answer Compact Token Exchange)
  // ============================================================================

  public async createManualOfferToken(): Promise<{ connId: string; token: string }> {
    this.manualRole = 'host';
    const connId = 'manual-' + Math.random().toString(36).slice(2, 8);
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const dc = pc.createDataChannel('play-oreki-p2p', { ordered: true });

    const entry: PeerConnectionEntry = {
      connId,
      remotePeerId: null,
      pc,
      dc,
    };
    this.connections.set(connId, entry);
    this.setupDataChannel(entry, dc);
    this.setupPeerConnectionEvents(entry);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceGathering(pc, 2500);

    const localSdp = pc.localDescription?.sdp || offer.sdp || '';
    const token = await encodeCompactToken({
      t: 'O',
      c: connId,
      p: this.localPeer.peerId,
      n: this.localPeer.playerName,
      s: this.localPeer.seed,
      d: localSdp,
    });

    return { connId, token };
  }

  public async acceptManualOfferAndCreateAnswer(offerTokenStr: string): Promise<string> {
    const decoded = await decodeCompactToken(offerTokenStr);
    if (decoded.t !== 'O') {
      throw new Error('This code is an Answer, expected an Offer.');
    }

    this.manualRole = 'guest';
    const connId = decoded.c || 'manual-' + Math.random().toString(36).slice(2, 8);
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const entry: PeerConnectionEntry = {
      connId,
      remotePeerId: decoded.p,
      pc,
      dc: null,
    };
    this.connections.set(connId, entry);

    this.registerKnownPeer({
      peerId: decoded.p,
      playerName: decoded.n,
      seed: decoded.s,
      connectionState: 'connecting',
      via: 'webrtc',
      joinedAt: 1,
    });

    pc.ondatachannel = (event) => {
      entry.dc = event.channel;
      this.setupDataChannel(entry, event.channel);
    };
    this.setupPeerConnectionEvents(entry);

    await pc.setRemoteDescription(
      new RTCSessionDescription({ type: 'offer', sdp: decoded.d })
    );
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForIceGathering(pc, 2500);

    const localSdp = pc.localDescription?.sdp || answer.sdp || '';
    return encodeCompactToken({
      t: 'A',
      c: connId,
      p: this.localPeer.peerId,
      n: this.localPeer.playerName,
      s: this.localPeer.seed,
      d: localSdp,
    });
  }

  public async acceptManualAnswerToken(answerTokenStr: string): Promise<void> {
    const decoded = await decodeCompactToken(answerTokenStr);
    if (decoded.t !== 'A') {
      throw new Error('Expected an Answer token, received an Offer.');
    }

    let entry = this.connections.get(decoded.c);
    if (!entry) {
      for (const candidate of this.connections.values()) {
        if (candidate.pc.signalingState === 'have-local-offer') {
          entry = candidate;
          break;
        }
      }
    }
    if (!entry) {
      throw new Error('Pending connection not found for this Answer token.');
    }

    entry.remotePeerId = decoded.p;
    this.registerKnownPeer({
      peerId: decoded.p,
      playerName: decoded.n,
      seed: decoded.s,
      connectionState: 'connecting',
      via: 'webrtc',
    });

    await entry.pc.setRemoteDescription(
      new RTCSessionDescription({ type: 'answer', sdp: decoded.d })
    );
  }

  // ============================================================================
  // MODE 2: AUTOMATIC ROOM SIGNALING VIA SSE (+ BroadcastChannel fallback)
  // ============================================================================

  public joinRoom(roomCodeInput: string): void {
    const cleanCode = roomCodeInput.trim().toUpperCase();
    if (!cleanCode) return;

    this.leaveRoom();
    this.roomCode = cleanCode;
    this.localJoinedAt = Date.now();
    this.manualRole = null;
    this.explicitHostPeerId = null;
    this.roomPeersSynced = false;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel(`play_oreki_room_${cleanCode}`);
        this.broadcastChannel.onmessage = (ev) => {
          const data = ev.data;
          if (!data || typeof data !== 'object') return;
          if (data.type === 'bc_announce' && data.peer?.peerId !== this.localPeer.peerId) {
            this.handleRoomPeerDiscovered(data.peer, data.joinedAt);
            this.broadcastChannel?.postMessage({
              type: 'bc_announce_ack',
              peer: this.localPeer,
              joinedAt: this.localJoinedAt,
            });
          } else if (
            data.type === 'bc_announce_ack' &&
            data.peer?.peerId !== this.localPeer.peerId
          ) {
            this.handleRoomPeerDiscovered(data.peer, data.joinedAt);
          } else if (
            data.type === 'bc_signal' &&
            data.targetPeerId === this.localPeer.peerId &&
            data.fromPeerId !== this.localPeer.peerId
          ) {
            this.handleIncomingRoomSignal(data.fromPeerId, data.signal);
          } else if (
            data.type === 'bc_p2p_fallback' &&
            data.fromPeerId !== this.localPeer.peerId
          ) {
            this.handleIncomingP2PMessage(data.message as P2PMessage, data.fromPeerId);
          }
        };
        this.broadcastChannel.postMessage({
          type: 'bc_announce',
          peer: this.localPeer,
          joinedAt: this.localJoinedAt,
        });
      } catch {
        // ignore
      }
    }

    try {
      const params = new URLSearchParams({
        peerId: this.localPeer.peerId,
        name: this.localPeer.playerName,
        seed: this.localPeer.seed,
      });
      const sse = new EventSource(
        `/api/rooms/${encodeURIComponent(cleanCode)}/events?${params.toString()}`
      );
      this.sseSource = sse;

      sse.addEventListener('connected', () => {
        this.roomConnected = true;
        this.notifyPeersUpdated();
      });

      sse.addEventListener('room_peers', (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            roomId: string;
            peers: Array<{ peerId: string; name: string; seed: string; joinedAt?: number }>;
          };
          const activeIds = new Set(payload.peers.map((p) => p.peerId));

          // Prune peers who left the SSE room
          for (const [peerId, peer] of Array.from(this.knownPeers.entries())) {
            if (!activeIds.has(peerId) && peer.via === 'sse-room') {
              this.knownPeers.delete(peerId);
              const conn = this.findConnectionByPeerId(peerId);
              if (conn) {
                try {
                  conn.dc?.close();
                  conn.pc.close();
                } catch {
                  // ignore
                }
                this.connections.delete(conn.connId);
              }
              if (this.explicitHostPeerId === peerId) {
                this.explicitHostPeerId = null;
              }
            }
          }

          for (const p of payload.peers) {
            if (p.peerId === this.localPeer.peerId) {
              if (typeof p.joinedAt === 'number') {
                this.localJoinedAt = p.joinedAt;
              }
            } else {
              this.handleRoomPeerDiscovered(
                {
                  peerId: p.peerId,
                  playerName: p.name,
                  seed: p.seed,
                },
                p.joinedAt
              );
            }
          }

          this.roomPeersSynced = true;
          const nextHost = this.getHostPeerId();
          this.callbacks.onHostChanged?.(nextHost);
          this.notifyPeersUpdated();
          if (this.isLocalPeerHost() && this.lastRoomState) {
            this.broadcastRoomState({
              ...this.lastRoomState,
              hostPeerId: this.localPeer.peerId,
            });
          }
        } catch {
          // ignore
        }
      });

      sse.addEventListener('signal', (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            fromPeerId: string;
            targetPeerId: string;
            signal: Record<string, unknown>;
          };
          if (payload.fromPeerId && payload.fromPeerId !== this.localPeer.peerId) {
            if (payload.signal.type === 'p2p_relay') {
              this.handleIncomingP2PMessage(
                payload.signal.message as P2PMessage,
                payload.fromPeerId
              );
            } else {
              this.handleIncomingRoomSignal(payload.fromPeerId, payload.signal);
            }
          }
        } catch {
          // ignore
        }
      });

      sse.onerror = () => {
        // Keep BroadcastChannel / WebRTC active
      };
    } catch {
      // ignore
    }
  }

  public leaveRoom(): void {
    if (this.sseSource) {
      this.sseSource.close();
      this.sseSource = null;
    }
    if (this.broadcastChannel) {
      this.broadcastChannel.close();
      this.broadcastChannel = null;
    }
    for (const entry of this.connections.values()) {
      try {
        entry.dc?.close();
        entry.pc.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
    this.knownPeers.clear();
    if (this.currentProposal) {
      this.currentProposal = null;
      this.callbacks.onRollbackProposalUpdated(null);
    }
    this.manualRole = null;
    this.explicitHostPeerId = null;
    this.roomPeersSynced = false;
    this.lastRoomState = null;
    this.roomConnected = false;
    this.roomCode = null;
    this.notifyPeersUpdated();
  }

  private handleRoomPeerDiscovered(remotePeer: PeerSeedEntry, joinedAt?: number): void {
    if (!remotePeer.peerId || remotePeer.peerId === this.localPeer.peerId) return;

    const existingPeer = this.knownPeers.get(remotePeer.peerId);
    if (!existingPeer) {
      this.registerKnownPeer({
        peerId: remotePeer.peerId,
        playerName: remotePeer.playerName,
        seed: remotePeer.seed,
        connectionState: 'connected',
        via: 'sse-room',
        joinedAt,
      });
    } else {
      existingPeer.playerName = remotePeer.playerName || existingPeer.playerName;
      existingPeer.seed = remotePeer.seed || existingPeer.seed;
      existingPeer.connectionState = 'connected';
      if (typeof joinedAt === 'number') {
        existingPeer.joinedAt = joinedAt;
      }
      this.notifyPeersUpdated();
    }

    const existingConn = this.findConnectionByPeerId(remotePeer.peerId);
    if (existingConn) return;

    if (this.localPeer.peerId < remotePeer.peerId) {
      void this.initiateRoomWebRTCOffer(remotePeer.peerId);
    }

    this.sendRoomRelayMessage(remotePeer.peerId, {
      type: 'HELLO_PEER',
      peer: this.localPeer,
      joinedAt: this.localJoinedAt,
      activeSessionId: this.activeSessionInfo.sessionId,
      moveCount: this.activeSessionInfo.moveCount,
    });
  }

  private async initiateRoomWebRTCOffer(targetPeerId: string): Promise<void> {
    const connId = `room-${targetPeerId}`;
    if (this.connections.has(connId)) return;

    const pc = new RTCPeerConnection(RTC_CONFIG);
    const dc = pc.createDataChannel('play-oreki-p2p', { ordered: true });
    const entry: PeerConnectionEntry = {
      connId,
      remotePeerId: targetPeerId,
      pc,
      dc,
    };
    this.connections.set(connId, entry);
    this.setupDataChannel(entry, dc);
    this.setupPeerConnectionEvents(entry, targetPeerId);

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.sendRoomSignal(targetPeerId, {
        type: 'webrtc_offer',
        sdp: pc.localDescription?.sdp || offer.sdp,
        peer: this.localPeer,
      });
    } catch {
      // ignore
    }
  }

  private async handleIncomingRoomSignal(
    fromPeerId: string,
    signal: Record<string, unknown>
  ): Promise<void> {
    if (signal.peer && typeof signal.peer === 'object') {
      const p = signal.peer as PeerSeedEntry;
      this.registerKnownPeer({
        peerId: p.peerId || fromPeerId,
        playerName: p.playerName || 'Player',
        seed: p.seed || '',
        connectionState: 'connected',
        via: 'sse-room',
      });
    }

    const connId = `room-${fromPeerId}`;
    if (signal.type === 'webrtc_offer' && typeof signal.sdp === 'string') {
      let entry = this.connections.get(connId);
      if (entry) {
        entry.pc.close();
      }
      const pc = new RTCPeerConnection(RTC_CONFIG);
      entry = {
        connId,
        remotePeerId: fromPeerId,
        pc,
        dc: null,
      };
      this.connections.set(connId, entry);
      pc.ondatachannel = (ev) => {
        if (entry) {
          entry.dc = ev.channel;
          this.setupDataChannel(entry, ev.channel);
        }
      };
      this.setupPeerConnectionEvents(entry, fromPeerId);

      await pc.setRemoteDescription(
        new RTCSessionDescription({ type: 'offer', sdp: signal.sdp })
      );
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.sendRoomSignal(fromPeerId, {
        type: 'webrtc_answer',
        sdp: pc.localDescription?.sdp || answer.sdp,
        peer: this.localPeer,
      });
    } else if (signal.type === 'webrtc_answer' && typeof signal.sdp === 'string') {
      const entry = this.connections.get(connId);
      if (entry && entry.pc.signalingState === 'have-local-offer') {
        await entry.pc.setRemoteDescription(
          new RTCSessionDescription({ type: 'answer', sdp: signal.sdp })
        );
      }
    } else if (signal.type === 'webrtc_ice' && signal.candidate) {
      const entry = this.connections.get(connId);
      if (entry && entry.pc.remoteDescription) {
        try {
          await entry.pc.addIceCandidate(
            new RTCIceCandidate(signal.candidate as RTCIceCandidateInit)
          );
        } catch {
          // ignore
        }
      }
    }
  }

  private sendRoomSignal(targetPeerId: string | null, signal: Record<string, unknown>): void {
    if (!this.roomCode) return;

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({
          type: 'bc_signal',
          fromPeerId: this.localPeer.peerId,
          targetPeerId,
          signal,
        });
      } catch {
        // ignore
      }
    }

    fetch(`/api/rooms/${encodeURIComponent(this.roomCode)}/signal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fromPeerId: this.localPeer.peerId,
        targetPeerId,
        signal,
      }),
    }).catch(() => {
      // ignore if offline
    });
  }

  private sendRoomRelayMessage(targetPeerId: string | null, message: P2PMessage): void {
    if (!this.roomCode) return;
    this.sendRoomSignal(targetPeerId, {
      type: 'p2p_relay',
      message,
    });
    if (this.broadcastChannel && !targetPeerId) {
      try {
        this.broadcastChannel.postMessage({
          type: 'bc_p2p_fallback',
          fromPeerId: this.localPeer.peerId,
          message,
        });
      } catch {
        // ignore
      }
    }
  }

  // ============================================================================
  // WEBRTC DATACHANNEL & P2P MESSAGING
  // ============================================================================

  private setupPeerConnectionEvents(
    entry: PeerConnectionEntry,
    roomTargetPeerId?: string
  ): void {
    entry.pc.onicecandidate = (event) => {
      if (event.candidate && roomTargetPeerId && this.roomCode) {
        this.sendRoomSignal(roomTargetPeerId, {
          type: 'webrtc_ice',
          candidate: event.candidate.toJSON(),
        });
      }
    };

    entry.pc.onconnectionstatechange = () => {
      const state = entry.pc.connectionState;
      if (entry.remotePeerId) {
        const peer = this.knownPeers.get(entry.remotePeerId);
        if (peer) {
          if (state === 'connected') {
            peer.connectionState = 'connected';
            peer.via = 'webrtc';
          } else if (state === 'disconnected' || state === 'failed' || state === 'closed') {
            peer.connectionState = this.roomCode ? 'connected' : 'disconnected';
          }
          this.notifyPeersUpdated();
        }
      }
    };
  }

  private setupDataChannel(entry: PeerConnectionEntry, dc: RTCDataChannel): void {
    dc.onopen = () => {
      if (entry.remotePeerId) {
        const peer = this.knownPeers.get(entry.remotePeerId);
        if (peer) {
          peer.connectionState = 'connected';
          peer.via = 'webrtc';
          this.notifyPeersUpdated();
        }
      }
      const helloMsg: P2PMessage = {
        type: 'HELLO_PEER',
        peer: this.localPeer,
        joinedAt: this.localJoinedAt,
        activeSessionId: this.activeSessionInfo.sessionId,
        moveCount: this.activeSessionInfo.moveCount,
      };
      try {
        dc.send(JSON.stringify(helloMsg));
      } catch {
        // ignore
      }
    };

    dc.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as P2PMessage;
        this.handleIncomingP2PMessage(msg, entry.remotePeerId || 'unknown', entry);
      } catch {
        // ignore
      }
    };

    dc.onclose = () => {
      if (entry.remotePeerId) {
        const peer = this.knownPeers.get(entry.remotePeerId);
        if (peer && !this.roomCode) {
          peer.connectionState = 'disconnected';
          this.notifyPeersUpdated();
        }
      }
    };
  }

  private handleIncomingP2PMessage(
    msg: P2PMessage,
    fromPeerId: string,
    entry?: PeerConnectionEntry
  ): void {
    if (!msg || typeof msg !== 'object') return;

    switch (msg.type) {
      case 'HELLO_PEER': {
        const p = msg.peer;
        if (!p || p.peerId === this.localPeer.peerId) return;
        if (entry) {
          entry.remotePeerId = p.peerId;
        }
        const existingPeer = this.knownPeers.get(p.peerId);
        const prevHost = this.getHostPeerId();
        this.registerKnownPeer({
          peerId: p.peerId,
          playerName: p.playerName,
          seed: p.seed,
          connectionState: 'connected',
          via: entry?.dc?.readyState === 'open' ? 'webrtc' : 'sse-room',
          joinedAt: existingPeer?.joinedAt ?? msg.joinedAt,
        });

        const nextHost = this.getHostPeerId();
        if (nextHost !== prevHost) {
          this.callbacks.onHostChanged?.(nextHost);
        }

        if (this.isLocalPeerHost() && (!this.roomCode || this.roomPeersSynced) && this.lastRoomState) {
          this.broadcastRoomState(this.lastRoomState);
        }

        if (
          this.activeSessionInfo.sessionId &&
          msg.activeSessionId === this.activeSessionInfo.sessionId
        ) {
          const remoteMoves = msg.moveCount ?? 0;
          if (remoteMoves > this.activeSessionInfo.moveCount) {
            this.requestSessionSync(this.activeSessionInfo.sessionId);
          } else if (remoteMoves < this.activeSessionInfo.moveCount) {
            this.callbacks.onSyncRequested(
              this.activeSessionInfo.sessionId,
              p.peerId,
              remoteMoves
            );
          }
        } else if (!this.activeSessionInfo.sessionId && msg.activeSessionId) {
          this.requestSessionSync(msg.activeSessionId);
        }
        break;
      }

      case 'ROOM_STATE': {
        if (
          msg.state?.hostExplicit === true &&
          msg.state.hostPeerId === fromPeerId &&
          msg.state.hostPeerId !== this.localPeer.peerId
        ) {
          this.explicitHostPeerId = msg.state.hostPeerId;
          this.callbacks.onHostChanged?.(msg.state.hostPeerId);
        }
        const currentHost = this.getHostPeerId();
        if (
          !this.isLocalPeerHost() &&
          msg.state &&
          (fromPeerId === currentHost || msg.state.hostPeerId === currentHost)
        ) {
          this.callbacks.onRoomStateReceived?.(msg.state);
        }
        break;
      }

      case 'HOST_TRANSFER': {
        const currentHost = this.getHostPeerId();
        if (
          msg.newHostPeerId &&
          (fromPeerId === currentHost || msg.fromPeerId === currentHost)
        ) {
          this.explicitHostPeerId = msg.newHostPeerId;
          this.manualRole = null;
          this.callbacks.onHostChanged?.(msg.newHostPeerId);
          this.notifyPeersUpdated();
        }
        break;
      }

      case 'RETURN_TO_ROOM': {
        this.activeSessionInfo = { sessionId: null, moveCount: 0 };
        this.callbacks.onReturnToRoomReceived?.();
        break;
      }

      case 'START_GAME': {
        const fp = `START:${msg.session.id}:${msg.session.updatedAt}`;
        if (this.seenMessageFingerprints.has(fp)) return;
        this.seenMessageFingerprints.add(fp);
        this.callbacks.onStartGameReceived(msg.session);
        break;
      }

      case 'MOVE_RECORD': {
        const fp = `MOVE:${msg.sessionId}:${msg.move.seq}:${msg.move.stateHash}`;
        if (this.seenMessageFingerprints.has(fp)) return;
        this.seenMessageFingerprints.add(fp);
        this.callbacks.onMoveReceived(msg.sessionId, msg.move, fromPeerId);
        break;
      }

      case 'SYNC_REQUEST': {
        if (msg.fromPeerId === this.localPeer.peerId) return;
        this.callbacks.onSyncRequested(msg.sessionId, msg.fromPeerId, msg.moveCount);
        break;
      }

      case 'SYNC_RESPONSE': {
        this.callbacks.onSyncResponseReceived(msg.session, fromPeerId);
        break;
      }

      case 'ROLLBACK_PROPOSE': {
        this.currentProposal = msg.proposal;
        this.callbacks.onRollbackProposalUpdated(this.currentProposal);
        break;
      }

      case 'ROLLBACK_VOTE': {
        if (
          !this.currentProposal ||
          this.currentProposal.proposalId !== msg.proposalId
        ) {
          return;
        }
        this.currentProposal.votes[msg.peerId] = msg.approve;
        this.evaluateRollbackVotes();
        break;
      }

      case 'ROLLBACK_EXECUTE': {
        const fp = `RB_EXEC:${msg.proposalId}:${msg.targetMoveCount}`;
        if (this.seenMessageFingerprints.has(fp)) return;
        this.seenMessageFingerprints.add(fp);
        this.currentProposal = null;
        this.callbacks.onRollbackProposalUpdated(null);
        this.callbacks.onRollbackExecuted(msg.targetMoveCount);
        break;
      }

      case 'BOARD_REACTION': {
        const fp = `REACT:${msg.reaction.id}`;
        if (this.seenMessageFingerprints.has(fp)) return;
        this.seenMessageFingerprints.add(fp);
        this.callbacks.onReactionReceived?.(msg.reaction);
        break;
      }

      case 'GUEST_SEAT_ACTION': {
        if (this.isLocalPeerHost()) {
          this.callbacks.onGuestSeatAction?.(msg.peerId || fromPeerId, msg.action);
        }
        break;
      }
    }
  }

  public broadcastMessage(msg: P2PMessage): void {
    const raw = JSON.stringify(msg);
    let sentViaAllWebRTC = this.knownPeers.size > 0;

    for (const peer of this.knownPeers.values()) {
      const conn = this.findConnectionByPeerId(peer.peerId);
      if (conn && conn.dc && conn.dc.readyState === 'open') {
        try {
          conn.dc.send(raw);
        } catch {
          sentViaAllWebRTC = false;
        }
      } else {
        sentViaAllWebRTC = false;
      }
    }

    if (this.roomCode && !sentViaAllWebRTC) {
      this.sendRoomRelayMessage(null, msg);
    }
  }

  public broadcastStartGame(session: UniversalSaveRecord): void {
    this.setActiveSessionMeta(session.id, session.moveHistory.length);
    this.broadcastMessage({
      type: 'START_GAME',
      session,
    });
  }

  public broadcastMove(sessionId: string, move: UniversalRecordedMove): void {
    this.setActiveSessionMeta(sessionId, move.seq + 1);
    this.broadcastMessage({
      type: 'MOVE_RECORD',
      sessionId,
      move,
    });
  }

  public requestSessionSync(sessionId: string): void {
    this.broadcastMessage({
      type: 'SYNC_REQUEST',
      sessionId,
      fromPeerId: this.localPeer.peerId,
      moveCount: this.activeSessionInfo.moveCount,
    });
  }

  public sendSyncResponse(session: UniversalSaveRecord): void {
    this.broadcastMessage({
      type: 'SYNC_RESPONSE',
      session,
    });
  }

  // ============================================================================
  // UNANIMOUS CONSENT MOVE ROLLBACK VOTING
  // ============================================================================

  public proposeRollback(targetMoveCount: number, targetTurnNumber: number): void {
    const connectedIds = Array.from(this.knownPeers.values())
      .filter((p) => p.connectionState === 'connected')
      .map((p) => p.peerId);

    const requiredPeerIds = Array.from(
      new Set([this.localPeer.peerId, ...connectedIds])
    );

    if (requiredPeerIds.length <= 1) {
      this.callbacks.onRollbackExecuted(targetMoveCount);
      return;
    }

    const proposal: RollbackProposal = {
      proposalId: 'rb-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      proposerPeerId: this.localPeer.peerId,
      proposerName: this.localPeer.playerName,
      targetMoveCount,
      targetTurnNumber,
      votes: {
        [this.localPeer.peerId]: true,
      },
      requiredPeerIds,
      status: 'pending',
    };

    this.currentProposal = proposal;
    this.callbacks.onRollbackProposalUpdated({ ...proposal });
    this.broadcastMessage({
      type: 'ROLLBACK_PROPOSE',
      proposal,
    });
  }

  public voteRollback(approve: boolean): void {
    if (!this.currentProposal) return;
    this.currentProposal.votes[this.localPeer.peerId] = approve;
    this.broadcastMessage({
      type: 'ROLLBACK_VOTE',
      proposalId: this.currentProposal.proposalId,
      peerId: this.localPeer.peerId,
      approve,
    });
    this.evaluateRollbackVotes();
  }

  private evaluateRollbackVotes(): void {
    if (!this.currentProposal) return;
    const prop = this.currentProposal;

    for (const vote of Object.values(prop.votes)) {
      if (vote === false) {
        prop.status = 'rejected';
        this.callbacks.onRollbackProposalUpdated({ ...prop });
        setTimeout(() => {
          if (this.currentProposal?.proposalId === prop.proposalId) {
            this.currentProposal = null;
            this.callbacks.onRollbackProposalUpdated(null);
          }
        }, 2500);
        return;
      }
    }

    const allApproved = prop.requiredPeerIds.every(
      (peerId) => prop.votes[peerId] === true
    );

    if (allApproved) {
      prop.status = 'approved';
      const targetMoveCount = prop.targetMoveCount;
      const proposalId = prop.proposalId;
      this.currentProposal = null;
      this.callbacks.onRollbackProposalUpdated(null);
      this.broadcastMessage({
        type: 'ROLLBACK_EXECUTE',
        proposalId,
        targetMoveCount,
      });
      this.callbacks.onRollbackExecuted(targetMoveCount);
    } else {
      this.callbacks.onRollbackProposalUpdated({ ...prop });
    }
  }

  private findConnectionByPeerId(peerId: string): PeerConnectionEntry | undefined {
    for (const entry of this.connections.values()) {
      if (entry.remotePeerId === peerId) {
        return entry;
      }
    }
    return undefined;
  }

  private registerKnownPeer(info: ConnectedPeerInfo): void {
    this.knownPeers.set(info.peerId, info);
    this.notifyPeersUpdated();
  }

  private notifyPeersUpdated(): void {
    this.callbacks.onPeersUpdated(this.getConnectedPeers(), this.getCombinedSeed());
  }

  public destroy(): void {
    this.leaveRoom();
    for (const entry of this.connections.values()) {
      try {
        entry.dc?.close();
        entry.pc.close();
      } catch {
        // ignore
      }
    }
    this.connections.clear();
  }
}
