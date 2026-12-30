import { useSyncExternalStore } from 'react';
import { type Mode, type Theme, themeAround } from './look';

function watch(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-mode', 'data-theme'] });
  return () => observer.disconnect();
}

/** Light or dark as the page is drawn right now, with "match my device" already worked out. */
export const usePageMode = (): Mode =>
  useSyncExternalStore(
    watch,
    () => (document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light'),
    () => 'light',
  );

/** The theme the page is wearing right now. Ask this, not the settings, before reading colours from the stylesheet. */
export const usePageTheme = (): Theme =>
  useSyncExternalStore(
    watch,
    () => themeAround(document.documentElement),
    () => 'wood',
  );
