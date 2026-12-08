import { PatternPlayer } from './music/PatternPlayer';

const SFX_STORAGE_KEY = 'play_oreki_sfx_v1';
const MUSIC_STORAGE_KEY = 'play_oreki_music_v1';

export const PLATFORM_MENU_MUSIC_URL = 'synth:lobby';

class SoundService {
  private sfxEnabled = (() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem(SFX_STORAGE_KEY);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  })();
  private musicEnabled = (() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem(MUSIC_STORAGE_KEY);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  })();
  private musicTrackUrl: string | null = null;
  private musicAudio: HTMLAudioElement | null = null;
  private musicSavedTime = 0;
  private musicSavedTrackUrl: string | null = null;
  private musicOpSeq = 0;
  private audioCtx: AudioContext | null = null;
  private patternPlayer = new PatternPlayer();
  private synthLastPreset: string | null = null;
  private synthSavedCycle = 0;
  private pendingMusicResume = false;
  private bufferCache: Map<string, AudioBuffer> = new Map();
  private loadingBuffers: Map<string, Promise<AudioBuffer | null>> = new Map();
  private unlocked = false;
  private isAppActive =
    typeof document === 'undefined'
      ? true
      : !document.hidden && (typeof document.hasFocus === 'function' ? document.hasFocus() : true);

  constructor() {
    if (typeof window !== 'undefined') {
      const handleFirstGesture = () => {
        this.unlock();
      };
      window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
      window.addEventListener('touchstart', handleFirstGesture, { passive: true });
      window.addEventListener('click', handleFirstGesture, { passive: true });
      window.addEventListener('keydown', handleFirstGesture, { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.handleAppBackgrounded();
        } else {
          this.handleAppForegrounded();
        }
      });
      window.addEventListener('blur', () => this.handleAppBackgrounded());
      window.addEventListener('pagehide', () => this.handleAppBackgrounded());
      document.addEventListener('freeze', () => this.handleAppBackgrounded());
      window.addEventListener('focus', () => this.handleAppForegrounded());
      window.addEventListener('pageshow', () => this.handleAppForegrounded());
    }
  }

  private saveCurrentAudioPosition(): void {
    if (
      this.musicAudio &&
      this.musicTrackUrl &&
      !this.musicTrackUrl.startsWith('synth:') &&
      Number.isFinite(this.musicAudio.currentTime) &&
      this.musicAudio.currentTime > 0
    ) {
      this.musicSavedTime = this.musicAudio.currentTime;
      this.musicSavedTrackUrl = this.musicTrackUrl;
    }
  }

  private restoreMusicPosition(audio: HTMLAudioElement): void {
    if (this.musicSavedTrackUrl !== this.musicTrackUrl || this.musicSavedTime <= 0) return;
    const safeTime =
      Number.isFinite(audio.duration) && audio.duration > 0
        ? this.musicSavedTime % audio.duration
        : this.musicSavedTime;
    if (Math.abs(audio.currentTime - safeTime) > 0.5) {
      try {
        audio.currentTime = safeTime;
      } catch {
        // ignore seek error before metadata loads
      }
    }
  }

  private handleAppBackgrounded(): void {
    this.isAppActive = false;
    this.musicOpSeq++;
    this.pauseSynthMusic();
    this.saveCurrentAudioPosition();
    if (this.musicAudio && !this.musicAudio.paused) {
      this.musicAudio.pause();
    }
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend().catch(() => {});
    }
    this.pendingMusicResume = this.musicEnabled;
  }

  private handleAppForegrounded(): void {
    if (typeof document !== 'undefined' && document.hidden) return;
    this.isAppActive = true;
    if (this.audioCtx && this.audioCtx.state !== 'running') {
      this.audioCtx
        .resume()
        .then(() => {
          if (
            this.isAppActive &&
            (typeof document === 'undefined' || !document.hidden) &&
            this.musicEnabled
          ) {
            this.syncMusicPlayback();
          }
        })
        .catch(() => {});
    }
    if (this.musicEnabled) {
      this.syncMusicPlayback();
    }
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      try {
        this.audioCtx = new Ctx();
      } catch {
        return null;
      }
    }
    return this.audioCtx;
  }

  /**
   * Unlocks Web Audio API on iOS / iPadOS Safari inside a user gesture and opts into
   * 'playback' AudioSession (iOS 17+) so SFX play even when the silent bell toggle is on.
   */
  public unlock(): void {
    if (typeof document === 'undefined' || !document.hidden) {
      this.isAppActive = true;
    }

    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // ignore on browsers without navigator.audioSession
    }

    const ctx = this.getAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
        ctx
          .resume()
          .then(() => {
            if (
              this.musicEnabled &&
              this.isAppActive &&
              (typeof document === 'undefined' || !document.hidden)
            ) {
              this.syncMusicPlayback();
            }
          })
          .catch(() => {});
      }

      if (!this.unlocked) {
        try {
          const silentBuf = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = silentBuf;
          src.connect(ctx.destination);
          src.start(0);
          this.unlocked = true;
        } catch {
          // retry on next gesture
        }
      }
    }

    if (
      this.musicEnabled &&
      this.isAppActive &&
      (typeof document === 'undefined' || !document.hidden)
    ) {
      this.syncMusicPlayback();
    }
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setSfxEnabled(val: boolean): void {
    this.sfxEnabled = val;
    try {
      window.localStorage.setItem(SFX_STORAGE_KEY, String(val));
    } catch {
      // ignore storage restrictions
    }
    if (val) {
      this.unlock();
    }
  }

  public toggleSfx(): boolean {
    const next = !this.sfxEnabled;
    this.setSfxEnabled(next);
    return next;
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public setMusicEnabled(val: boolean): void {
    this.musicEnabled = val;
    try {
      window.localStorage.setItem(MUSIC_STORAGE_KEY, String(val));
    } catch {
      // ignore storage restrictions
    }
    if (val) {
      this.unlock();
    }
    this.syncMusicPlayback();
  }

  public setMusicTrack(url: string | null): void {
    const normalized = url || null;
    if (this.musicTrackUrl === normalized) {
      if (this.musicEnabled && this.pendingMusicResume) {
        this.syncMusicPlayback();
      }
      return;
    }
    this.musicTrackUrl = normalized;
    this.musicOpSeq++;
    this.musicSavedTime = 0;
    this.musicSavedTrackUrl = normalized;
    this.stopSynthMusic();
    this.synthSavedCycle = 0;
    this.synthLastPreset = null;
    if (this.musicAudio && normalized && !normalized.startsWith('synth:')) {
      this.musicAudio.pause();
      try {
        this.musicAudio.currentTime = 0;
      } catch {
        // ignore seek error before load
      }
    }
    this.syncMusicPlayback();
  }

  public toggleMusic(): boolean {
    this.setMusicEnabled(!this.musicEnabled);
    return this.musicEnabled;
  }

  private pauseSynthMusic(): void {
    if (this.patternPlayer.getActivePreset()) {
      this.synthSavedCycle = this.patternPlayer.pause();
    }
  }

  private stopSynthMusic(): void {
    if (this.patternPlayer.getActivePreset()) {
      this.synthSavedCycle = this.patternPlayer.pause();
    }
    this.patternPlayer.stop();
  }

  private startSynthMusic(presetKey: string): void {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    if (ctx.state !== 'running') {
      this.pendingMusicResume = true;
      ctx
        .resume()
        .then(() => {
          if (
            this.isAppActive &&
            (typeof document === 'undefined' || !document.hidden) &&
            this.musicEnabled &&
            this.musicTrackUrl === `synth:${presetKey}`
          ) {
            this.syncMusicPlayback();
          }
        })
        .catch(() => {});
      return;
    }

    if (this.patternPlayer.getActivePreset() === presetKey) {
      this.pendingMusicResume = false;
      this.patternPlayer.resume(ctx);
      return;
    }

    const resumeCycle = this.synthLastPreset === presetKey ? this.synthSavedCycle : 0;
    this.stopSynthMusic();
    this.pendingMusicResume = false;
    this.synthLastPreset = presetKey;
    this.patternPlayer.start(ctx, presetKey, resumeCycle);
  }

  private syncMusicPlayback(): void {
    if (!this.musicEnabled || !this.musicTrackUrl) {
      this.musicOpSeq++;
      this.stopSynthMusic();
      this.saveCurrentAudioPosition();
      if (this.musicAudio && !this.musicAudio.paused) {
        this.musicAudio.pause();
      }
      this.pendingMusicResume = false;
      return;
    }

    if (!this.isAppActive || (typeof document !== 'undefined' && document.hidden)) {
      this.musicOpSeq++;
      this.pauseSynthMusic();
      this.saveCurrentAudioPosition();
      if (this.musicAudio && !this.musicAudio.paused) {
        this.musicAudio.pause();
      }
      this.pendingMusicResume = true;
      return;
    }

    if (this.musicTrackUrl.startsWith('synth:')) {
      if (this.musicAudio && !this.musicAudio.paused) {
        this.musicAudio.pause();
      }
      const presetKey = this.musicTrackUrl.slice('synth:'.length);
      this.startSynthMusic(presetKey);
      return;
    }

    // URL-based audio track
    this.stopSynthMusic();
    if (!this.musicAudio) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0.25;
      audio.setAttribute('playsinline', '');
      audio.src = this.musicTrackUrl;
      audio.addEventListener('playing', () => {
        this.pendingMusicResume = false;
      });
      audio.addEventListener('timeupdate', () => {
        if (!audio.paused && Number.isFinite(audio.currentTime) && audio.currentTime > 0) {
          this.musicSavedTime = audio.currentTime;
          this.musicSavedTrackUrl = this.musicTrackUrl;
        }
      });
      audio.addEventListener('pause', () => {
        if (
          this.musicEnabled &&
          this.musicTrackUrl &&
          !this.musicTrackUrl.startsWith('synth:') &&
          Number.isFinite(audio.currentTime) &&
          audio.currentTime > 0
        ) {
          this.musicSavedTime = audio.currentTime;
          this.musicSavedTrackUrl = this.musicTrackUrl;
        }
      });
      this.musicAudio = audio;
    } else {
      const resolvedUrl = new URL(this.musicTrackUrl, window.location.href).href;
      if (this.musicAudio.src !== resolvedUrl) {
        this.musicAudio.src = this.musicTrackUrl;
      }
    }

    const audio = this.musicAudio;
    if (audio.paused) {
      const seq = ++this.musicOpSeq;
      this.restoreMusicPosition(audio);
      if (
        audio.readyState < 1 &&
        this.musicSavedTrackUrl === this.musicTrackUrl &&
        this.musicSavedTime > 0
      ) {
        audio.addEventListener('loadedmetadata', () => this.restoreMusicPosition(audio), {
          once: true,
        });
      }
      audio
        .play()
        .then(() => {
          if (
            seq !== this.musicOpSeq ||
            !this.musicEnabled ||
            !this.isAppActive ||
            (typeof document !== 'undefined' && document.hidden)
          ) {
            if (!audio.paused) {
              audio.pause();
            }
            return;
          }
          this.pendingMusicResume = false;
          this.restoreMusicPosition(audio);
        })
        .catch(() => {
          if (seq === this.musicOpSeq) {
            this.pendingMusicResume = true;
          }
        });
    } else {
      this.pendingMusicResume = false;
    }
  }

  private async loadAudioBuffer(url: string, ctx: AudioContext): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(url);
    if (cached) return cached;

    const existingPromise = this.loadingBuffers.get(url);
    if (existingPromise) return existingPromise;

    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arrayBuf) => {
        return new Promise<AudioBuffer>((resolve, reject) => {
          const maybePromise = ctx.decodeAudioData(
            arrayBuf,
            (decoded) => resolve(decoded),
            (err) => reject(err)
          );
          if (maybePromise && typeof maybePromise.then === 'function') {
            maybePromise.then(resolve).catch(reject);
          }
        });
      })
      .then((decoded) => {
        this.bufferCache.set(url, decoded);
        this.loadingBuffers.delete(url);
        return decoded;
      })
      .catch(() => {
        this.loadingBuffers.delete(url);
        return null;
      });

    this.loadingBuffers.set(url, promise);
    return promise;
  }

  private playBuffer(ctx: AudioContext, buffer: AudioBuffer, volume: number): void {
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = Math.max(0, Math.min(1, volume));
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore playback error
    }
  }

  public play(soundName: string, volume = 0.5, basePath = '/audio'): void {
    if (!this.sfxEnabled) return;
    if (!this.isAppActive || (typeof document !== 'undefined' && document.hidden)) return;
    const cleanBase = basePath.replace(/\/+$/, '');
    const url = `${cleanBase}/${soundName}.wav`;
    const ctx = this.getAudioContext();

    if (ctx) {
      if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
        ctx.resume().catch(() => {});
      }
      const cached = this.bufferCache.get(url);
      if (cached) {
        this.playBuffer(ctx, cached, volume);
        return;
      }
      this.loadAudioBuffer(url, ctx).then((decoded) => {
        if (decoded && this.sfxEnabled) {
          this.playBuffer(ctx, decoded, volume);
        }
      });
      return;
    }

    try {
      const audio = new Audio(url);
      audio.volume = volume;
      audio.play().catch(() => {});
    } catch {
      // ignore audio autoplay restrictions
    }
  }

  /**
   * Soft synthesized pop tone for ephemeral board reaction bubbles across all games.
   */
  public playReactionPop(): void {
    if (!this.sfxEnabled) return;
    if (!this.isAppActive || (typeof document !== 'undefined' && document.hidden)) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // ignore
    }
  }

  /**
   * Executes custom Web Audio API synthesis for modular game SFX while respecting
   * platform mute state and mobile Safari audio-session unlock rules.
   */
  public runSynthesized(fn: (ctx: AudioContext) => void): void {
    if (!this.sfxEnabled) return;
    if (!this.isAppActive || (typeof document !== 'undefined' && document.hidden)) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
        ctx.resume().catch(() => {});
      }
      fn(ctx);
    } catch {
      // ignore audio synth error
    }
  }
}

export const soundManager = new SoundService();
