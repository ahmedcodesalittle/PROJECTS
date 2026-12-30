import { useSyncExternalStore } from 'react';

/**
 * Whose games this browser is showing: an account's, or a guest's when null. Kept apart from the session itself,
 * so that games appear at once, and offline, without waiting for a server.
 */
const KEY = 'sideline:account';

const listeners = new Set<() => void>();

/** Used when storage is blocked. The account then lasts as long as the page. */
let unsaved: string | null = null;

export function currentOwner(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return unsaved;
  }
}

export function setOwner(owner: string | null) {
  if (owner === currentOwner()) return;
  unsaved = owner;
  try {
    if (owner) localStorage.setItem(KEY, owner);
    else localStorage.removeItem(KEY);
  } catch {
    // Already kept above.
  }
  listeners.forEach((tell) => tell());
}

function watch(onChange: () => void) {
  const fromAnotherTab = (event: StorageEvent) => event.key === KEY && onChange();
  listeners.add(onChange);
  window.addEventListener('storage', fromAnotherTab);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', fromAnotherTab);
  };
}

export const useOwner = () => useSyncExternalStore(watch, currentOwner, () => null);
