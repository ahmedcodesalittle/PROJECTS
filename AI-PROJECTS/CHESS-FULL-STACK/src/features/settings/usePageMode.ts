import { useSyncExternalStore } from 'react';
import type { Mode } from './look';

function watch(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-mode'] });
  return () => observer.disconnect();
}

/** Light or dark as the page is drawn right now, with "match my device" already worked out. */
export const usePageMode = (): Mode =>
  useSyncExternalStore(
    watch,
    () => (document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light'),
    () => 'light',
  );
