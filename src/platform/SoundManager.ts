class SoundService {
  private sfxEnabled = (() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem('play_oreki_sfx_v1');
      return saved === 'false' ? false : true;
    } catch {
      return true;
    }
  })();
  private musicEnabled = false;
  private musicTrackUrl: string | null = null;
  private musicAudio: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private bufferCache: Map<string, AudioBuffer> = new Map();
  private loadingBuffers: Map<string, Promise<AudioBuffer | null>> = new Map();
  private unlocked = false;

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
        if (!document.hidden && this.audioCtx && this.audioCtx.state !== 'running') {
          this.audioCtx.resume().catch(() => {});
        }
      });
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
    try {
      const nav = navigator as unknown as { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // ignore on browsers without navigator.audioSession
    }

    const ctx = this.getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted') {
      ctx.resume().catch(() => {});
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

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setSfxEnabled(val: boolean): void {
    this.sfxEnabled = val;
    try {
      window.localStorage.setItem('play_oreki_sfx_v1', String(val));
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

  public setMusicTrack(url: string | null): void {
    const normalized = url || null;
    if (this.musicTrackUrl === normalized) return;
    this.musicTrackUrl = normalized;

    if (!normalized) {
      if (this.musicAudio) {
        this.musicAudio.pause();
      }
      return;
    }

    if (this.musicAudio) {
      this.musicAudio.src = normalized;
      if (this.musicEnabled) {
        this.musicAudio.play().catch(() => {});
      }
    } else if (this.musicEnabled) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0.25;
      audio.setAttribute('playsinline', '');
      audio.src = normalized;
      this.musicAudio = audio;
      this.musicAudio.play().catch(() => {});
    }
  }

  public toggleMusic(): boolean {
    this.unlock();
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      if (!this.musicTrackUrl) {
        return this.musicEnabled;
      }
      if (!this.musicAudio) {
        const audio = new Audio();
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = 0.25;
        audio.setAttribute('playsinline', '');
        audio.src = this.musicTrackUrl;
        this.musicAudio = audio;
      } else if (!this.musicAudio.src || this.musicAudio.src !== new URL(this.musicTrackUrl, window.location.href).href) {
        this.musicAudio.src = this.musicTrackUrl;
      }
      this.musicAudio.play().catch(() => {});
    } else if (this.musicAudio) {
      this.musicAudio.pause();
    }
    return this.musicEnabled;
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
