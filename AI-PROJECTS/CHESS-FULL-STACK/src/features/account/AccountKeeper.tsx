'use client';

import { useEffect } from 'react';
import { openAccount, watchAccount } from './account';

/** Picks up the session when the page opens, and keeps games level with the account from then on. */
export function AccountKeeper() {
  useEffect(() => {
    openAccount().catch(() => {});
    return watchAccount();
  }, []);
  return null;
}
