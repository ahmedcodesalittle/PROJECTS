import { ARRIVED } from '@/features/board/arrival';
import { SETTINGS_KEY, dressPage } from '@/features/settings/look';

/**
 * Runs in the document head, before anything is drawn. It dresses the page from the saved settings, so there is
 * never a flash of the wrong theme, and decides whether this visit starts with the loader.
 */
export const BEFORE_FIRST_PAINT = `
(() => {
  let look = {};
  try { look = JSON.parse(localStorage.getItem('${SETTINGS_KEY}') ?? '{}').state ?? {}; } catch {}
  (${dressPage.toString()})(look);
  const page = document.documentElement;
  // The loader hands over to a board, so it may only play where there is sure to be one.
  const atFront = location.pathname === '/';
  try { if (atFront && !sessionStorage.getItem('${ARRIVED}')) page.dataset.scene = 'loading'; } catch {}
  if (!atFront && !/^\\/(play|review)\\//.test(location.pathname)) return;
  const board = document.createElement('link');
  board.rel = 'preload';
  board.as = 'image';
  board.href = '/boards/' + page.dataset.theme + '.webp';
  document.head.append(board);
})()`;
