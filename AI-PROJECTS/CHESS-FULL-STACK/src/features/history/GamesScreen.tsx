'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ImportOffer } from '@/features/account/ImportOffer';
import { useAccount } from '@/features/account/account';
import { Portrait } from '@/features/bots/Portrait';
import { BISCUIT, FULL_ROSTER, ROSTER, STRENGTHS } from '@/features/bots/roster';
import type { BotOpponent, Game } from '@/features/game/game';
import { allGames } from '@/features/game/savedGames';
import { useOwner } from '@/lib/owner';
import { Button } from '@/ui/Button';
import { Choices } from '@/ui/Choices';
import { Notice } from '@/ui/Notice';
import { PieceArt } from '@/ui/PieceArt';
import { type Outcome, opponentOf, outcomeOf, resultLine } from './summary';

const PAGE = 30;

const RESULTS: { label: string; value: Outcome | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Won', value: 'won' },
  { label: 'Lost', value: 'lost' },
  { label: 'Drawn', value: 'drawn' },
];

export function GamesScreen() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [against, setAgainst] = useState('everyone');
  const [outcome, setOutcome] = useState<Outcome | 'all'>('all');
  const [room, setRoom] = useState(PAGE);
  const member = useOwner() !== null;
  const arrivals = useAccount((account) => account.arrivals);

  useEffect(() => {
    allGames().then(setGames, () => setGames([]));
  }, [member, arrivals]);

  if (!games) return <main />;
  if (games.length === 0) {
    return (
      <Notice title="No games yet" link={{ href: '/', label: 'Play the first one' }} aside={<ImportOffer />}>
        {member
          ? 'Every game you play is kept in your account, with its story.'
          : 'Every game you play in this browser is kept here, with its story.'}
      </Notice>
    );
  }

  const matching = games.filter(
    (game) =>
      (against === 'everyone' || (game.bot?.id ?? 'person') === against) &&
      (outcome === 'all' || outcomeOf(game) === outcome),
  );
  const shown = matching.slice(0, room);
  const hidden = matching.length - shown.length;

  return (
    <main className="games">
      <h1 className="text-title font-bold">Games</h1>
      <ImportOffer />
      <div className="games-filters">
        <label className="flex flex-col gap-1">
          <span className="font-medium">Opponent</span>
          <select className="field" value={against} onChange={(event) => setAgainst(event.target.value)}>
            <option value="everyone">Everyone</option>
            {(member ? FULL_ROSTER : ROSTER).map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
            <option value="person">Two players here</option>
          </select>
        </label>
        <Choices legend="Result" options={RESULTS} value={outcome} onChange={setOutcome} />
      </div>

      {shown.length === 0 ? (
        <p className="py-5 text-muted">No games match. Try a different opponent or result.</p>
      ) : (
        <ul className="games-list">
          {shown.map((game) => (
            <li key={game.id}>
              <Row game={game} />
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <Button className="mt-5" onClick={() => setRoom(room + PAGE)}>
          Show {Math.min(hidden, PAGE)} more
        </Button>
      )}
    </main>
  );
}

const strengthOf = ({ id, strength }: BotOpponent) =>
  id === BISCUIT.id ? BISCUIT.tagline : STRENGTHS.find((each) => each.id === strength)?.label;

function Row({ game }: { game: Game }) {
  const { id, bot, moves, startedAt, result } = game;
  const count = Math.ceil(moves.length / 2);
  return (
    <Link href={result ? `/review/${id}` : `/play/${id}`} className="games-row">
      <span className="games-face">
        {bot ? (
          <Portrait bot={bot.id} size={44} />
        ) : (
          <>
            <PieceArt color="w" type="p" size={30} />
            <PieceArt color="b" type="p" size={30} />
          </>
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{opponentOf(game)}</span>
        <span className="block text-small text-muted">
          {bot ? strengthOf(bot) : 'Two players'}
        </span>
      </span>
      <span className="games-result">{resultLine(game)}</span>
      <span className="games-length">
        {count} {count === 1 ? 'move' : 'moves'}
      </span>
      <time className="games-date" dateTime={new Date(startedAt).toISOString()}>
        {new Date(startedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
      </time>
    </Link>
  );
}
