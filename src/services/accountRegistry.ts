// Client-side saved-account metadata registry (NEVER stores plaintext passwords).
// Lets users switch accounts cleanly from long-press Profile icon or Settings.

export interface SavedAccountEntry {
  uid: string;
  username: string;
  fullName: string;
  avatar: string;
  email: string;
  provider: 'google' | 'email';
  lastUsedMs: number;
}

const REGISTRY_KEY = 'feed_saved_accounts_v1';
export const SWITCH_EMAIL_KEY = 'feed_switch_email_v1';

export function getSavedAccounts(): SavedAccountEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REGISTRY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as SavedAccountEntry[];
    return Array.isArray(arr) ? arr.sort((a, b) => b.lastUsedMs - a.lastUsedMs) : [];
  } catch {
    return [];
  }
}

export function rememberSavedAccount(entry: Omit<SavedAccountEntry, 'lastUsedMs'>): void {
  if (typeof window === 'undefined' || !entry.uid) return;
  try {
    const current = getSavedAccounts().filter((a) => a.uid !== entry.uid);
    const next: SavedAccountEntry[] = [
      { ...entry, lastUsedMs: Date.now() },
      ...current,
    ].slice(0, 8);
    window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
}

export function removeSavedAccount(uid: string): SavedAccountEntry[] {
  if (typeof window === 'undefined') return [];
  const next = getSavedAccounts().filter((a) => a.uid !== uid);
  try {
    window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function stageSwitchEmail(email: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (email) window.sessionStorage.setItem(SWITCH_EMAIL_KEY, email);
    else window.sessionStorage.removeItem(SWITCH_EMAIL_KEY);
  } catch {
    // ignore
  }
}

export function consumeSwitchEmail(): string {
  if (typeof window === 'undefined') return '';
  try {
    const val = window.sessionStorage.getItem(SWITCH_EMAIL_KEY) || '';
    window.sessionStorage.removeItem(SWITCH_EMAIL_KEY);
    return val;
  } catch {
    return '';
  }
}
