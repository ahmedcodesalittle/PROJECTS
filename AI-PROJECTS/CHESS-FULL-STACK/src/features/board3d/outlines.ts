import type { PieceSymbol } from 'chess.js';

/**
 * Half of each turned piece, as an SVG path from the middle of its foot to its tip. Units are hundredths of a
 * square, with up as positive. They follow the drawn pieces, slimmed where a turned piece would crowd its square.
 */
export const PROFILES: Record<Exclude<PieceSymbol, 'n'>, string> = {
  p: `M0 0 L27 0 Q29.5 0 29.5 2.5 L29.5 8 Q29.5 10.5 27 10.5 Q26.5 14 23 15.5 C16.5 19 12.5 27 11 41
      L16.5 42.5 Q19.5 45 16.5 47.5 L9.5 50 A14.5 14.5 0 0 1 0 78`,
  r: `M0 0 L30.5 0 Q33 0 33 2.5 L33 10 Q33 12.5 30.5 12.5 Q30.5 16.5 26.5 18.5 C21.5 23 19.5 34 19 55 L24 58.5 Q27 60 27 63
      L27 77 L26.5 77.5 L19 77.5 L18.5 77 L18.5 70 L0 70`,
  b: `M0 0 L28.5 0 Q31 0 31 2.5 L31 9.5 Q31 12 28.5 12 Q28 16 23.5 18 C15 23 11.5 34 10 55 L17 57 Q20.5 59.5 17 62
      L13 63.2 Q16 65.5 13 67.5 C21.5 74 21 88 4 101 A5.4 5.4 0 0 1 0 110.5`,
  q: `M0 0 L31.5 0 Q34 0 34 2.5 L34 11 Q34 13.5 31.5 13.5 Q31 18 26 20.5 C16.5 26 13 40 11.5 70 L19 72.3 Q22.5 75 19 77.7
      L14 79 Q17.5 81.5 14 84 C15 96 19 104 25.5 112 L25 113.5 L21 113 C14 106 7 105 0 105`,
  k: `M0 0 L32.5 0 Q35 0 35 2.5 L35 12 Q35 14.5 32.5 14.5 Q32 19.5 27 22 C17.5 28 14 43 12.5 76 L20 78.5 Q23.5 81.3 20 84
      L15 85.5 Q18.5 88 15 90.5 C15.5 102 19 110 25 117 L24.5 119 C18 124.5 9 127 0 128`,
};

/** The foot the knight stands on. Its head is carved separately. */
export const KNIGHT_FOOT = 'M0 0 L28.5 0 Q31 0 31 2.5 L31 9.5 Q31 12 28.5 12 Q28 15.5 24 17.5 C17 21.5 9 23.5 0 24';

/** Front views in the 100 by 100 space of the drawn pieces, so their artwork fits these outlines exactly. */
export const OUTLINES: Record<PieceSymbol, string> = {
  p: `<path d="M25 86C25 70 34 62 43 56L57 56C66 62 75 70 75 86Z"/><ellipse cx="50" cy="51" rx="18" ry="10.5"/>
      <circle cx="50" cy="31" r="13"/><rect x="19" y="82" width="62" height="10" rx="3.5"/>`,
  r: `<path d="M34 34L31 74L69 74L66 34Z"/>
      <path d="M24 13L35 13L35 20L44 20L44 13L56 13L56 20L65 20L65 13L76 13L76 30L68 38L32 38L24 30Z"/>
      <rect x="26" y="71" width="48" height="10" rx="3"/><rect x="18" y="80" width="64" height="12" rx="3.5"/>`,
  n: `<path d="M34 86C34 74 47 68 51 55C46 59 41 60 37 62C33 68 28 75 21 74C14 73 11 67 13 61C16 54 22 48 25 38C27 31 30 26 34 22L33 10L42 17L48 9L53 19C72 23 82 44 82 86Z"/>
      <rect x="28" y="82" width="60" height="10" rx="3.5"/>`,
  b: `<path d="M50 77C44 78 43 84 34 84C25 84 20 81 13 85L16 93C26 90 34 94 43 91C47 90 49 88 50 86C51 88 53 90 57 91C66 94 74 90 84 93L87 85C80 81 75 84 66 84C57 84 56 78 50 77Z"/>
      <circle cx="50" cy="14" r="6"/><path d="M50 19C66 30 74 43 66 57C64 61 61 63 58 64L42 64C39 63 36 61 34 57C26 43 34 30 50 19Z"/>
      <rect x="36" y="61.5" width="28" height="8.5" rx="4"/><rect x="32" y="69" width="36" height="9.5" rx="4"/>`,
  q: `<path d="M25 72L14 31L32 53L31 23L43 50L50 20L57 50L69 23L68 53L86 31L75 72Z"/>
      <circle cx="13.5" cy="29" r="5.6"/><circle cx="86.5" cy="29" r="5.6"/><circle cx="31" cy="20" r="5.6"/>
      <circle cx="69" cy="20" r="5.6"/><circle cx="50" cy="16" r="6.2"/>
      <path d="M24 68Q50 62 76 68L74 78Q50 72 26 78Z"/><path d="M25 77Q50 71 75 77L77 88Q50 95 23 88Z"/>`,
  k: `<path d="M46.8 6L53.2 6L53.2 11.600L59 11.600L59 18L53.2 18L53.2 30L46.8 30L46.8 18L41 18L41 11.600L46.8 11.600Z"/>
      <path d="M50 74C49 52 40 36 26 37C11 38 7 53 15 63C20 69 24 71 26 76Z"/><path d="M50 74C51 52 60 36 74 37C89 38 93 53 85 63C80 69 76 71 74 76Z"/>
      <path d="M50 26C61 34 59 46 50 66C41 46 39 34 50 26Z"/>
      <path d="M24 68Q50 62 76 68L74 78Q50 72 26 78Z"/><path d="M25 77Q50 71 75 77L77 88Q50 95 23 88Z"/>`,
};

export const KNIGHT_HEAD =
  'M34 86C34 74 47 68 51 55C46 59 41 60 37 62C33 68 28 75 21 74C14 73 11 67 13 61C16 54 22 48 25 38C27 31 30 26 34 22L33 10L42 17L48 9L53 19C72 23 82 44 82 86Z';
export const KNIGHT_MANE = 'M52 18C73 21 84 44 83 86L73 86C74 54 66 36 47 28Z';
export const KNIGHT_EYE = { x: 33.5, y: 37 };
