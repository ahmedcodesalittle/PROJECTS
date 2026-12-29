import type { ReactNode } from 'react';
import { type BotId, botName } from './roster';

/*
 * Six busts carved from the same block: one ink line, wood tones for everything,
 * and a single dyed detail each. Every one stands on a turned base, like a chess piece.
 */
const INK = '#2b1408';
const MAPLE = '#e9c48d';
const OAK = '#c08a4e';
const WALNUT = '#6b3f24';
const EBONY = '#3a2114';
const BONE = '#f5ebda';

function Base({ dye }: { dye: string }) {
  return (
    <>
      <path d="M24 90c0-11 8-18 24-18s24 7 24 18z" fill={dye} />
      <rect x="16" y="87" width="64" height="7" rx="2.5" fill={OAK} />
    </>
  );
}

const FACES: Record<BotId, ReactNode> = {
  viktor: (
    <>
      <Base dye="#a3262a" />
      <path d="M40 62h16v13H40z" fill={OAK} />
      <path d="M29 36c0-14 8-20 19-20s19 6 19 20v12c0 11-8 19-19 19s-19-8-19-19z" fill={MAPLE} />
      <path d="M27 40c-3-18 7-29 24-28 7-5 16-1 18 6 3 7 1 15-1 22-3-6-5-10-10-13-9 3-19 1-25-1-3 4-5 8-6 14z" fill={EBONY} />
      <path d="M33 37l11 4M63 37l-11 4" strokeWidth="3.6" />
      <circle cx="39.5" cy="44.5" r="1.9" fill={INK} stroke="none" />
      <circle cx="56.5" cy="44.5" r="1.9" fill={INK} stroke="none" />
      <path d="M48 44l-2.5 8h5" fill="none" />
      <path d="M48 54c-4-2-9 0-15 5 2-9 8-11 15-8 7-3 13-1 15 8-6-5-11-7-15-5z" fill={EBONY} />
      <path d="M36 74l12 9 12-9 5 5-17 12-17-12z" fill="#c33a3e" />
    </>
  ),
  ines: (
    <>
      <path d="M25 66c-4-30 1-52 23-52s27 22 23 52c-5 4-12 4-16 2H41c-4 2-11 2-16-2z" fill={WALNUT} />
      <Base dye="#1f5b3f" />
      <path d="M38 60h20v16c-6 4-14 4-20 0z" fill="#2c7552" />
      <path d="M31 36h34v13c0 10-7 17-17 17s-17-7-17-17z" fill={MAPLE} />
      <path d="M30 40V28c4-7 32-7 36 0v12z" fill={WALNUT} />
      <path d="M36 45h8M52 45h8" strokeWidth="2.6" />
      <path d="M37.5 45.5a2.6 2.6 0 005 0zM53.5 45.5a2.6 2.6 0 005 0z" fill={INK} />
      <path d="M48 46v6.5h-2.5" fill="none" />
      <path d="M43.5 58h9" fill="none" />
    </>
  ),
  adeyemi: (
    <>
      <Base dye="#4c6a86" />
      <path d="M40 62h16v12l-8 6-8-6z" fill={WALNUT} />
      <path d="M28 40c0-15 8-24 20-24s20 9 20 24c0 5-1 9-2 12H30c-1-3-2-7-2-12z" fill="#8a5632" />
      <path d="M28 44c-4-7-3-14 1-18 1 5 1 9 1 13zM68 44c4-7 3-14-1-18-1 5-1 9-1 13z" fill={BONE} />
      <path d="M29 47c0 14 7 23 19 23s19-9 19-23c-4 5-7 7-11 7-2-3-14-3-16 0-4 0-7-2-11-7z" fill={BONE} />
      <path d="M43 59c3 2.5 7 2.5 10 0" fill="none" />
      <circle cx="39" cy="42" r="6.8" fill="#e7c9a0" />
      <circle cx="57" cy="42" r="6.8" fill="#e7c9a0" />
      <path d="M45.8 41c1.5-1.5 3-1.5 4.4 0" fill="none" />
      <circle cx="39.5" cy="42.5" r="1.9" fill={INK} stroke="none" />
      <circle cx="56.5" cy="42.5" r="1.9" fill={INK} stroke="none" />
      <path d="M35 32c3-2 6-2 8-.5M61 32c-3-2-6-2-8-.5" fill="none" />
      <path d="M48 79l-10-5v11zM48 79l10-5v11z" fill="#d9a441" />
      <circle cx="48" cy="79.5" r="2.8" fill="#d9a441" />
    </>
  ),
  dev: (
    <>
      <Base dye="#d08a2c" />
      <path d="M40 60h16v14c-4 5-12 5-16 0z" fill={OAK} />
      <path d="M29 38h38v10c0 11-8 19-19 19s-19-8-19-19z" fill="#d6a468" />
      <path d="M27 44c-5-11-2-19 5-22-1-5 3-8 8-7 3-5 10-6 14-2 6-3 12 1 12 7 6 3 8 12 3 24-1-6-3-9-5-11-4 2-8 1-11-2-4 4-10 4-14 1-4 3-8 5-12 12z" fill={EBONY} />
      <circle cx="40" cy="46" r="4.6" fill={BONE} />
      <circle cx="57" cy="46" r="4.6" fill={BONE} />
      <circle cx="41.5" cy="46" r="2" fill={INK} stroke="none" />
      <circle cx="58.5" cy="46" r="2" fill={INK} stroke="none" />
      <path d="M35 38c3-2.5 6-2.5 8-1M54 37c3-1.5 6-1.5 8 1" fill="none" />
      <path d="M41 55c4 1.5 10 1.5 15-1-1 6-4 8-7.5 8S42 60 41 55z" fill={BONE} />
      <path d="M31 72c4 12 30 12 34 0" fill="none" strokeWidth="4.5" />
      <rect x="25" y="67" width="10" height="13" rx="4" fill="#4c6a86" />
      <rect x="61" y="67" width="10" height="13" rx="4" fill="#4c6a86" />
    </>
  ),
  marguerite: (
    <>
      <Base dye="#6d4a63" />
      <circle cx="48" cy="15" r="9" fill={BONE} />
      <path d="M28 46c-4-20 6-28 20-28s24 8 20 28c-1 5-3 7-5 8H33c-2-1-4-3-5-8z" fill={BONE} />
      <path d="M40 60h16v14c-4 4-12 4-16 0z" fill={OAK} />
      <path d="M31 42c5-3 9-7 12-13 5 7 13 11 22 12v7c0 11-7 19-17 19s-17-8-17-19z" fill={MAPLE} />
      <path d="M37 46.5c2-2 5-2 7 0M53 46.5c2-2 5-2 7 0" fill="none" strokeWidth="2.6" />
      <path d="M36 41c2-1.5 5-1.5 7-.5M61 41c-2-1.5-5-1.5-7-.5" fill="none" />
      <path d="M48 47l-1.5 6h3" fill="none" />
      <path d="M42 58.5c4 2.5 8 2.5 12-.5" fill="none" />
      <path d="M35 53l3 1M61 53l-3 1" fill="none" strokeWidth="1.5" />
      {[34, 39, 44.5, 51.5, 57, 62].map((x, index) => (
        <circle key={x} cx={x} cy={[73, 76.5, 78.5, 78.5, 76.5, 73][index]} r="2.7" fill={BONE} strokeWidth="1.6" />
      ))}
    </>
  ),
  biscuit: (
    <>
      <path d="M24 90c0-16 8-22 10-34h28c2 12 10 18 10 34z" fill="#8f98a0" />
      <path d="M33 60h30c1 5 3 9 5 13-12 6-28 6-40 0 2-4 4-8 5-13z" fill="#4f8a72" />
      <path d="M29 70c12 6 26 6 38 0l3 6c-14 7-30 7-44 0z" fill="#7a5a86" />
      <rect x="16" y="87" width="64" height="7" rx="2.5" fill={OAK} />
      <path d="M28 41c0-15 8-25 20-25s20 10 20 25-8 23-20 23-20-8-20-23z" fill="#aeb6bc" />
      <circle cx="38" cy="38" r="7.5" fill="#e38b3a" />
      <circle cx="59" cy="38" r="7.5" fill="#e38b3a" />
      <circle cx="36" cy="37" r="3" fill={INK} stroke="none" />
      <circle cx="61.5" cy="39.5" r="3" fill={INK} stroke="none" />
      <path d="M43 47c2-3 9-3 11 0l-5.5 10z" fill={EBONY} />
      <path d="M43 47c1-4 10-4 11 0-3 1.5-8 1.5-11 0z" fill={BONE} />
      <path d="M44 17c1-4 3-6 6-7-1 3 0 5 2 7" fill="#aeb6bc" />
    </>
  ),
};

export function Portrait({ bot, size, named = false }: { bot: BotId; size: number; named?: boolean }) {
  return (
    <svg
      viewBox="0 0 96 96"
      width={size}
      height={size}
      className="portrait"
      stroke={INK}
      strokeWidth="2.2"
      strokeLinejoin="round"
      strokeLinecap="round"
      {...(named ? { role: 'img', 'aria-label': botName(bot) } : { 'aria-hidden': true })}
    >
      {FACES[bot]}
    </svg>
  );
}
