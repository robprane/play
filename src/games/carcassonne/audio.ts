import { soundManager } from '../../platform/SoundManager';

export const CARCASSONNE_ASSET_BASE = '/game-assets/carcassonne';
export const CARCASSONNE_AUDIO_BASE = `${CARCASSONNE_ASSET_BASE}/audio`;
export const CARCASSONNE_MUSIC_URL = `${CARCASSONNE_AUDIO_BASE}/music4_ingame-music1.mp3`;

export function playCarcassonneSound(soundName: string, volume = 0.5): void {
  soundManager.play(soundName, volume, CARCASSONNE_AUDIO_BASE);
}
