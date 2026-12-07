const SFX_STORAGE_KEY = 'play_oreki_sfx_v1';
const MUSIC_STORAGE_KEY = 'play_oreki_music_v1';

export const PLATFORM_MENU_MUSIC_URL = 'synth:lobby';

interface SynthBar {
  chord: number[];
  bell: number;
}

const SYNTH_PRESETS: Record<string, { intervalMs: number; noteDuration: number; bars: SynthBar[] }> = {
  // Warm mellow tabletop lounge progression: Cmaj7 -> Am7 -> Fmaj7 -> G6
  lobby: {
    intervalMs: 4200,
    noteDuration: 4.5,
    bars: [
      { chord: [261.63, 329.63, 392.0, 493.88], bell: 659.25 },
      { chord: [220.0, 261.63, 329.63, 392.0], bell: 523.25 },
      { chord: [174.61, 220.0, 261.63, 329.63], bell: 587.33 },
      { chord: [196.0, 246.94, 293.66, 329.63], bell: 783.99 },
    ],
  },
  // Crisp minimalist maritime progression: Dmaj9 -> Bm7 -> Gmaj7 -> Aadd9
  coastal: {
    intervalMs: 3400,
    noteDuration: 3.6,
    bars: [
      { chord: [293.66, 369.99, 440.0, 659.25], bell: 587.33 },
      { chord: [246.94, 293.66, 369.99, 440.0], bell: 659.25 },
      { chord: [196.0, 246.94, 293.66, 369.99], bell: 739.99 },
      { chord: [220.0, 277.18, 329.63, 493.88], bell: 880.0 },
    ],
  },
  // Emerald tabletop salon progression: Em9 -> Cmaj7 -> Am9 -> D9sus4
  emerald: {
    intervalMs: 3800,
    noteDuration: 4.1,
    bars: [
      { chord: [164.81, 246.94, 293.66, 369.99], bell: 587.33 },
      { chord: [196.0, 261.63, 329.63, 493.88], bell: 659.25 },
      { chord: [220.0, 261.63, 329.63, 493.88], bell: 739.99 },
      { chord: [196.0, 293.66, 329.63, 440.0], bell: 659.25 },
    ],
  },
  // Carved-wood warm desert lounge progression: Dm9 -> Bbmaj7 -> Gm9 -> A7sus4
  oasis: {
    intervalMs: 4000,
    noteDuration: 4.3,
    bars: [
      { chord: [146.83, 220.0, 261.63, 329.63], bell: 587.33 },
      { chord: [233.08, 293.66, 349.23, 440.0], bell: 659.25 },
      { chord: [196.0, 233.08, 293.66, 349.23], bell: 523.25 },
      { chord: [220.0, 293.66, 329.63, 392.0], bell: 587.33 },
    ],
  },
  // Crisp indigo polyrhythm progression (Ultimate Tic-Tac-Toe): Fm9 -> DbMaj7 -> Bbm9 -> C7sus4
  indigo: {
    intervalMs: 3600,
    noteDuration: 3.9,
    bars: [
      { chord: [174.61, 261.63, 311.13, 392.0], bell: 698.46 },
      { chord: [138.59, 207.65, 261.63, 329.63], bell: 622.25 },
      { chord: [233.08, 277.18, 349.23, 415.3], bell: 783.99 },
      { chord: [130.81, 196.0, 233.08, 349.23], bell: 659.25 },
    ],
  },
  // Tranquil bamboo zen progression (Gomoku): Amaj9 -> F#m7 -> Dmaj7 -> E6
  zen: {
    intervalMs: 4400,
    noteDuration: 4.7,
    bars: [
      { chord: [220.0, 277.18, 329.63, 493.88], bell: 659.25 },
      { chord: [185.0, 277.18, 329.63, 440.0], bell: 554.37 },
      { chord: [146.83, 220.0, 277.18, 369.99], bell: 739.99 },
      { chord: [164.81, 246.94, 329.63, 415.3], bell: 659.25 },
    ],
  },
  // Shimmering crystalline prism progression (Hex): EbMaj9 -> Cm9 -> AbMaj7 -> Bbadd9
  prism: {
    intervalMs: 3500,
    noteDuration: 3.8,
    bars: [
      { chord: [155.56, 233.08, 293.66, 392.0], bell: 783.99 },
      { chord: [130.81, 196.0, 233.08, 293.66], bell: 622.25 },
      { chord: [207.65, 261.63, 311.13, 392.0], bell: 698.46 },
      { chord: [233.08, 293.66, 349.23, 523.25], bell: 783.99 },
    ],
  },
  // Classic parchment-velvet progression (Nine Men's Morris): Gm9 -> Ebmaj7 -> Cm7 -> D7sus4
  velvet: {
    intervalMs: 4100,
    noteDuration: 4.4,
    bars: [
      { chord: [196.0, 233.08, 293.66, 440.0], bell: 587.33 },
      { chord: [155.56, 233.08, 293.66, 392.0], bell: 622.25 },
      { chord: [130.81, 196.0, 233.08, 311.13], bell: 587.33 },
      { chord: [146.83, 220.0, 261.63, 392.0], bell: 659.25 },
    ],
  },
};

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
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(MUSIC_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  })();
  private musicTrackUrl: string | null = null;
  private musicAudio: HTMLAudioElement | null = null;
  private musicSavedTime = 0;
  private musicSavedTrackUrl: string | null = null;
  private musicOpSeq = 0;
  private audioCtx: AudioContext | null = null;
  private synthTimer: number | null = null;
  private synthMasterGain: GainNode | null = null;
  private synthFilter: BiquadFilterNode | null = null;
  private synthActivePreset: string | null = null;
  private synthLastPreset: string | null = null;
  private synthNextBarCtxTime = 0;
  private synthStep = 0;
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
    this.synthStep = 0;
    this.synthLastPreset = null;
    this.stopSynthMusic();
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
    if (this.synthTimer !== null) {
      window.clearTimeout(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private stopSynthMusic(): void {
    this.pauseSynthMusic();
    const master = this.synthMasterGain;
    this.synthMasterGain = null;
    this.synthFilter = null;
    this.synthActivePreset = null;
    this.synthNextBarCtxTime = 0;
    if (master && this.audioCtx) {
      try {
        const now = this.audioCtx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(master.gain.value, now);
        master.gain.linearRampToValueAtTime(0.0001, now + 0.14);
        window.setTimeout(() => {
          try {
            master.disconnect();
          } catch {
            // ignore
          }
        }, 180);
      } catch {
        // ignore
      }
    }
  }

  private scheduleSynthBar(
    ctx: AudioContext,
    target: AudioNode,
    presetKey: string
  ): void {
    const preset = SYNTH_PRESETS[presetKey] ?? SYNTH_PRESETS.lobby;
    const bar = preset.bars[this.synthStep % preset.bars.length];
    this.synthStep += 1;
    this.synthNextBarCtxTime = ctx.currentTime + preset.intervalMs / 1000;

    const now = ctx.currentTime;
    const dur = preset.noteDuration;

    bar.chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const voiceGain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      const peak = idx === 0 ? 0.22 : 0.11;
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(peak, now + 0.65);
      voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(voiceGain);
      voiceGain.connect(target);
      osc.start(now);
      osc.stop(now + dur + 0.08);
    });

    // Gentle high bell chime half-way into the bar
    const bellStart = now + dur * 0.42;
    const bellOsc = ctx.createOscillator();
    const bellGain = ctx.createGain();
    bellOsc.type = 'sine';
    bellOsc.frequency.setValueAtTime(bar.bell, bellStart);
    bellGain.gain.setValueAtTime(0.0001, bellStart);
    bellGain.gain.linearRampToValueAtTime(0.075, bellStart + 0.08);
    bellGain.gain.exponentialRampToValueAtTime(0.0008, bellStart + 1.5);
    bellOsc.connect(bellGain);
    bellGain.connect(target);
    bellOsc.start(bellStart);
    bellOsc.stop(bellStart + 1.6);
  }

  private scheduleNextSynthBar(presetKey: string, delayMs: number): void {
    this.pauseSynthMusic();
    this.synthTimer = window.setTimeout(() => {
      this.synthTimer = null;
      if (
        !this.isAppActive ||
        (typeof document !== 'undefined' && document.hidden) ||
        !this.musicEnabled ||
        this.synthActivePreset !== presetKey ||
        !this.audioCtx ||
        !this.synthFilter
      ) {
        return;
      }
      if (this.audioCtx.state === 'running') {
        this.scheduleSynthBar(this.audioCtx, this.synthFilter, presetKey);
        const preset = SYNTH_PRESETS[presetKey] ?? SYNTH_PRESETS.lobby;
        this.scheduleNextSynthBar(presetKey, preset.intervalMs);
      }
    }, Math.max(0, delayMs));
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

    if (
      this.synthActivePreset === presetKey &&
      this.synthMasterGain &&
      this.synthFilter
    ) {
      this.pendingMusicResume = false;
      if (this.synthTimer === null) {
        const remainingMs = Math.max(0, (this.synthNextBarCtxTime - ctx.currentTime) * 1000);
        this.scheduleNextSynthBar(presetKey, remainingMs);
      }
      return;
    }

    const keepStep = this.synthLastPreset === presetKey;
    const savedStep = this.synthStep;
    this.stopSynthMusic();
    this.pendingMusicResume = false;
    this.synthActivePreset = presetKey;
    this.synthLastPreset = presetKey;
    this.synthStep = keepStep ? savedStep : 0;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1050;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.45);

    filter.connect(master);
    master.connect(ctx.destination);
    this.synthMasterGain = master;
    this.synthFilter = filter;

    const preset = SYNTH_PRESETS[presetKey] ?? SYNTH_PRESETS.lobby;
    this.scheduleSynthBar(ctx, filter, presetKey);
    this.scheduleNextSynthBar(presetKey, preset.intervalMs);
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
