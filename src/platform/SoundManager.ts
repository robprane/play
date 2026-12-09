import { PatternPlayer } from './music/PatternPlayer';

const SFX_STORAGE_KEY = 'play_oreki_sfx_v1';
const MUSIC_STORAGE_KEY = 'play_oreki_music_v1';
const PAUSE_UNFOCUSED_STORAGE_KEY = 'play_oreki_pause_unfocused_v1';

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
  private pauseWhenUnfocused = (() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem(PAUSE_UNFOCUSED_STORAGE_KEY);
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  })();
  /** Set when the page is really being hidden/frozen by the browser (pagehide / freeze). */
  private hardSuspended = false;
  private musicTrackUrl: string | null = null;
  private musicAudio: HTMLAudioElement | null = null;
  private audioCurrentUrl: string | null = null;
  private audioSavedTimeByUrl = new Map<string, number>();
  private audioFadeTimer: number | null = null;
  private musicOpSeq = 0;
  private audioCtx: AudioContext | null = null;
  private patternPlayer = new PatternPlayer();
  private synthSavedCycleByPreset = new Map<string, number>();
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
          this.handleAppBackgrounded(false);
        } else {
          this.handleAppForegrounded();
        }
      });
      window.addEventListener('blur', () => this.handleAppBackgrounded(false));
      window.addEventListener('pagehide', () => this.handleAppBackgrounded(true));
      document.addEventListener('freeze', () => this.handleAppBackgrounded(true));
      window.addEventListener('focus', () => this.handleAppForegrounded());
      window.addEventListener('pageshow', () => this.handleAppForegrounded());
    }
  }

  private cancelAudioFade(): void {
    if (this.audioFadeTimer !== null) {
      window.clearInterval(this.audioFadeTimer);
      this.audioFadeTimer = null;
    }
  }

  private fadeAudioElement(
    audio: HTMLAudioElement,
    targetVolume: number,
    durationMs: number,
    onComplete?: () => void
  ): void {
    this.cancelAudioFade();
    const startVol = audio.volume;
    const clampedTarget = Math.max(0, Math.min(1, targetVolume));
    if (durationMs <= 20 || Math.abs(startVol - clampedTarget) < 0.005) {
      audio.volume = clampedTarget;
      onComplete?.();
      return;
    }
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.audioFadeTimer = window.setInterval(() => {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const progress = Math.min(1, (now - startTime) / durationMs);
      audio.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * progress));
      if (progress >= 1) {
        this.cancelAudioFade();
        onComplete?.();
      }
    }, 25);
  }

  private saveCurrentAudioPosition(trackUrl = this.audioCurrentUrl ?? this.musicTrackUrl): void {
    if (
      this.musicAudio &&
      trackUrl &&
      !trackUrl.startsWith('synth:') &&
      Number.isFinite(this.musicAudio.currentTime) &&
      this.musicAudio.currentTime > 0
    ) {
      this.audioSavedTimeByUrl.set(trackUrl, this.musicAudio.currentTime);
    }
  }

  private restoreMusicPosition(audio: HTMLAudioElement, trackUrl = this.musicTrackUrl): void {
    if (!trackUrl) return;
    const savedTime = this.audioSavedTimeByUrl.get(trackUrl) ?? 0;
    if (savedTime <= 0) return;
    const safeTime =
      Number.isFinite(audio.duration) && audio.duration > 0 ? savedTime % audio.duration : savedTime;
    if (Math.abs(audio.currentTime - safeTime) > 0.5) {
      try {
        audio.currentTime = safeTime;
      } catch {
        // ignore seek error before metadata loads
      }
    }
  }

  /**
   * Music may keep playing in the background when the user disabled "pause when unfocused",
   * except when the browser is genuinely suspending the page (pagehide / freeze).
   */
  private canPlayMusicNow(): boolean {
    if (this.hardSuspended) return false;
    if (!this.pauseWhenUnfocused) return true;
    return this.isAppActive && (typeof document === 'undefined' || !document.hidden);
  }

  private handleAppBackgrounded(hard = false): void {
    this.isAppActive = false;
    if (hard) {
      this.hardSuspended = true;
    } else if (!this.pauseWhenUnfocused) {
      // Keep music running while the site is unfocused; SFX stay gated by isAppActive.
      return;
    }
    this.musicOpSeq++;
    this.cancelAudioFade();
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
    this.hardSuspended = false;
    if (this.audioCtx && this.audioCtx.state !== 'running') {
      this.audioCtx
        .resume()
        .then(() => {
          if (this.canPlayMusicNow() && this.musicEnabled) {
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
      this.hardSuspended = false;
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
            if (this.musicEnabled && this.canPlayMusicNow()) {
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

    if (this.musicEnabled && this.canPlayMusicNow()) {
      this.syncMusicPlayback();
    }
  }

  public isPauseWhenUnfocused(): boolean {
    return this.pauseWhenUnfocused;
  }

  public setPauseWhenUnfocused(val: boolean): void {
    this.pauseWhenUnfocused = val;
    try {
      window.localStorage.setItem(PAUSE_UNFOCUSED_STORAGE_KEY, String(val));
    } catch {
      // ignore storage restrictions
    }
  }

  public togglePauseWhenUnfocused(): boolean {
    this.setPauseWhenUnfocused(!this.pauseWhenUnfocused);
    return this.pauseWhenUnfocused;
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
    const prevTrack = this.musicTrackUrl;
    if (prevTrack && !prevTrack.startsWith('synth:')) {
      this.saveCurrentAudioPosition(prevTrack);
    }
    this.musicTrackUrl = normalized;
    this.musicOpSeq++;
    // Gracefully crossfade out outgoing synth pattern while keeping its saved cycle
    this.stopSynthMusic(0.6);
    // Gracefully fade out outgoing URL audio when leaving for another track or menu
    if (this.musicAudio && !this.musicAudio.paused && prevTrack && !prevTrack.startsWith('synth:')) {
      const audio = this.musicAudio;
      this.fadeAudioElement(audio, 0, 480, () => {
        if (this.musicTrackUrl !== prevTrack && !audio.paused) {
          audio.pause();
        }
      });
    }
    this.syncMusicPlayback();
  }

  public toggleMusic(): boolean {
    this.setMusicEnabled(!this.musicEnabled);
    return this.musicEnabled;
  }

  private pauseSynthMusic(): void {
    const active = this.patternPlayer.getActivePreset();
    if (active) {
      this.synthSavedCycleByPreset.set(active, this.patternPlayer.pause());
    }
  }

  private stopSynthMusic(fadeOutSec = 0.28): void {
    const active = this.patternPlayer.getActivePreset();
    if (active) {
      this.synthSavedCycleByPreset.set(active, this.patternPlayer.pause());
    }
    this.patternPlayer.stop(fadeOutSec);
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
            this.canPlayMusicNow() &&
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

    const resumeCycle = this.synthSavedCycleByPreset.get(presetKey) ?? 0;
    this.stopSynthMusic(0.6);
    this.pendingMusicResume = false;
    this.patternPlayer.start(ctx, presetKey, resumeCycle, 0.6);
  }

  private syncMusicPlayback(): void {
    if (!this.musicEnabled || !this.musicTrackUrl) {
      this.musicOpSeq++;
      this.cancelAudioFade();
      this.stopSynthMusic(0.3);
      this.saveCurrentAudioPosition();
      if (this.musicAudio && !this.musicAudio.paused) {
        this.musicAudio.pause();
      }
      this.pendingMusicResume = false;
      return;
    }

    if (!this.canPlayMusicNow()) {
      this.musicOpSeq++;
      this.cancelAudioFade();
      this.pauseSynthMusic();
      this.saveCurrentAudioPosition();
      if (this.musicAudio && !this.musicAudio.paused) {
        this.musicAudio.pause();
      }
      this.pendingMusicResume = true;
      return;
    }

    if (this.musicTrackUrl.startsWith('synth:')) {
      const presetKey = this.musicTrackUrl.slice('synth:'.length);
      this.startSynthMusic(presetKey);
      return;
    }

    // URL-based audio track (fade cleanly and restore saved timestamp)
    this.stopSynthMusic(0.6);
    this.cancelAudioFade();
    const targetUrl = this.musicTrackUrl;
    if (!this.musicAudio) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      audio.setAttribute('playsinline', '');
      audio.src = targetUrl;
      this.audioCurrentUrl = targetUrl;
      audio.addEventListener('playing', () => {
        this.pendingMusicResume = false;
      });
      audio.addEventListener('timeupdate', () => {
        if (
          !audio.paused &&
          this.audioCurrentUrl &&
          this.musicTrackUrl === this.audioCurrentUrl &&
          Number.isFinite(audio.currentTime) &&
          audio.currentTime > 0
        ) {
          this.audioSavedTimeByUrl.set(this.audioCurrentUrl, audio.currentTime);
        }
      });
      audio.addEventListener('pause', () => {
        if (
          this.musicEnabled &&
          this.audioCurrentUrl &&
          Number.isFinite(audio.currentTime) &&
          audio.currentTime > 0
        ) {
          this.audioSavedTimeByUrl.set(this.audioCurrentUrl, audio.currentTime);
        }
      });
      this.musicAudio = audio;
    } else {
      const resolvedUrl = new URL(targetUrl, window.location.href).href;
      if (this.musicAudio.src !== resolvedUrl) {
        this.saveCurrentAudioPosition(this.audioCurrentUrl);
        this.musicAudio.src = targetUrl;
      }
      this.audioCurrentUrl = targetUrl;
    }

    const audio = this.musicAudio;
    const savedPos = this.audioSavedTimeByUrl.get(targetUrl) ?? 0;
    if (audio.paused) {
      const seq = ++this.musicOpSeq;
      this.restoreMusicPosition(audio, targetUrl);
      if (audio.readyState < 1 && savedPos > 0) {
        audio.addEventListener('loadedmetadata', () => this.restoreMusicPosition(audio, targetUrl), {
          once: true,
        });
      }
      audio.volume = 0.001;
      audio
        .play()
        .then(() => {
          if (
            seq !== this.musicOpSeq ||
            !this.musicEnabled ||
            !this.canPlayMusicNow() ||
            this.musicTrackUrl !== targetUrl
          ) {
            if (!audio.paused) {
              audio.pause();
            }
            return;
          }
          this.pendingMusicResume = false;
          this.restoreMusicPosition(audio, targetUrl);
          this.fadeAudioElement(audio, 0.25, 550);
        })
        .catch(() => {
          if (seq === this.musicOpSeq) {
            this.pendingMusicResume = true;
          }
        });
    } else {
      this.pendingMusicResume = false;
      this.fadeAudioElement(audio, 0.25, 450);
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
