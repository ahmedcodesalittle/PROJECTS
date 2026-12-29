import type { Move } from 'chess.js';
import { useEffect, useRef } from 'react';

/** Laid out like a paper scoresheet on a wide screen, and as one running line on a phone. */
export function MoveList({ moves }: { moves: Move[] }) {
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const element = list.current;
    element?.scrollTo({ top: element.scrollHeight, left: element.scrollWidth });
  }, [moves.length]);

  if (moves.length === 0) {
    return <p className="scoresheet-empty font-story">White to play. The moves will be written here.</p>;
  }

  const pairs = Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => moves.slice(index * 2, index * 2 + 2));
  return (
    <ol ref={list} className="scoresheet" aria-label="Moves played" tabIndex={0}>
      {pairs.map(([white, black], index) => (
        <li key={index}>
          <span className="tabular text-muted">{index + 1}</span>
          <span data-latest={!black && index === pairs.length - 1 ? '' : undefined}>{white.san}</span>
          <span data-latest={black && index === pairs.length - 1 ? '' : undefined}>{black?.san}</span>
        </li>
      ))}
    </ol>
  );
}
