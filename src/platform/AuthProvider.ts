import { AuthProvider, UserProfile } from './types';
import { getOrCreateLocalPeerId } from './SeededRNG';

const STORAGE_NAME_KEY = 'play_oreki_player_name_v1';
const STORAGE_CONFIRMED_KEY = 'play_oreki_name_confirmed_v1';

/**
 * Default client-side Guest auth provider.
 * Designed behind `AuthProvider` so an `OrekiAuthProvider` (backed by a.oreki.co / n8n)
 * can drop in later without modifying game modules or UI components.
 */
class GuestAuthProvider implements AuthProvider {
  public getProfile(): UserProfile {
    const id = getOrCreateLocalPeerId();
    let displayName = 'Player';
    try {
      const saved = localStorage.getItem(STORAGE_NAME_KEY);
      if (saved && saved.trim() && saved.trim() !== '\u0418\u0433\u0440\u043e\u043a 1') {
        displayName = saved.trim();
      }
    } catch {
      // ignore
    }
    return {
      id,
      displayName,
      isAuthenticated: false,
      provider: 'guest',
    };
  }

  public hasConfirmedName(): boolean {
    try {
      if (localStorage.getItem(STORAGE_CONFIRMED_KEY) === '1') return true;
      const saved = localStorage.getItem(STORAGE_NAME_KEY);
      return Boolean(saved && saved.trim() && saved.trim() !== '\u0418\u0433\u0440\u043e\u043a 1');
    } catch {
      return false;
    }
  }

  public updateGuestName(name: string): UserProfile {
    const clean = name.trim() || 'Player';
    try {
      localStorage.setItem(STORAGE_NAME_KEY, clean);
      localStorage.setItem(STORAGE_CONFIRMED_KEY, '1');
    } catch {
      // ignore
    }
    return this.getProfile();
  }

  public getAuthHeaders(): Record<string, string> {
    return {};
  }
}

export const authProvider: AuthProvider = new GuestAuthProvider();
