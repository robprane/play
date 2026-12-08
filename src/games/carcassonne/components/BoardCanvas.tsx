import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { RotateCw, Check, Undo2, SkipForward } from 'lucide-react';
import { ResolvedTheme, useResolvedTheme } from '../../../platform/theme';
import { useCarcassonneT } from '../i18n';
import {
  BorderSlot,
  CarcassonneEngine,
  getAreaForConnector,
  getRotatedFollowerScreenPosition,
} from '../engine/GameEngine';
import {
  PLAYER_COLORS,
  getFollowerOutlineUrl,
  getFollowerSpriteUrl,
  getTileSpriteUrl,
} from '../engine/resources';
import {
  Direction,
  Follower,
  FollowerKind,
  FollowerPlacementOption,
  Place,
  ScoreEvent,
  SegmentType,
  getPlaceInDirection,
  placeKey,
  placesEqual,
} from '../engine/types';

interface BoardCanvasProps {
  engine: CarcassonneEngine;
  version: number;
  perspectivePlayerId: number;
  canInteract: boolean;
  canInteractCropCircle?: boolean;
  highlightedScoreEvent?: ScoreEvent | null;
  highlightedPlayerId?: number | null;
  selectedFollowerKind: FollowerKind;
  focusedFollowerConnectorIndex?: number | null;
  festivalReturnMode: boolean;
  pendingPlacement: { place: Place; rotation: Direction } | null;
  onSelectSlot: (place: Place, rotation: Direction) => void;
  onConfirmTilePlacement: (place: Place, rotation: Direction) => void;
  onUndoTilePlacement: () => void;
  onPlaceFollower: (connectorIndex: number, kind: FollowerKind) => void;
  onSkipFollower: () => void;
  onSelectFollowerKind: (kind: FollowerKind) => void;
  onToggleFestivalReturn: () => void;
  onFestivalReturnFollower: (followerId: string) => void;
  onCropCircleSelectFollower: (followerId: string) => void;
  showBrokenSlots: boolean;
  animationsEnabled?: boolean;
  resolvedTheme?: ResolvedTheme;
  onRequestReactionAtWorld?: (
    worldPos: { x: number; y: number },
    screenPos: { x: number; y: number }
  ) => void;
  cameraTransformRef?: React.MutableRefObject<{
    worldToScreen: (wx: number, wy: number) => { x: number; y: number } | null;
    screenToWorld: (sx: number, sy: number) => { x: number; y: number } | null;
    panToWorld: (wx: number, wy: number) => void;
  } | null>;
}

const TILE_SIZE = 128;
const MIN_ZOOM = 0.15;
const MAX_ZOOM = 2.4;

interface ActiveScoreAnim {
  event: ScoreEvent;
  startTime: number;
  duration: number;
  centerWorld: { x: number; y: number };
}

interface StaticBoardCache {
  key: string;
  canvas: HTMLCanvasElement;
  worldLeft: number;
  worldTop: number;
  worldWidth: number;
  worldHeight: number;
}

// Global image cache + multi-caller load listeners + low-LOD mipmap & tinted sprite caches
const imageCache = new Map<string, HTMLImageElement>();
const imageLoadListeners = new Map<string, Set<() => void>>();
const lowResTileCache = new Map<string, HTMLCanvasElement>();
const tintedSpriteCache = new Map<string, HTMLCanvasElement>();

function getTintedSprite(
  img: HTMLImageElement,
  cacheKey: string,
  tintColor: string
): CanvasImageSource {
  const existing = tintedSpriteCache.get(cacheKey);
  if (existing) return existing;

  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return img;

  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const octx = offscreen.getContext('2d');
  if (!octx) return img;

  octx.drawImage(img, 0, 0, w, h);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = tintColor;
  octx.fillRect(0, 0, w, h);
  tintedSpriteCache.set(cacheKey, offscreen);
  return offscreen;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function getCachedImage(url: string, onLoad?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(url);
  if (existing) {
    if (existing.complete) {
      if (existing.naturalWidth > 0) {
        return existing;
      }
      // Previous load failed; remove broken entry and retry
      imageCache.delete(url);
    } else {
      if (onLoad) {
        let listeners = imageLoadListeners.get(url);
        if (!listeners) {
          listeners = new Set();
          imageLoadListeners.set(url, listeners);
        }
        listeners.add(onLoad);
      }
      return null;
    }
  }

  const img = new Image();
  img.decoding = 'async';
  if (onLoad) {
    const listeners = new Set<() => void>([onLoad]);
    imageLoadListeners.set(url, listeners);
  }
  img.onload = () => {
    const listeners = imageLoadListeners.get(url);
    imageLoadListeners.delete(url);
    if (listeners) {
      listeners.forEach((cb) => cb());
    }
  };
  img.onerror = () => {
    imageCache.delete(url);
    imageLoadListeners.delete(url);
  };
  imageCache.set(url, img);
  img.src = url;
  return null;
}

function getCachedTileDrawable(
  url: string,
  useLowLod: boolean,
  onLoad?: () => void
): CanvasImageSource | null {
  if (useLowLod) {
    const existingLow = lowResTileCache.get(url);
    if (existingLow) return existingLow;
  }
  const fullImg = getCachedImage(url, onLoad);
  if (!fullImg) return null;
  if (!useLowLod) return fullImg;

  const lowCanvas = document.createElement('canvas');
  lowCanvas.width = 64;
  lowCanvas.height = 64;
  const lctx = lowCanvas.getContext('2d');
  if (lctx) {
    lctx.imageSmoothingEnabled = true;
    lctx.imageSmoothingQuality = 'medium';
    lctx.drawImage(fullImg, 0, 0, 64, 64);
    lowResTileCache.set(url, lowCanvas);
    return lowCanvas;
  }
  return fullImg;
}

export const BoardCanvas: React.FC<BoardCanvasProps> = ({
  engine,
  version,
  perspectivePlayerId,
  canInteract,
  canInteractCropCircle = true,
  highlightedScoreEvent = null,
  highlightedPlayerId = null,
  selectedFollowerKind,
  focusedFollowerConnectorIndex = null,
  festivalReturnMode,
  pendingPlacement,
  onSelectSlot,
  onConfirmTilePlacement,
  onUndoTilePlacement,
  onPlaceFollower,
  onSkipFollower,
  onSelectFollowerKind,
  onToggleFestivalReturn,
  onFestivalReturnFollower,
  onCropCircleSelectFollower,
  showBrokenSlots,
  animationsEnabled = true,
  resolvedTheme,
  onRequestReactionAtWorld,
  cameraTransformRef,
}) => {
  const { t } = useCarcassonneT();
  const contextTheme = useResolvedTheme();
  const activeTheme = resolvedTheme ?? contextTheme;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [camera, setCamera] = useState<{ x: number; y: number; zoom: number }>({
    x: 0,
    y: 0,
    zoom: 0.95,
  });
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const [hoveredPlace, setHoveredPlace] = useState<Place | null>(null);
  const [hoveredFollowerOption, setHoveredFollowerOption] =
    useState<FollowerPlacementOption | null>(null);
  const [hoveredBoardFollower, setHoveredBoardFollower] = useState<Follower | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  const hoveredPlaceRef = useRef<Place | null>(null);
  const hoveredFollowerOptionRef = useRef<FollowerPlacementOption | null>(null);
  const hoveredBoardFollowerRef = useRef<Follower | null>(null);

  // Cached table CanvasPattern and offscreen static board layer
  const tablePatternRef = useRef<{
    img: HTMLImageElement;
    pattern: CanvasPattern;
  } | null>(null);
  const staticBoardCacheRef = useRef<StaticBoardCache | null>(null);

  // Pointer & Pinch gesture tracking
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragStartRef = useRef<{
    x: number;
    y: number;
    camX: number;
    camY: number;
    moved: boolean;
  }>({
    x: 0,
    y: 0,
    camX: 0,
    camY: 0,
    moved: false,
  });
  const pinchStateRef = useRef<{
    lastDist: number;
    lastMidX: number;
    lastMidY: number;
  } | null>(null);

  // Camera smooth animation & on-board Score Animations
  const cameraAnimRef = useRef<{
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    startTime: number;
    duration: number;
  } | null>(null);
  const scoreAnimsRef = useRef<ActiveScoreAnim[]>([]);
  const lastSeenScoreCountRef = useRef<number>(engine.scoreEvents.length);
  const lastSeenPlacedTileKeyRef = useRef<string | null>(
    engine.lastPlacedTile
      ? `${engine.lastPlacedTile.place.x},${engine.lastPlacedTile.place.y}:${engine.placedTiles.size}`
      : null
  );
  const tilePlacementAnimRef = useRef<{
    place: Place;
    colorHex: string;
    startTime: number;
    duration: number;
  } | null>(null);
  const reactionFocusRef = useRef<{
    x: number;
    y: number;
    startTime: number;
    duration: number;
  } | null>(null);
  const pendingScoreTimeoutsRef = useRef<number[]>([]);

  const triggerRepaint = useCallback(() => {
    setRenderTick((t) => t + 1);
  }, []);

  // Precompute all unique segments occupied by `highlightedPlayerId` when a player card is tapped in the header
  const highlightedPlayerData = useMemo(() => {
    if (highlightedPlayerId === null) return null;
    const player = engine.players.find((p) => p.id === highlightedPlayerId);
    if (!player) return null;

    const seenConnectors = new Set<string>();
    const occupiedTileKeys = new Set<string>();
    const segments: {
      type: SegmentType;
      tiles: Place[];
      tileKeySet: Set<string>;
    }[] = [];

    let followerCount = 0;
    for (const f of engine.followers) {
      if (f.playerId !== highlightedPlayerId) continue;
      followerCount++;
      const pKey = placeKey(f.place);
      occupiedTileKeys.add(pKey);

      const cKey = `${pKey}:${f.connectorIndex}`;
      if (seenConnectors.has(cKey)) continue;

      const seg = engine.analyzeSegment(f.place, f.connectorIndex);
      if (!seg) continue;

      for (const c of seg.connectors) {
        seenConnectors.add(`${placeKey(c.place)}:${c.connectorIndex}`);
      }

      const tileKeySet = new Set<string>();
      const tiles: Place[] = [];
      for (const t of seg.tiles) {
        const k = placeKey(t.place);
        if (!tileKeySet.has(k)) {
          tileKeySet.add(k);
          occupiedTileKeys.add(k);
          tiles.push(t.place);
        }
      }
      segments.push({ type: seg.type, tiles, tileKeySet });
    }

    // Draw fields first so roads, cities, and cloisters render crisply on top
    segments.sort((a, b) => {
      const rank = (t: SegmentType) => (t === SegmentType.FIELD ? 0 : 1);
      return rank(a.type) - rank(b.type);
    });

    return {
      player,
      colorMeta: PLAYER_COLORS[player.color],
      followerCount,
      occupiedTileKeys,
      segments,
    };
  }, [engine, version, highlightedPlayerId]);

  // Immediately stop any active camera pans or canvas animations when animations are disabled
  useEffect(() => {
    if (!animationsEnabled) {
      pendingScoreTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
      pendingScoreTimeoutsRef.current = [];
      cameraAnimRef.current = null;
      tilePlacementAnimRef.current = null;
      scoreAnimsRef.current = [];
      triggerRepaint();
    }
  }, [animationsEnabled, triggerRepaint]);

  useEffect(() => {
    return () => {
      pendingScoreTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
      pendingScoreTimeoutsRef.current = [];
    };
  }, []);

  // Preload all UI textures, player follower sprites (single, double/big, builder, pig), outlines, and upcoming deck tiles
  useEffect(() => {
    const coreUrls = [
      '/game-assets/carcassonne/ui/table0.png',
      '/game-assets/carcassonne/Content/Images/cards_xl/cardsplaces_xpak/00_placer.png',
      '/game-assets/carcassonne/Content/Images/cards_xl/cardsplaces_xpak/01_broken.png',
      '/game-assets/carcassonne/Content/Images/cards_xl/cardsplaces_xpak/02_rotator.png',
      '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/PlacementMarker.png',
      getFollowerOutlineUrl('normal', SegmentType.CITY),
      getFollowerOutlineUrl('normal', SegmentType.FIELD),
      getFollowerOutlineUrl('big', SegmentType.CITY),
      getFollowerOutlineUrl('big', SegmentType.FIELD),
      getFollowerOutlineUrl('builder', SegmentType.CITY),
      getFollowerOutlineUrl('pig', SegmentType.FIELD),
    ];

    for (const pl of engine.players) {
      coreUrls.push(
        PLAYER_COLORS[pl.color].borderSprite,
        getFollowerSpriteUrl(pl.color, 'normal', SegmentType.CITY),
        getFollowerSpriteUrl(pl.color, 'normal', SegmentType.FIELD),
        getFollowerSpriteUrl(pl.color, 'big', SegmentType.CITY),
        getFollowerSpriteUrl(pl.color, 'big', SegmentType.FIELD),
        getFollowerSpriteUrl(pl.color, 'builder', SegmentType.CITY),
        getFollowerSpriteUrl(pl.color, 'pig', SegmentType.FIELD)
      );
    }

    if (engine.currentTile) {
      coreUrls.push(getTileSpriteUrl(engine.currentTile.id));
    }
    for (let i = 0; i < Math.min(4, engine.deck.length); i++) {
      coreUrls.push(getTileSpriteUrl(engine.deck[i]));
    }

    for (const url of coreUrls) {
      getCachedImage(url, triggerRepaint);
    }
  }, [engine, engine.currentTile?.id, triggerRepaint]);

  // Reset score count & placed tile tracker when a new game starts
  useEffect(() => {
    if (engine.scoreEvents.length === 0) {
      lastSeenScoreCountRef.current = 0;
      scoreAnimsRef.current = [];
    }
    if (engine.placedTiles.size <= 1) {
      lastSeenPlacedTileKeyRef.current = engine.lastPlacedTile
        ? `${engine.lastPlacedTile.place.x},${engine.lastPlacedTile.place.y}:${engine.placedTiles.size}`
        : null;
    }
  }, [engine, version]);

  // Trigger camera pan & pulse animation when a new tile is placed on the board (especially by AI or remote online opponents)
  useEffect(() => {
    const lt = engine.lastPlacedTile;
    if (!lt) {
      lastSeenPlacedTileKeyRef.current = null;
      return;
    }
    const key = `${lt.place.x},${lt.place.y}:${engine.placedTiles.size}`;
    if (key !== lastSeenPlacedTileKeyRef.current) {
      lastSeenPlacedTileKeyRef.current = key;
      if (!animationsEnabled) {
        return;
      }
      const now = performance.now();
      const owner = engine.players.find((p) => p.id === lt.placedByPlayerId);
      const colorHex = owner ? PLAYER_COLORS[owner.color].hex : '#facc15';

      tilePlacementAnimRef.current = {
        place: lt.place,
        colorHex,
        startTime: now,
        duration: 1100,
      };

      // Pan camera smoothly to the newly placed tile when placed by an opponent (or if far from view center)
      const targetX = -lt.place.x * TILE_SIZE;
      const targetY = -lt.place.y * TILE_SIZE;
      const distFromCenter = Math.hypot(
        cameraRef.current.x - targetX,
        cameraRef.current.y - targetY
      );
      if (!canInteract || distFromCenter > TILE_SIZE * 1.4) {
        cameraAnimRef.current = {
          startX: cameraRef.current.x,
          startY: cameraRef.current.y,
          targetX,
          targetY,
          startTime: now,
          duration: 520,
        };
      }
      triggerRepaint();
    }
  }, [engine, version, canInteract, animationsEnabled, triggerRepaint]);

  // Trigger camera pan & on-board score animation when mid-game ScoreEvents arrive
  useEffect(() => {
    const total = engine.scoreEvents.length;
    if (total > lastSeenScoreCountRef.current) {
      const newEvents = engine.scoreEvents
        .slice(lastSeenScoreCountRef.current)
        .filter((ev) => !ev.isEndOfGame);
      lastSeenScoreCountRef.current = total;

      if (!animationsEnabled) {
        return;
      }

      if (newEvents.length > 0) {
        const baseDelay = !canInteract ? 650 : 120;
        newEvents.forEach((ev, idx) => {
          if (ev.places && ev.places.length > 0) {
            let sumX = 0;
            let sumY = 0;
            for (const p of ev.places) {
              sumX += p.x * TILE_SIZE;
              sumY += p.y * TILE_SIZE;
            }
            const cx = sumX / ev.places.length;
            const cy = sumY / ev.places.length;

            const delayMs = baseDelay + idx * 1450;
            const timeoutId = window.setTimeout(() => {
              pendingScoreTimeoutsRef.current = pendingScoreTimeoutsRef.current.filter(
                (id) => id !== timeoutId
              );
              const animNow = performance.now();
              scoreAnimsRef.current.push({
                event: ev,
                startTime: animNow,
                duration: 2400,
                centerWorld: { x: cx, y: cy },
              });
              cameraAnimRef.current = {
                startX: cameraRef.current.x,
                startY: cameraRef.current.y,
                targetX: -cx,
                targetY: -cy,
                startTime: animNow,
                duration: 550,
              };
              triggerRepaint();
            }, delayMs);
            pendingScoreTimeoutsRef.current.push(timeoutId);
          }
        });
        if (newEvents.length === 1) {
          triggerRepaint();
        }
      }
    }
  }, [engine, version, canInteract, animationsEnabled, triggerRepaint]);

  // Step-by-step End-of-Game (or externally highlighted) ScoreEvent camera pan & animation
  useEffect(() => {
    if (
      !animationsEnabled ||
      !highlightedScoreEvent ||
      !highlightedScoreEvent.places ||
      highlightedScoreEvent.places.length === 0
    ) {
      return;
    }
    const now = performance.now();
    let sumX = 0;
    let sumY = 0;
    for (const p of highlightedScoreEvent.places) {
      sumX += p.x * TILE_SIZE;
      sumY += p.y * TILE_SIZE;
    }
    const cx = sumX / highlightedScoreEvent.places.length;
    const cy = sumY / highlightedScoreEvent.places.length;

    scoreAnimsRef.current = [
      {
        event: highlightedScoreEvent,
        startTime: now,
        duration: 2200,
        centerWorld: { x: cx, y: cy },
      },
    ];
    cameraAnimRef.current = {
      startX: cameraRef.current.x,
      startY: cameraRef.current.y,
      targetX: -cx,
      targetY: -cy,
      startTime: now,
      duration: 550,
    };
    triggerRepaint();
  }, [highlightedScoreEvent, animationsEnabled, triggerRepaint]);

  // Animation loop for active camera pan, tile placement pulse, or score animations
  useEffect(() => {
    let rafId: number | null = null;

    const step = (now: number) => {
      let needsNextFrame = false;

      if (cameraAnimRef.current) {
        const anim = cameraAnimRef.current;
        const t = Math.min(1, (now - anim.startTime) / anim.duration);
        // Ease out cubic
        const ease = 1 - Math.pow(1 - t, 3);
        const nx = anim.startX + (anim.targetX - anim.startX) * ease;
        const ny = anim.startY + (anim.targetY - anim.startY) * ease;
        setCamera((prev) => ({ ...prev, x: nx, y: ny }));
        if (t < 1) {
          needsNextFrame = true;
        } else {
          cameraAnimRef.current = null;
        }
      }

      if (tilePlacementAnimRef.current) {
        if (now - tilePlacementAnimRef.current.startTime < tilePlacementAnimRef.current.duration) {
          setRenderTick((tick) => tick + 1);
          needsNextFrame = true;
        } else {
          tilePlacementAnimRef.current = null;
          setRenderTick((tick) => tick + 1);
        }
      }

      if (scoreAnimsRef.current.length > 0) {
        scoreAnimsRef.current = scoreAnimsRef.current.filter(
          (a) => now - a.startTime < a.duration
        );
        setRenderTick((tick) => tick + 1);
        if (scoreAnimsRef.current.length > 0) {
          needsNextFrame = true;
        }
      }

      if (reactionFocusRef.current) {
        if (now - reactionFocusRef.current.startTime < reactionFocusRef.current.duration) {
          setRenderTick((tick) => tick + 1);
          needsNextFrame = true;
        } else {
          reactionFocusRef.current = null;
          setRenderTick((tick) => tick + 1);
        }
      }

      if (needsNextFrame) {
        rafId = requestAnimationFrame(step);
      }
    };

    if (
      cameraAnimRef.current ||
      tilePlacementAnimRef.current ||
      scoreAnimsRef.current.length > 0 ||
      reactionFocusRef.current
    ) {
      rafId = requestAnimationFrame(step);
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [version, renderTick]);

  // Zoom relative to a specific screen point (sx, sy) inside the canvas
  const zoomAtScreenPoint = useCallback(
    (sx: number, sy: number, zoomFactor: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      cameraAnimRef.current = null;

      setCamera((prev) => {
        const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev.zoom * zoomFactor));
        const dx = sx - canvas.width / 2;
        const dy = sy - canvas.height / 2;
        const newCamX = prev.x + dx * (1 / newZoom - 1 / prev.zoom);
        const newCamY = prev.y + dy * (1 / newZoom - 1 / prev.zoom);
        return { x: newCamX, y: newCamY, zoom: newZoom };
      });
    },
    []
  );

  // Native non-passive wheel listener for trackpad pinch-to-zoom (around cursor) and 2-finger pan
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraAnimRef.current = null;

      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      // Trackpad pinch gesture sets e.ctrlKey === true (or metaKey)
      if (e.ctrlKey || e.metaKey) {
        const zoomFactor = Math.exp(-e.deltaY * 0.01);
        zoomAtScreenPoint(sx, sy, zoomFactor);
      } else {
        // Two-finger swipe on trackpad (or regular scroll) pans the board in X and Y
        const modeScale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1;
        const dx = e.deltaX * modeScale;
        const dy = e.deltaY * modeScale;
        setCamera((prev) => ({
          ...prev,
          x: prev.x - dx / prev.zoom,
          y: prev.y - dy / prev.zoom,
        }));
      }
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [zoomAtScreenPoint]);

  const screenToWorld = useCallback(
    (sx: number, sy: number, canvas: HTMLCanvasElement) => {
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const wx = (sx - cx) / camera.zoom - camera.x;
      const wy = (sy - cy) / camera.zoom - camera.y;
      return { wx, wy };
    },
    [camera]
  );

  const worldToScreen = useCallback(
    (wx: number, wy: number, canvas: HTMLCanvasElement) => {
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const sx = (wx + camera.x) * camera.zoom + cx;
      const sy = (wy + camera.y) * camera.zoom + cy;
      return { sx, sy };
    },
    [camera]
  );

  // Expose coordinate converters to parent BoardReactionsOverlay so reactions pin to world map coordinates
  useEffect(() => {
    if (!cameraTransformRef) return;
    cameraTransformRef.current = {
      worldToScreen: (wx: number, wy: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const { sx, sy } = worldToScreen(wx, wy, canvas);
        return { x: sx, y: sy };
      },
      screenToWorld: (sx: number, sy: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const { wx, wy } = screenToWorld(sx, sy, canvas);
        return { x: wx, y: wy };
      },
      panToWorld: (wx: number, wy: number) => {
        pinchStateRef.current = null;
        if (animationsEnabled) {
          const now = performance.now();
          cameraAnimRef.current = {
            startX: cameraRef.current.x,
            startY: cameraRef.current.y,
            targetX: -wx,
            targetY: -wy,
            startTime: now,
            duration: 450,
          };
          reactionFocusRef.current = {
            x: wx,
            y: wy,
            startTime: now,
            duration: 950,
          };
          triggerRepaint();
        } else {
          cameraAnimRef.current = null;
          setCamera((prev) => ({ ...prev, x: -wx, y: -wy }));
        }
      },
    };
    return () => {
      cameraTransformRef.current = null;
    };
  }, [cameraTransformRef, worldToScreen, screenToWorld, animationsEnabled, triggerRepaint]);

  const worldToTilePlace = (wx: number, wy: number): Place => {
    const x = Math.floor((wx + TILE_SIZE / 2) / TILE_SIZE);
    const y = Math.floor((wy + TILE_SIZE / 2) / TILE_SIZE);
    return { x, y };
  };

  // Main Canvas Draw Function (Optimized with Frustum Culling, Static Board Offscreen Layer, Mipmap LOD & Fast Shadows)
  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    if (width === 0 || height === 0) return;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = activeTheme === 'light' ? '#ddd4c4' : '#1e1610';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(camera.x, camera.y);

    // Visible world frustum bounds for culling offscreen objects
    const visLeft = -width / 2 / camera.zoom - camera.x;
    const visTop = -height / 2 / camera.zoom - camera.y;
    const visRight = visLeft + width / camera.zoom;
    const visBottom = visTop + height / camera.zoom;
    const isLowLod = camera.zoom < 0.55;

    // 1. Draw table background aligned with the world tile grid (cached CanvasPattern)
    const tableImg = getCachedImage('/game-assets/carcassonne/ui/table0.png', triggerRepaint);
    if (tableImg) {
      if (!tablePatternRef.current || tablePatternRef.current.img !== tableImg) {
        const created = ctx.createPattern(tableImg, 'repeat');
        if (created) {
          tablePatternRef.current = { img: tableImg, pattern: created };
        }
      }
      const pattern = tablePatternRef.current?.pattern;
      if (pattern) {
        const repeatSize = TILE_SIZE * 3;
        const scaleFactor = repeatSize / tableImg.naturalWidth;
        const viewLeft = visLeft - TILE_SIZE * 3;
        const viewTop = visTop - TILE_SIZE * 3;
        const viewW = width / camera.zoom + TILE_SIZE * 6;
        const viewH = height / camera.zoom + TILE_SIZE * 6;

        ctx.save();
        ctx.translate(-TILE_SIZE / 2, -TILE_SIZE / 2);
        ctx.scale(scaleFactor, scaleFactor);
        ctx.fillStyle = pattern;
        ctx.fillRect(
          (viewLeft + TILE_SIZE / 2) / scaleFactor,
          (viewTop + TILE_SIZE / 2) / scaleFactor,
          viewW / scaleFactor,
          viewH / scaleFactor
        );
        ctx.restore();
      }
    }

    // Apply subtle sunlit / twilight table wash matching the global Light/Dark theme
    ctx.save();
    ctx.fillStyle =
      activeTheme === 'light' ? 'rgba(255, 248, 236, 0.28)' : 'rgba(16, 11, 7, 0.44)';
    ctx.fillRect(
      visLeft - TILE_SIZE,
      visTop - TILE_SIZE,
      width / camera.zoom + TILE_SIZE * 2,
      height / camera.zoom + TILE_SIZE * 2
    );
    ctx.restore();

    const currentPlayer = engine.getCurrentPlayer();
    const isHumanTurn = Boolean(currentPlayer && !currentPlayer.isAI && canInteract);

    // 2. Draw Placed Tiles via Cached Static Offscreen Layer (or Frustum-Culled Fallback)
    if (engine.placedTiles.size > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let loadedTileImagesCount = 0;

      for (const tile of engine.placedTiles.values()) {
        if (tile.place.x < minX) minX = tile.place.x;
        if (tile.place.x > maxX) maxX = tile.place.x;
        if (tile.place.y < minY) minY = tile.place.y;
        if (tile.place.y > maxY) maxY = tile.place.y;
        const spriteUrl = getTileSpriteUrl(tile.spec.id);
        if (getCachedImage(spriteUrl, triggerRepaint)) {
          loadedTileImagesCount++;
        }
      }

      const lodTilePx = isLowLod ? 64 : 128;
      const cols = maxX - minX + 1;
      const rows = maxY - minY + 1;
      const padTiles = 0.25; // extra margin around grid for drop-shadows
      const bufferW = Math.ceil((cols + padTiles * 2) * lodTilePx);
      const bufferH = Math.ceil((rows + padTiles * 2) * lodTilePx);
      const canUseStaticBuffer = bufferW <= 4096 && bufferH <= 4096;

      if (canUseStaticBuffer) {
        const cacheKey = `${engine.placedTiles.size}_${engine.lastPlacedTile?.id ?? ''}_${engine.lastPlacedTile?.place.x ?? 0},${engine.lastPlacedTile?.place.y ?? 0}_${engine.lastPlacedTile?.rotation ?? 0}_${lodTilePx}_${loadedTileImagesCount}`;
        if (!staticBoardCacheRef.current || staticBoardCacheRef.current.key !== cacheKey) {
          const offCanvas =
            staticBoardCacheRef.current?.canvas ?? document.createElement('canvas');
          if (offCanvas.width !== bufferW) offCanvas.width = bufferW;
          if (offCanvas.height !== bufferH) offCanvas.height = bufferH;

          const octx = offCanvas.getContext('2d');
          if (octx) {
            octx.clearRect(0, 0, bufferW, bufferH);
            const worldLeft = (minX - 0.5 - padTiles) * TILE_SIZE;
            const worldTop = (minY - 0.5 - padTiles) * TILE_SIZE;
            const worldWidth = (cols + padTiles * 2) * TILE_SIZE;
            const worldHeight = (rows + padTiles * 2) * TILE_SIZE;
            const scaleRatio = lodTilePx / TILE_SIZE;

            octx.save();
            octx.scale(scaleRatio, scaleRatio);
            octx.translate(-worldLeft, -worldTop);

            for (const tile of engine.placedTiles.values()) {
              const tx = tile.place.x * TILE_SIZE - TILE_SIZE / 2;
              const ty = tile.place.y * TILE_SIZE - TILE_SIZE / 2;

              // Fast hardware-friendly offset drop shadow instead of expensive Gaussian shadowBlur
              octx.fillStyle = 'rgba(0, 0, 0, 0.45)';
              octx.fillRect(tx + 4, ty + 6, TILE_SIZE, TILE_SIZE);
              octx.fillStyle = '#2a1a0e';
              octx.fillRect(tx + 1, ty + 1, TILE_SIZE - 2, TILE_SIZE - 2);

              const spriteUrl = getTileSpriteUrl(tile.spec.id);
              const tileDrawable = getCachedTileDrawable(
                spriteUrl,
                isLowLod,
                triggerRepaint
              );
              if (tileDrawable) {
                octx.save();
                octx.translate(tile.place.x * TILE_SIZE, tile.place.y * TILE_SIZE);
                octx.rotate((tile.rotation * Math.PI) / 2);
                octx.drawImage(
                  tileDrawable,
                  -TILE_SIZE / 2,
                  -TILE_SIZE / 2,
                  TILE_SIZE,
                  TILE_SIZE
                );
                octx.restore();
              }

              octx.strokeStyle = 'rgba(0,0,0,0.35)';
              octx.lineWidth = 1.5;
              octx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);
            }

            octx.restore();
            staticBoardCacheRef.current = {
              key: cacheKey,
              canvas: offCanvas,
              worldLeft,
              worldTop,
              worldWidth,
              worldHeight,
            };
          }
        }

        if (staticBoardCacheRef.current) {
          const sc = staticBoardCacheRef.current;
          ctx.drawImage(
            sc.canvas,
            sc.worldLeft,
            sc.worldTop,
            sc.worldWidth,
            sc.worldHeight
          );
        }
      } else {
        // Fallback for ultra-massive boards (>4096px): frustum-culled direct draw with low-LOD textures
        for (const tile of engine.placedTiles.values()) {
          const tx = tile.place.x * TILE_SIZE - TILE_SIZE / 2;
          const ty = tile.place.y * TILE_SIZE - TILE_SIZE / 2;
          if (
            tx + TILE_SIZE < visLeft ||
            tx > visRight ||
            ty + TILE_SIZE < visTop ||
            ty > visBottom
          ) {
            continue;
          }

          if (!isLowLod) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.fillRect(tx + 4, ty + 6, TILE_SIZE, TILE_SIZE);
          }

          const spriteUrl = getTileSpriteUrl(tile.spec.id);
          const tileDrawable = getCachedTileDrawable(spriteUrl, isLowLod, triggerRepaint);
          if (tileDrawable) {
            ctx.save();
            ctx.translate(tile.place.x * TILE_SIZE, tile.place.y * TILE_SIZE);
            ctx.rotate((tile.rotation * Math.PI) / 2);
            ctx.drawImage(
              tileDrawable,
              -TILE_SIZE / 2,
              -TILE_SIZE / 2,
              TILE_SIZE,
              TILE_SIZE
            );
            ctx.restore();
          }
        }
      }
    }

    // Highlight all tiles placed by OTHER players since `perspectivePlayerId`'s last completed turn
    // using each placing player's colored border (excluding `perspectivePlayerId`'s own moves).
    let lastMyCompletedTurn = 0;
    for (const t of engine.placedTiles.values()) {
      if (t.placedByPlayerId === perspectivePlayerId) {
        const isUncommittedCurrentTurn =
          engine.turnPhase === 'PLACE_FOLLOWER' &&
          engine.currentPlayerIndex === perspectivePlayerId &&
          t.turnNumber === engine.turnNumber;
        if (!isUncommittedCurrentTurn && t.turnNumber > lastMyCompletedTurn) {
          lastMyCompletedTurn = t.turnNumber;
        }
      }
    }

    for (const t of engine.placedTiles.values()) {
      if (
        t.placedByPlayerId < 0 ||
        t.placedByPlayerId === perspectivePlayerId ||
        t.turnNumber <= lastMyCompletedTurn
      ) {
        continue;
      }

      const tx = t.place.x * TILE_SIZE - TILE_SIZE / 2;
      const ty = t.place.y * TILE_SIZE - TILE_SIZE / 2;
      if (
        tx + TILE_SIZE + 8 < visLeft ||
        tx - 8 > visRight ||
        ty + TILE_SIZE + 8 < visTop ||
        ty - 8 > visBottom
      ) {
        continue;
      }

      const owner = engine.players.find((p) => p.id === t.placedByPlayerId);
      if (!owner) continue;
      const borderUrl = PLAYER_COLORS[owner.color].borderSprite;
      const borderImg = getCachedImage(borderUrl, triggerRepaint);
      if (borderImg) {
        ctx.drawImage(borderImg, tx - 4, ty - 4, TILE_SIZE + 8, TILE_SIZE + 8);
      } else {
        ctx.strokeStyle = PLAYER_COLORS[owner.color].hex;
        ctx.lineWidth = 4;
        ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);
      }
    }

    if (engine.lastPlacedTile) {
      const lt = engine.lastPlacedTile;
      const tx = lt.place.x * TILE_SIZE - TILE_SIZE / 2;
      const ty = lt.place.y * TILE_SIZE - TILE_SIZE / 2;

      // While the local player is still in PLACE_FOLLOWER on their own uncommitted tile,
      // highlight it with the active yellow selection outline (#facc15)
      if (
        engine.turnPhase === 'PLACE_FOLLOWER' &&
        lt.placedByPlayerId === perspectivePlayerId
      ) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);
      }

      // Draw expanding glow ring when a new tile has just been placed
      if (tilePlacementAnimRef.current) {
        const tpAnim = tilePlacementAnimRef.current;
        const elapsed = performance.now() - tpAnim.startTime;
        const p = Math.max(0, Math.min(1, elapsed / tpAnim.duration));
        const expand = p * 22;
        const alpha = 1 - p;
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = tpAnim.colorHex;
        ctx.lineWidth = 5 * (1 - p * 0.5);
        ctx.strokeRect(
          tx - expand,
          ty - expand,
          TILE_SIZE + expand * 2,
          TILE_SIZE + expand * 2
        );
        ctx.restore();
      }
    }

    // 3. During PLACE_TILE phase, draw border slots & pending tile preview (Frustum-Culled & Memoized)
    if (engine.turnPhase === 'PLACE_TILE' && isHumanTurn && engine.currentTile) {
      const borderSlots: BorderSlot[] = engine.getBorderSlots();
      const placerImg = getCachedImage(
        '/game-assets/carcassonne/Content/Images/cards_xl/cardsplaces_xpak/00_placer.png',
        triggerRepaint
      );
      const brokenImg = getCachedImage(
        '/game-assets/carcassonne/Content/Images/cards_xl/cardsplaces_xpak/01_broken.png',
        triggerRepaint
      );

      for (const slot of borderSlots) {
        const sx = slot.place.x * TILE_SIZE - TILE_SIZE / 2;
        const sy = slot.place.y * TILE_SIZE - TILE_SIZE / 2;
        if (
          sx + TILE_SIZE < visLeft ||
          sx > visRight ||
          sy + TILE_SIZE < visTop ||
          sy > visBottom
        ) {
          continue;
        }

        if (slot.validRotations.length > 0) {
          const isSelected =
            pendingPlacement && placesEqual(pendingPlacement.place, slot.place);
          const isHovered = hoveredPlace && placesEqual(hoveredPlace, slot.place);

          if (placerImg) {
            ctx.save();
            ctx.globalAlpha =
              activeTheme === 'dark'
                ? isSelected || isHovered
                  ? 1.0
                  : 0.78
                : isSelected || isHovered
                  ? 0.98
                  : 0.72;
            const placerDrawable =
              activeTheme === 'dark'
                ? getTintedSprite(placerImg, 'placer-dark', '#fde68a')
                : placerImg;
            ctx.drawImage(placerDrawable, sx, sy, TILE_SIZE, TILE_SIZE);
            ctx.restore();
          } else {
            ctx.strokeStyle = isSelected || isHovered ? '#fde047' : 'rgba(253, 224, 71, 0.5)';
            ctx.lineWidth = 3;
            ctx.strokeRect(sx + 4, sy + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          }

          if (isHovered && !isSelected) {
            const previewRot = slot.validRotations[0];
            const tileImg = getCachedImage(
              getTileSpriteUrl(engine.currentTile.id),
              triggerRepaint
            );
            if (tileImg) {
              ctx.save();
              ctx.globalAlpha = 0.6;
              ctx.translate(slot.place.x * TILE_SIZE, slot.place.y * TILE_SIZE);
              ctx.rotate((previewRot * Math.PI) / 2);
              ctx.drawImage(tileImg, -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
              ctx.restore();
            }
          }
        } else if (slot.isBroken && showBrokenSlots) {
          if (brokenImg) {
            ctx.save();
            ctx.globalAlpha = activeTheme === 'dark' ? 0.75 : 0.65;
            const brokenDrawable =
              activeTheme === 'dark'
                ? getTintedSprite(brokenImg, 'broken-dark', '#f3c6bc')
                : brokenImg;
            ctx.drawImage(brokenDrawable, sx, sy, TILE_SIZE, TILE_SIZE);
            ctx.restore();
          }
        }
      }

      // Draw active pending placement preview + rotator icon
      if (pendingPlacement) {
        const px = pendingPlacement.place.x * TILE_SIZE;
        const py = pendingPlacement.place.y * TILE_SIZE;
        const tileImg = getCachedImage(
          getTileSpriteUrl(engine.currentTile.id),
          triggerRepaint
        );
        if (tileImg) {
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
          ctx.fillRect(px - TILE_SIZE / 2 + 4, py - TILE_SIZE / 2 + 6, TILE_SIZE, TILE_SIZE);
          ctx.translate(px, py);
          ctx.rotate((pendingPlacement.rotation * Math.PI) / 2);
          ctx.drawImage(tileImg, -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
          ctx.restore();
        }

        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.strokeRect(
          px - TILE_SIZE / 2,
          py - TILE_SIZE / 2,
          TILE_SIZE,
          TILE_SIZE
        );

        const slot = borderSlots.find((s) => placesEqual(s.place, pendingPlacement.place));
        if (slot && slot.validRotations.length > 1) {
          const rotImg = getCachedImage(
            '/game-assets/carcassonne/Content/Images/cards_xl/cardsplaces_xpak/02_rotator.png',
            triggerRepaint
          );
          if (rotImg) {
            ctx.save();
            ctx.globalAlpha = 0.85;
            ctx.drawImage(rotImg, px - 32, py - 32, 64, 64);
            ctx.restore();
          }
        }
      }
    }

    // 4. Highlight hovered follower segment
    if (hoveredFollowerOption && engine.lastPlacedTile) {
      const seg = engine.analyzeSegment(
        engine.lastPlacedTile.place,
        hoveredFollowerOption.connectorIndex
      );
      if (seg) {
        for (const st of seg.tiles) {
          const tx = st.place.x * TILE_SIZE - TILE_SIZE / 2;
          const ty = st.place.y * TILE_SIZE - TILE_SIZE / 2;
          ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
          ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.strokeRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }
    }

    // 4b. Highlight all occupied objects (cities, roads, cloisters, fields) for the selected header player
    if (highlightedPlayerData && highlightedPlayerData.followerCount > 0) {
      const { colorMeta, occupiedTileKeys, segments } = highlightedPlayerData;

      // Gently dim placed tiles that are not part of any feature occupied by this player
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 4, 0.44)';
      for (const tile of engine.placedTiles.values()) {
        if (occupiedTileKeys.has(placeKey(tile.place))) continue;
        const tx = tile.place.x * TILE_SIZE - TILE_SIZE / 2;
        const ty = tile.place.y * TILE_SIZE - TILE_SIZE / 2;
        if (
          tx + TILE_SIZE < visLeft ||
          tx > visRight ||
          ty + TILE_SIZE < visTop ||
          ty > visBottom
        ) {
          continue;
        }
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
      }
      ctx.restore();

      // Highlight each occupied segment with a translucent tint and a clean contiguous outer perimeter
      for (const seg of segments) {
        const isField = seg.type === SegmentType.FIELD;
        ctx.save();

        // Tile fill tint
        ctx.fillStyle = colorMeta.hex;
        ctx.globalAlpha = isField ? 0.16 : 0.24;
        for (const place of seg.tiles) {
          const tx = place.x * TILE_SIZE - TILE_SIZE / 2;
          const ty = place.y * TILE_SIZE - TILE_SIZE / 2;
          if (
            tx + TILE_SIZE < visLeft ||
            tx > visRight ||
            ty + TILE_SIZE < visTop ||
            ty > visBottom
          ) {
            continue;
          }
          ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
        }

        // Contiguous outer perimeter border along exposed edges of the occupied segment
        ctx.globalAlpha = isField ? 0.85 : 0.95;
        ctx.strokeStyle = colorMeta.lightHex;
        ctx.lineWidth = isField ? 3 : 4;
        ctx.lineCap = 'round';
        if (isField) {
          ctx.setLineDash([8, 6]);
        }

        const inset = isField ? 4 : 2.5;
        ctx.beginPath();
        for (const place of seg.tiles) {
          const tx = place.x * TILE_SIZE - TILE_SIZE / 2;
          const ty = place.y * TILE_SIZE - TILE_SIZE / 2;
          if (
            tx + TILE_SIZE + 8 < visLeft ||
            tx - 8 > visRight ||
            ty + TILE_SIZE + 8 < visTop ||
            ty - 8 > visBottom
          ) {
            continue;
          }

          if (!seg.tileKeySet.has(placeKey(getPlaceInDirection(place, Direction.NORTH)))) {
            ctx.moveTo(tx + inset, ty + inset);
            ctx.lineTo(tx + TILE_SIZE - inset, ty + inset);
          }
          if (!seg.tileKeySet.has(placeKey(getPlaceInDirection(place, Direction.EAST)))) {
            ctx.moveTo(tx + TILE_SIZE - inset, ty + inset);
            ctx.lineTo(tx + TILE_SIZE - inset, ty + TILE_SIZE - inset);
          }
          if (!seg.tileKeySet.has(placeKey(getPlaceInDirection(place, Direction.SOUTH)))) {
            ctx.moveTo(tx + inset, ty + TILE_SIZE - inset);
            ctx.lineTo(tx + TILE_SIZE - inset, ty + TILE_SIZE - inset);
          }
          if (!seg.tileKeySet.has(placeKey(getPlaceInDirection(place, Direction.WEST)))) {
            ctx.moveTo(tx + inset, ty + inset);
            ctx.lineTo(tx + inset, ty + TILE_SIZE - inset);
          }
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Draw all placed Followers on the board (Frustum-Culled & Fast Drop-Shadow)
    const cropCircleTargets =
      engine.turnPhase === 'CROP_CIRCLE' ? engine.getCropCircleTargetsForActivePlayer() : [];

    for (const f of engine.followers) {
      const tile = engine.getPlacedTile(f.place);
      if (!tile) continue;
      const area = getAreaForConnector(tile.spec, f.connectorIndex);
      if (!area) continue;
      const basePos = area.followerPos || { x: 0.5, y: 0.5 };
      const rotPos = getRotatedFollowerScreenPosition(basePos, tile.rotation);

      let offsetX = 0;
      let offsetY = 0;
      if (f.kind === 'builder' || f.kind === 'pig') {
        offsetX = 14;
        offsetY = -10;
      }

      const fx = (tile.place.x - 0.5 + rotPos.x) * TILE_SIZE + offsetX;
      const fy = (tile.place.y - 0.5 + rotPos.y) * TILE_SIZE + offsetY;
      const isHighlightedPlayerFollower =
        highlightedPlayerId !== null && f.playerId === highlightedPlayerId;
      const isDimmedByPlayerHighlight =
        highlightedPlayerId !== null &&
        highlightedPlayerData !== null &&
        highlightedPlayerData.followerCount > 0 &&
        f.playerId !== highlightedPlayerId;
      const baseSize = f.kind === 'big' ? 46 : 36;
      const size = isHighlightedPlayerFollower ? Math.round(baseSize * 1.18) : baseSize;

      if (
        fx + size < visLeft ||
        fx - size > visRight ||
        fy + size < visTop ||
        fy - size > visBottom
      ) {
        continue;
      }

      const owner = engine.players.find((p) => p.id === f.playerId);
      const color = owner ? owner.color : 0;

      const isFestivalTarget =
        festivalReturnMode &&
        engine.turnPhase === 'PLACE_FOLLOWER' &&
        f.playerId === currentPlayer?.id;
      const isCropTarget =
        engine.turnPhase === 'CROP_CIRCLE' &&
        engine.cropCircleState.mode !== 'DECIDE' &&
        cropCircleTargets.some((t) => t.id === f.id);
      const isInteractiveTarget = isFestivalTarget || isCropTarget;

      ctx.save();
      if (isDimmedByPlayerHighlight) {
        ctx.globalAlpha = 0.3;
      }

      if (isHighlightedPlayerFollower && highlightedPlayerData) {
        const hlColor = highlightedPlayerData.colorMeta;
        ctx.save();
        ctx.beginPath();
        ctx.arc(fx, fy, size * 0.72, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(fx, fy, size * 0.66, 0, Math.PI * 2);
        ctx.fillStyle = hlColor.hex;
        ctx.globalAlpha = 0.5;
        ctx.fill();

        ctx.globalAlpha = 1;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = hlColor.lightHex;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(fx, fy, size * 0.72, 0, Math.PI * 2);
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      }

      if (isInteractiveTarget) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(fx, fy, size * 0.65, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fde047';
        ctx.stroke();
        ctx.restore();
      }

      const outlineUrl = getFollowerOutlineUrl(f.kind, area.type);
      const spriteUrl = getFollowerSpriteUrl(color, f.kind, area.type);
      const outlineImg = getCachedImage(outlineUrl, triggerRepaint);
      const spriteImg = getCachedImage(spriteUrl, triggerRepaint);

      if (!isLowLod) {
        ctx.beginPath();
        ctx.arc(fx + 1.5, fy + 3.5, size * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fill();
      }

      if (outlineImg) {
        ctx.drawImage(outlineImg, fx - size / 2 - 2, fy - size / 2 - 2, size + 4, size + 4);
      }
      if (spriteImg) {
        ctx.drawImage(spriteImg, fx - size / 2, fy - size / 2, size, size);
      } else {
        ctx.beginPath();
        ctx.arc(fx, fy, size / 2.4, 0, Math.PI * 2);
        ctx.fillStyle = owner ? PLAYER_COLORS[owner.color].hex : '#ef4444';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (f.kind === 'big') {
        ctx.save();
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.font = 'bold 11px sans-serif';
        ctx.strokeText('x2', fx + 10, fy - 10);
        ctx.fillText('x2', fx + 10, fy - 10);
        ctx.restore();
      }
      ctx.restore();
    }

    // 6. During PLACE_FOLLOWER phase, draw interactive PlacementMarker nodes on `lastPlacedTile`
    if (
      engine.turnPhase === 'PLACE_FOLLOWER' &&
      isHumanTurn &&
      engine.lastPlacedTile &&
      !festivalReturnMode
    ) {
      const options = engine.getFollowerPlacementOptions();
      const markerImg = getCachedImage(
        '/game-assets/carcassonne/Content/Images/cards_xl/followers_animated_xpak/PlacementMarker.png',
        triggerRepaint
      );

      for (const opt of options) {
        const canUseSelectedKind = opt.allowedKinds.includes(selectedFollowerKind);
        const mx = (engine.lastPlacedTile.place.x - 0.5 + opt.position.x) * TILE_SIZE;
        const my = (engine.lastPlacedTile.place.y - 0.5 + opt.position.y) * TILE_SIZE;
        const isHovered =
          (hoveredFollowerOption &&
            hoveredFollowerOption.connectorIndex === opt.connectorIndex) ||
          (focusedFollowerConnectorIndex !== null &&
            opt.connectorIndex === focusedFollowerConnectorIndex);

        ctx.save();
        const r = isHovered ? 20 : 16;

        if (!canUseSelectedKind) {
          ctx.globalAlpha = 0.35;
        }

        const typeColor =
          opt.segmentType === SegmentType.CITY
            ? '#f59e0b'
            : opt.segmentType === SegmentType.ROAD
            ? '#e2e8f0'
            : opt.segmentType === SegmentType.CLOISTER
            ? '#ef4444'
            : '#22c55e';

        ctx.beginPath();
        ctx.arc(mx, my, r + 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fill();

        if (markerImg) {
          ctx.drawImage(markerImg, mx - r, my - r, r * 2, r * 2);
        }

        ctx.beginPath();
        ctx.arc(mx, my, r - 2, 0, Math.PI * 2);
        ctx.strokeStyle = isHovered ? '#fde047' : typeColor;
        ctx.lineWidth = isHovered ? 3.5 : 2.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(mx, my, isHovered ? 8 : 6, 0, Math.PI * 2);
        ctx.fillStyle = PLAYER_COLORS[currentPlayer.color].hex;
        ctx.fill();
        ctx.restore();
      }
    }

    // 7. Draw Active On-Board Score Animations (glowing segment tiles + floating +Points badge)
    if (scoreAnimsRef.current.length > 0) {
      const now = performance.now();
      for (const anim of scoreAnimsRef.current) {
        const elapsed = now - anim.startTime;
        const progress = Math.max(0, Math.min(1, elapsed / anim.duration));
        const alpha =
          progress < 0.15
            ? progress / 0.15
            : progress > 0.75
            ? (1 - progress) / 0.25
            : 1;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * 0.012);

        const winnerPlayer = engine.players.find((p) => p.id === anim.event.playerIds[0]);
        const primaryHex = winnerPlayer
          ? PLAYER_COLORS[winnerPlayer.color].hex
          : '#facc15';
        const lightHex = winnerPlayer
          ? PLAYER_COLORS[winnerPlayer.color].lightHex
          : '#fef08a';

        ctx.save();
        ctx.globalAlpha = alpha;

        // Highlight each tile of the scored segment
        for (const p of anim.event.places) {
          const tx = p.x * TILE_SIZE - TILE_SIZE / 2;
          const ty = p.y * TILE_SIZE - TILE_SIZE / 2;

          ctx.fillStyle = primaryHex;
          ctx.globalAlpha = alpha * (0.18 + 0.15 * pulse);
          ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

          ctx.globalAlpha = alpha;
          ctx.strokeStyle = lightHex;
          ctx.lineWidth = 4 + pulse * 2;
          ctx.strokeRect(tx + 2, ty + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }

        // Draw rising floating score badge at the center of the segment
        const floatY = anim.centerWorld.y - progress * 44;
        const floatX = anim.centerWorld.x;
        const winnerNames = anim.event.playerIds
          .map((id) => engine.players.find((pl) => pl.id === id)?.name)
          .filter(Boolean)
          .join(', ');

        const badgeText = `+${anim.event.points} pts`;
        const subText = `${anim.event.description} • ${winnerNames}`;

        ctx.font = 'bold 22px Clarendon, Georgia, serif';
        const w1 = ctx.measureText(badgeText).width;
        ctx.font = 'bold 12px sans-serif';
        const w2 = ctx.measureText(subText).width;
        const boxW = Math.max(w1, w2) + 32;
        const boxH = 56;

        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = 'rgba(20, 14, 10, 0.92)';
        ctx.strokeStyle = primaryHex;
        ctx.lineWidth = 3;

        drawRoundedRect(ctx, floatX - boxW / 2, floatY - boxH / 2, boxW, boxH, 14);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 22px Clarendon, Georgia, serif';
        ctx.fillText(badgeText, floatX, floatY - 3);

        ctx.fillStyle = lightHex;
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(subText, floatX, floatY + 16);

        ctx.restore();
      }
    }

    if (reactionFocusRef.current) {
      const rf = reactionFocusRef.current;
      const elapsed = performance.now() - rf.startTime;
      const p = Math.max(0, Math.min(1, elapsed / rf.duration));
      if (p < 1) {
        const radius = 14 + p * 52;
        const alpha = (1 - p) * 0.9;
        ctx.save();
        ctx.beginPath();
        ctx.arc(rf.x, rf.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(249, 115, 22, ${alpha})`;
        ctx.lineWidth = Math.max(2, (5 * (1 - p)) / Math.max(0.4, camera.zoom));
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(rf.x, rf.y, 10 / Math.max(0.5, camera.zoom), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(251, 146, 60, ${alpha * 0.45})`;
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }, [
    engine,
    version,
    perspectivePlayerId,
    canInteract,
    camera,
    hoveredPlace,
    hoveredFollowerOption,
    hoveredBoardFollower,
    pendingPlacement,
    selectedFollowerKind,
    focusedFollowerConnectorIndex,
    festivalReturnMode,
    showBrokenSlots,
    highlightedPlayerId,
    highlightedPlayerData,
    renderTick,
    triggerRepaint,
    activeTheme,
  ]);

  // Redraw whenever dependencies or renderTick change
  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  // Resize observer — only updates canvas buffer size if dimensions actually changed, and immediately redraws!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const updateSize = () => {
      const rect = parent.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      drawCanvas();
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(parent);
    return () => ro.disconnect();
  }, [drawCanvas]);

  // Unified tap / click action at canvas coordinates (sx, sy)
  const handleTapAtCanvasPoint = (sx: number, sy: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { wx, wy } = screenToWorld(sx, sy, canvas);

    const currentPlayer = engine.getCurrentPlayer();
    const isHumanTurn = Boolean(currentPlayer && !currentPlayer.isAI && canInteract);

    // 1. Handle Crop Circle follower tap
    if (engine.turnPhase === 'CROP_CIRCLE' && engine.cropCircleState.mode !== 'DECIDE') {
      const activeCropPlayer = engine.getActiveCropCirclePlayer();
      if (!activeCropPlayer.isAI && canInteractCropCircle) {
        const targets = engine.getCropCircleTargetsForActivePlayer();
        for (const f of targets) {
          const tile = engine.getPlacedTile(f.place);
          if (!tile) continue;
          const area = getAreaForConnector(tile.spec, f.connectorIndex);
          if (!area) continue;
          const rotPos = getRotatedFollowerScreenPosition(
            area.followerPos || { x: 0.5, y: 0.5 },
            tile.rotation
          );
          const fx = (tile.place.x - 0.5 + rotPos.x) * TILE_SIZE;
          const fy = (tile.place.y - 0.5 + rotPos.y) * TILE_SIZE;
          if (Math.hypot(wx - fx, wy - fy) <= 28) {
            onCropCircleSelectFollower(f.id);
            return;
          }
        }
      }
      return;
    }

    if (!isHumanTurn || !currentPlayer) return;

    // 2. Handle PLACE_FOLLOWER phase taps
    if (engine.turnPhase === 'PLACE_FOLLOWER' && engine.lastPlacedTile) {
      if (festivalReturnMode) {
        const myFollowers = engine.getPlayerFollowersOnBoard(currentPlayer.id);
        for (const f of myFollowers) {
          const tile = engine.getPlacedTile(f.place);
          if (!tile) continue;
          const area = getAreaForConnector(tile.spec, f.connectorIndex);
          if (!area) continue;
          const rotPos = getRotatedFollowerScreenPosition(
            area.followerPos || { x: 0.5, y: 0.5 },
            tile.rotation
          );
          const fx = (tile.place.x - 0.5 + rotPos.x) * TILE_SIZE;
          const fy = (tile.place.y - 0.5 + rotPos.y) * TILE_SIZE;
          if (Math.hypot(wx - fx, wy - fy) <= 28) {
            onFestivalReturnFollower(f.id);
            return;
          }
        }
        return;
      }

      const options = engine.getFollowerPlacementOptions();
      for (const opt of options) {
        const mx = (engine.lastPlacedTile.place.x - 0.5 + opt.position.x) * TILE_SIZE;
        const my = (engine.lastPlacedTile.place.y - 0.5 + opt.position.y) * TILE_SIZE;
        if (Math.hypot(wx - mx, wy - my) <= 26) {
          const kindToUse = opt.allowedKinds.includes(selectedFollowerKind)
            ? selectedFollowerKind
            : opt.allowedKinds[0];
          onPlaceFollower(opt.connectorIndex, kindToUse);
          return;
        }
      }
      return;
    }

    // 3. Handle PLACE_TILE phase taps
    // Note: Clicking an already-selected slot ONLY rotates the tile (never auto-confirms!),
    // preventing any accidental placement from misclicks or double-clicks!
    if (engine.turnPhase === 'PLACE_TILE' && engine.currentTile) {
      const clickedPlace = worldToTilePlace(wx, wy);
      const slots = engine.getBorderSlots();
      const slot = slots.find(
        (s) => placesEqual(s.place, clickedPlace) && s.validRotations.length > 0
      );
      if (!slot) return;

      if (pendingPlacement && placesEqual(pendingPlacement.place, clickedPlace)) {
        if (slot.validRotations.length > 1) {
          const idx = slot.validRotations.indexOf(pendingPlacement.rotation);
          const nextRot = slot.validRotations[(idx + 1) % slot.validRotations.length];
          onSelectSlot(clickedPlace, nextRot);
        }
      } else {
        onSelectSlot(clickedPlace, slot.validRotations[0]);
      }
    }
  };

  const longPressReactionTimerRef = useRef<number | null>(null);
  const longPressReactionFiredRef = useRef(false);
  const lastLongPressFiredAtRef = useRef(0);

  const clearLongPressReaction = () => {
    if (longPressReactionTimerRef.current !== null) {
      window.clearTimeout(longPressReactionTimerRef.current);
      longPressReactionTimerRef.current = null;
    }
  };

  useEffect(() => {
    const clearPointers = () => {
      clearLongPressReaction();
      activePointersRef.current.clear();
      pinchStateRef.current = null;
      longPressReactionFiredRef.current = false;
    };
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') {
        clearPointers();
      }
    };
    window.addEventListener('blur', clearPointers);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      clearLongPressReaction();
      window.removeEventListener('blur', clearPointers);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, []);

  // Pointer Events (Mouse + Touch + Pinch-to-Zoom + Long-press Reactions)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.setPointerCapture(e.pointerId);
    cameraAnimRef.current = null;

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    activePointersRef.current.set(e.pointerId, { x: sx, y: sy });

    if (activePointersRef.current.size === 1) {
      dragStartRef.current = {
        x: sx,
        y: sy,
        camX: camera.x,
        camY: camera.y,
        moved: false,
      };
      pinchStateRef.current = null;

      clearLongPressReaction();
      longPressReactionFiredRef.current = false;
      if (onRequestReactionAtWorld) {
        longPressReactionTimerRef.current = window.setTimeout(() => {
          if (!dragStartRef.current.moved && activePointersRef.current.size === 1) {
            longPressReactionFiredRef.current = true;
            lastLongPressFiredAtRef.current = Date.now();
            try {
              if (canvas.hasPointerCapture(e.pointerId)) {
                canvas.releasePointerCapture(e.pointerId);
              }
            } catch {
              // ignore
            }
            activePointersRef.current.clear();
            pinchStateRef.current = null;
            const { wx, wy } = screenToWorld(sx, sy, canvas);
            onRequestReactionAtWorld({ x: wx, y: wy }, { x: sx, y: sy });
          }
        }, 480);
      }
    } else if (activePointersRef.current.size === 2) {
      clearLongPressReaction();
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      pinchStateRef.current = {
        lastDist: Math.max(10, dist),
        lastMidX: midX,
        lastMidY: midY,
      };
      dragStartRef.current.moved = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: sx, y: sy });

      // 2-finger pinch-to-zoom & pan on touchscreen
      if (activePointersRef.current.size === 2 && pinchStateRef.current) {
        const pts = Array.from(activePointersRef.current.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;

        const prevPinch = pinchStateRef.current;
        const zoomFactor = dist / prevPinch.lastDist;
        const panDx = midX - prevPinch.lastMidX;
        const panDy = midY - prevPinch.lastMidY;

        pinchStateRef.current = {
          lastDist: dist,
          lastMidX: midX,
          lastMidY: midY,
        };

        setCamera((prev) => {
          const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev.zoom * zoomFactor));
          const dx = midX - canvas.width / 2;
          const dy = midY - canvas.height / 2;
          const zoomedCamX = prev.x + dx * (1 / newZoom - 1 / prev.zoom);
          const zoomedCamY = prev.y + dy * (1 / newZoom - 1 / prev.zoom);
          return {
            x: zoomedCamX + panDx / newZoom,
            y: zoomedCamY + panDy / newZoom,
            zoom: newZoom,
          };
        });
        return;
      }

      // 1-pointer drag pan
      if (activePointersRef.current.size === 1) {
        const dx = sx - dragStartRef.current.x;
        const dy = sy - dragStartRef.current.y;
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
          dragStartRef.current.moved = true;
          clearLongPressReaction();
        }
        if (dragStartRef.current.moved) {
          setCamera((prev) => ({
            ...prev,
            x: dragStartRef.current.camX + dx / prev.zoom,
            y: dragStartRef.current.camY + dy / prev.zoom,
          }));
        }
        return;
      }
    }

    // Hover feedback when pointer is not dragging
    const { wx, wy } = screenToWorld(sx, sy, canvas);

    let foundOpt: FollowerPlacementOption | null = null;
    if (engine.turnPhase === 'PLACE_FOLLOWER' && engine.lastPlacedTile && !festivalReturnMode) {
      const options = engine.getFollowerPlacementOptions();
      for (const opt of options) {
        const mx = (engine.lastPlacedTile.place.x - 0.5 + opt.position.x) * TILE_SIZE;
        const my = (engine.lastPlacedTile.place.y - 0.5 + opt.position.y) * TILE_SIZE;
        if (Math.hypot(wx - mx, wy - my) <= 22) {
          foundOpt = opt;
          break;
        }
      }
    }
    if (
      (foundOpt?.connectorIndex ?? null) !==
      (hoveredFollowerOptionRef.current?.connectorIndex ?? null)
    ) {
      hoveredFollowerOptionRef.current = foundOpt;
      setHoveredFollowerOption(foundOpt);
    }

    let foundBoardFollower: Follower | null = null;
    for (const f of engine.followers) {
      const tile = engine.getPlacedTile(f.place);
      if (!tile) continue;
      const area = getAreaForConnector(tile.spec, f.connectorIndex);
      if (!area) continue;
      const rotPos = getRotatedFollowerScreenPosition(
        area.followerPos || { x: 0.5, y: 0.5 },
        tile.rotation
      );
      const fx = (tile.place.x - 0.5 + rotPos.x) * TILE_SIZE;
      const fy = (tile.place.y - 0.5 + rotPos.y) * TILE_SIZE;
      if (Math.hypot(wx - fx, wy - fy) <= 24) {
        foundBoardFollower = f;
        break;
      }
    }
    if ((foundBoardFollower?.id ?? null) !== (hoveredBoardFollowerRef.current?.id ?? null)) {
      hoveredBoardFollowerRef.current = foundBoardFollower;
      setHoveredBoardFollower(foundBoardFollower);
    }

    const nextPlace = worldToTilePlace(wx, wy);
    if (
      !hoveredPlaceRef.current ||
      hoveredPlaceRef.current.x !== nextPlace.x ||
      hoveredPlaceRef.current.y !== nextPlace.y
    ) {
      hoveredPlaceRef.current = nextPlace;
      setHoveredPlace(nextPlace);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    clearLongPressReaction();
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    const wasSinglePointerTap =
      activePointersRef.current.size === 1 &&
      activePointersRef.current.has(e.pointerId) &&
      !dragStartRef.current.moved &&
      !longPressReactionFiredRef.current &&
      e.type === 'pointerup';
    longPressReactionFiredRef.current = false;

    activePointersRef.current.delete(e.pointerId);

    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }
    if (activePointersRef.current.size === 1) {
      // Transition smoothly from 2 fingers back to 1 finger without jumping
      const remaining = Array.from(activePointersRef.current.values())[0];
      dragStartRef.current = {
        x: remaining.x,
        y: remaining.y,
        camX: camera.x,
        camY: camera.y,
        moved: true,
      };
    }

    if (wasSinglePointerTap && canvas) {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      handleTapAtCanvasPoint(sx, sy);
    }
  };

  const segmentTypeLabel = (tSeg: SegmentType) => {
    switch (tSeg) {
      case SegmentType.CITY:
        return t('board.segCity');
      case SegmentType.ROAD:
        return t('board.segRoad');
      case SegmentType.CLOISTER:
        return t('board.segCloister');
      case SegmentType.FIELD:
        return t('board.segField');
      default:
        return t('board.segFeature');
    }
  };

  // Compute screen coordinates for floating on-board action buttons below pendingPlacement or lastPlacedTile
  const currentPlayer = engine.getCurrentPlayer();
  const isHumanTurn = Boolean(currentPlayer && !currentPlayer.isAI && canInteract);

  const clampScreenCoords = (raw: { sx: number; sy: number }, halfWidth = 140) => {
    const c = canvasRef.current;
    if (!c) return raw;
    const effectiveHalf = Math.min(halfWidth, Math.max(16, c.width / 2 - 8));
    return {
      sx: Math.max(effectiveHalf, Math.min(c.width - effectiveHalf, raw.sx)),
      sy: Math.max(48, Math.min(c.height - 64, raw.sy)),
    };
  };

  let pendingScreenPos: { sx: number; sy: number } | null = null;
  let pendingSlotValidRotations: Direction[] = [];
  if (
    engine.turnPhase === 'PLACE_TILE' &&
    pendingPlacement &&
    canvasRef.current &&
    isHumanTurn
  ) {
    const wx = pendingPlacement.place.x * TILE_SIZE;
    const wy = (pendingPlacement.place.y + 0.65) * TILE_SIZE;
    pendingScreenPos = clampScreenCoords(worldToScreen(wx, wy, canvasRef.current), 135);
    const slot = engine
      .getBorderSlots()
      .find((s) => placesEqual(s.place, pendingPlacement.place));
    if (slot) {
      pendingSlotValidRotations = slot.validRotations;
    }
  }

  let followerScreenPos: { sx: number; sy: number } | null = null;
  const allowedFollowerKinds = new Set<FollowerKind>();
  let canReturnFestival = false;
  if (
    engine.turnPhase === 'PLACE_FOLLOWER' &&
    engine.lastPlacedTile &&
    canvasRef.current &&
    isHumanTurn
  ) {
    const wx = engine.lastPlacedTile.place.x * TILE_SIZE;
    const wy = (engine.lastPlacedTile.place.y + 0.65) * TILE_SIZE;
    const opts = engine.getFollowerPlacementOptions();
    opts.forEach((o) => o.allowedKinds.forEach((k) => allowedFollowerKinds.add(k)));
    canReturnFestival = engine.canReturnFollowerOnFestival();
    const estimatedHalfWidth =
      120 + (allowedFollowerKinds.size + (canReturnFestival ? 1 : 0)) * 26;
    followerScreenPos = clampScreenCoords(
      worldToScreen(wx, wy, canvasRef.current),
      estimatedHalfWidth
    );
  }

  const hasFollowerChoices = allowedFollowerKinds.size > 0 || canReturnFestival;

  const isHoveringInteractive = Boolean(hoveredFollowerOption || hoveredBoardFollower);

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onLostPointerCapture={handlePointerUpOrCancel}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!onRequestReactionAtWorld || !canvasRef.current) return;
          if (Date.now() - lastLongPressFiredAtRef.current < 700) return;
          const rect = canvasRef.current.getBoundingClientRect();
          const sx = e.clientX - rect.left;
          const sy = e.clientY - rect.top;
          const { wx, wy } = screenToWorld(sx, sy, canvasRef.current);
          onRequestReactionAtWorld({ x: wx, y: wy }, { x: sx, y: sy });
        }}
        style={{ touchAction: 'none' }}
        className={`w-full h-full block ${
          isHoveringInteractive ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
        }`}
      />

      {/* 1. Floating On-Board Confirm / Rotate Pill right below the selected tile (PLACE_TILE) */}
      {pendingPlacement && pendingScreenPos && (
        <div
          style={{
            left: `${pendingScreenPos.sx}px`,
            top: `${pendingScreenPos.sy}px`,
          }}
          className="absolute z-10 -translate-x-1/2 w-max max-w-[calc(100%-16px)] flex flex-wrap items-center justify-center gap-1.5 game-panel border-amber-500/80 rounded-xl p-1 whitespace-nowrap"
        >
          {pendingSlotValidRotations.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const idx = pendingSlotValidRotations.indexOf(pendingPlacement.rotation);
                const nextRot =
                  pendingSlotValidRotations[(idx + 1) % pendingSlotValidRotations.length];
                onSelectSlot(pendingPlacement.place, nextRot);
              }}
              className="cursor-pointer shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg game-control game-accent-text text-sm font-medium transition"
            >
              <RotateCw className="w-4 h-4 shrink-0" />
              <span>{t('board.rotate')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onConfirmTilePlacement(pendingPlacement.place, pendingPlacement.rotation);
            }}
            className="cursor-pointer shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 hover:ring-2 hover:ring-emerald-300/60 text-stone-950 text-sm font-medium shadow transition"
          >
            <Check className="w-4 h-4 shrink-0 stroke-[3]" />
            <span>{t('board.place')}</span>
          </button>
        </div>
      )}

      {/* 2. Floating On-Board Follower / Undo / Skip Pill right below the placed tile (PLACE_FOLLOWER) */}
      {followerScreenPos && currentPlayer && (
        <div
          style={{
            left: `${followerScreenPos.sx}px`,
            top: `${followerScreenPos.sy}px`,
          }}
          className="absolute z-10 -translate-x-1/2 w-max max-w-[calc(100%-16px)] flex flex-wrap items-center justify-center gap-1.5 game-panel border-amber-500/80 rounded-xl p-1 whitespace-nowrap"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUndoTilePlacement();
            }}
            title={t('board.backTitle')}
            className="cursor-pointer shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg game-control game-accent-text text-sm font-medium transition"
          >
            <Undo2 className="w-4 h-4 shrink-0" />
            <span>{t('board.back')}</span>
          </button>

          {/* Compact follower type selector right inside the floating pill */}
          {hasFollowerChoices && (
            <div className="shrink-0 flex items-center gap-1 game-surface px-1 py-0.5 rounded-lg">
              {allowedFollowerKinds.has('normal') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectFollowerKind('normal');
                  }}
                  title={t('board.followerMeeple')}
                  className={`cursor-pointer shrink-0 min-w-8 min-h-8 flex items-center justify-center p-1 rounded border transition ${
                    !festivalReturnMode && selectedFollowerKind === 'normal'
                      ? 'bg-amber-500/25 border-amber-500 dark:border-amber-400 game-text shadow-inner hover:bg-amber-500/35'
                      : 'border-transparent game-text-secondary hover:bg-amber-500/15 hover:border-amber-500/40'
                  }`}
                >
                  <img
                    src={getFollowerSpriteUrl(
                      currentPlayer.color,
                      'normal',
                      SegmentType.CITY
                    )}
                    alt="Meeple"
                    width={22}
                    height={22}
                    draggable={false}
                    className="w-[22px] h-[22px] min-w-[22px] min-h-[22px] max-w-none shrink-0 object-contain pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                  />
                </button>
              )}

              {allowedFollowerKinds.has('big') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectFollowerKind('big');
                  }}
                  title={t('board.followerBig')}
                  className={`cursor-pointer shrink-0 min-h-8 flex items-center gap-1 px-1.5 py-1 rounded border text-sm font-medium transition ${
                    !festivalReturnMode && selectedFollowerKind === 'big'
                      ? 'bg-amber-500/25 border-amber-500 dark:border-amber-400 game-accent-text shadow-inner hover:bg-amber-500/35'
                      : 'border-transparent game-accent-text hover:bg-amber-500/15 hover:border-amber-500/40'
                  }`}
                >
                  <img
                    src={getFollowerSpriteUrl(
                      currentPlayer.color,
                      'big',
                      SegmentType.CITY
                    )}
                    alt="Large Follower"
                    width={22}
                    height={22}
                    draggable={false}
                    className="w-[22px] h-[22px] min-w-[22px] min-h-[22px] max-w-none shrink-0 object-contain pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                  />
                  <span className="leading-none">x2</span>
                </button>
              )}

              {allowedFollowerKinds.has('builder') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectFollowerKind('builder');
                  }}
                  title={t('board.followerBuilder')}
                  className={`cursor-pointer shrink-0 min-w-8 min-h-8 flex items-center justify-center p-1 rounded border transition ${
                    !festivalReturnMode && selectedFollowerKind === 'builder'
                      ? 'bg-sky-500/25 border-sky-500 dark:border-sky-400 text-sky-800 dark:text-sky-100 shadow-inner hover:bg-sky-500/35'
                      : 'border-transparent hover:bg-sky-500/15 hover:border-sky-500/40'
                  }`}
                >
                  <img
                    src={getFollowerSpriteUrl(
                      currentPlayer.color,
                      'builder',
                      SegmentType.CITY
                    )}
                    alt="Builder"
                    width={22}
                    height={22}
                    draggable={false}
                    className="w-[22px] h-[22px] min-w-[22px] min-h-[22px] max-w-none shrink-0 object-contain pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                  />
                </button>
              )}

              {allowedFollowerKinds.has('pig') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectFollowerKind('pig');
                  }}
                  title={t('board.followerPig')}
                  className={`cursor-pointer shrink-0 min-w-8 min-h-8 flex items-center justify-center p-1 rounded border transition ${
                    !festivalReturnMode && selectedFollowerKind === 'pig'
                      ? 'bg-pink-500/25 border-pink-500 dark:border-pink-400 text-pink-800 dark:text-pink-100 shadow-inner hover:bg-pink-500/35'
                      : 'border-transparent hover:bg-pink-500/15 hover:border-pink-500/40'
                  }`}
                >
                  <img
                    src={getFollowerSpriteUrl(
                      currentPlayer.color,
                      'pig',
                      SegmentType.FIELD
                    )}
                    alt="Pig"
                    width={22}
                    height={22}
                    draggable={false}
                    className="w-[22px] h-[22px] min-w-[22px] min-h-[22px] max-w-none shrink-0 object-contain pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
                  />
                </button>
              )}

              {canReturnFestival && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFestivalReturn();
                  }}
                  title={t('board.festivalTitle')}
                  className={`cursor-pointer shrink-0 min-w-8 min-h-8 flex items-center justify-center px-1.5 py-0.5 rounded border text-sm font-medium transition ${
                    festivalReturnMode
                      ? 'bg-purple-500/30 border-purple-500 dark:border-purple-400 text-purple-900 dark:text-purple-100 hover:bg-purple-500/40'
                      : 'border-transparent text-purple-700 dark:text-purple-300 hover:bg-purple-500/15 hover:border-purple-500/40'
                  }`}
                >
                  🎪
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkipFollower();
            }}
            title={t('board.skipTitle')}
            className="cursor-pointer shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 hover:ring-2 hover:ring-emerald-300/60 text-white text-sm font-medium shadow transition"
          >
            <SkipForward className="w-4 h-4 shrink-0" />
            <span>{t('board.skip')}</span>
          </button>
        </div>
      )}

      {/* Hovered Follower Marker Tooltip */}
      {hoveredFollowerOption && (
        <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 game-panel game-accent-badge px-4 py-1.5 rounded-xl text-sm font-medium flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 animate-pulse" />
          <span>{segmentTypeLabel(hoveredFollowerOption.segmentType)}</span>
        </div>
      )}
    </div>
  );
};
