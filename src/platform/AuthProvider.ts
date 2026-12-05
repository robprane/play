import { AuthProvider, UserProfile } from './types';
import { getOrCreateLocalPeerId } from './SeededRNG';

const STORAGE_NAME_KEY = 'play_oreki_player_name_v1';

/**
 * Default client-side Guest auth provider.
 * Designed behind `AuthProvider` so an `OrekiAuthProvider` (backed by a.oreki.co / n8n)
 * can drop in later without modifying game modules or UI components.
 */
class GuestAuthProvider implements AuthProvider {
  public getProfile(): UserProfile {
    const id = getOrCreateLocalPeerId();
    let displayName = 'Игрок 1';
    try {
      const saved = localStorage.getItem(STORAGE_NAME_KEY);
      if (saved && saved.trim()) {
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

  public updateGuestName(name: string): UserProfile {
    const clean = name.trim() || 'Игрок 1';
    try {
      localStorage.setItem(STORAGE_NAME_KEY, clean);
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
