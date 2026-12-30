'use client';

import type { Color } from 'chess.js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAccount } from '@/features/account/account';
import { BoardView } from '@/features/board/BoardView';
import { useBotOpponent } from '@/features/bots/useBotOpponent';
import { useSettings } from '@/features/settings/settings';
import { readAloud } from '@/lib/readAloud';
import { playSound, unlockSoundOnFirstTouch, useSoundSettings } from '@/lib/sound';
import { Button } from '@/ui/Button';
import { Notice } from '@/ui/Notice';
import { GameControls } from './GameControls';
import { MoveList } from './MoveList';
import { PlayerRow } from './PlayerRow';
import { LOW_TIME, timeLeft } from './clock';
import { throwConfetti } from './confetti';
import { finaleFor } from './finale';
import type { Game, Position } from './game';
import { useGame } from './gameStore';
import { opponent } from './result';
import { markSeen } from './savedGames';
import { sayMove, sayResult } from './wording';

/** Plies before a refused draw can be offered again. */
const DRAW_COOLDOWN = 10;

/** The piece should land before the table turns. */
const TURN_AFTER = 460;

export function GameScreen({ id }: { id: string }) {
  const { game, position, missing } = useGame();
  const arrivals = useAccount((account) => account.arrivals);

  useEffect(() => {
    useGame.getState().open(id);
    return unlockSoundOnFirstTouch();
  }, [id]);

  // Opened by its link on a new device, a game is only here once the account has caught up.
  useEffect(() => {
    if (useGame.getState().missing) useGame.getState().open(id);
  }, [id, arrivals]);

  if (missing) {
    return (
      <Notice title="That game isn't on this device" link={{ href: '/', label: 'Set up a new game' }}>
        Without an account, games are saved in the browser they were played in. It may have been cleared since.
      </Notice>
    );
  }

  return game && position && game.id === id ? <Table key={id} game={game} position={position} /> : <main />;
}

function Table({ game, position }: { game: Game; position: Position }) {
  const router = useRouter();
  const store = useGame.getState();
  const saveFailed = useGame((state) => state.saveFailed);
  const now = useClockTick(game);

  const { answerDrawOffer } = useBotOpponent(game, position);

  const { bot } = game;
  const side = position.chess.turn();
  const player = bot ? opponent(bot.side) : side;
  const [facing, setFacing] = useState<Color>(bot ? player : game.turnBoard && !game.result ? side : 'w');
  const [askedForDraw, setAskedForDraw] = useState<number | null>(null);
  const [kingHasFallen, setKingHasFallen] = useState(false);
  const [alreadyOver] = useState(Boolean(game.result));
  const { name: ownName, favourite } = useSettings();

  const { result, clock, names } = game;
  const showResult = result && (result.ending !== 'checkmate' || kingHasFallen);
  const hurried = clock !== null && Math.min(timeLeft(clock, 'w', now), timeLeft(clock, 'b', now)) < LOW_TIME;
  const lastMove = position.moves.at(-1);

  useEffect(() => {
    // Coming back to a finished game is not a reason to celebrate again.
    if (alreadyOver || !showResult) return;
    const { sound, confetti } = finaleFor({ result, bot });
    const board = document.querySelector('.table-board');
    const hush = sound ? playSound(sound) : null;
    const sweep = confetti && board ? throwConfetti(board) : null;
    return () => {
      hush?.();
      sweep?.();
    };
    // The result is settled by the time this runs, and saving the game must not set it off twice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alreadyOver, Boolean(showResult)]);

  const heard = useRef(position.moves.length);
  useEffect(() => {
    const isNew = position.moves.length > heard.current;
    heard.current = position.moves.length;
    const latest = position.moves.at(-1);
    if (!isNew || !latest || !useSettings.getState().readAloud) return;
    const outcome = result ? ` ${sayResult(result, names).headline}.` : '';
    readAloud(sayMove(latest, { check: position.chess.isCheck(), result }) + outcome);
  }, [position, result, names]);

  useEffect(() => {
    if (!game.turnBoard || result) return;
    const timer = window.setTimeout(() => setFacing(side), TURN_AFTER);
    return () => window.clearTimeout(timer);
  }, [game.turnBoard, result, side]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLInputElement;
      if (event.key.toLowerCase() === 'm' && !typing && !event.ctrlKey && !event.metaKey) {
        useSoundSettings.getState().toggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const row = (color: Color) => (
    <PlayerRow
      side={color}
      name={bot && color === player ? ownName.trim() || names[color] : names[color]}
      bot={bot?.side === color ? bot.id : undefined}
      favourite={bot && color === player ? favourite : undefined}
      pieces={position.pieces}
      taken={position.taken}
      toMove={!result && side === color}
      clock={clock}
      now={now}
    />
  );

  function playAgain() {
    const id = store.begin({
      names: { w: names.b, b: names.w },
      minutes: game.minutes,
      turnBoard: game.turnBoard,
      bot: bot && { ...bot, side: opponent(bot.side) },
    });
    router.push(`/play/${id}`);
  }

  return (
    <main className="table-layout" data-playing="" data-talking={bot ? '' : undefined}>
      <div className="table-far">{row(opponent(facing))}</div>
      {bot && (
        <p className="speech font-story" key={game.said.at(-1)?.text}>
          {game.said.at(-1)?.text}
        </p>
      )}
      <div className="table-board">
        <BoardView
          position={position}
          facing={facing}
          playable={!result && side === player}
          hurried={hurried}
          onTurn={store.move}
          onCheckmateShown={() => setKingHasFallen(true)}
        />
      </div>
      <div className="table-near">{row(facing)}</div>

      <div className="table-moves">
        {showResult && (
          <section className="result" aria-label="Result">
            <h1 className="text-heading font-bold">{sayResult(result, names).headline}</h1>
            <p className="font-story text-story">
              {sayResult(result, names).detail} {countMoves(position.moves.length)}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {position.moves.length > 0 && (
                <Link href={`/review/${game.id}`} className="button button-filled">
                  See where it turned
                </Link>
              )}
              <Button onClick={playAgain}>Play again, swap sides</Button>
              <Link href="/" className="button button-outlined">
                New game
              </Link>
            </div>
          </section>
        )}
        <MoveList moves={position.moves} />
      </div>

      <div className="table-controls">
        <GameControls
          names={names}
          side={player}
          botName={bot ? names[bot.side] : undefined}
          drawOffered={game.drawOffered}
          drawRefused={askedForDraw !== null && position.moves.length - askedForDraw < DRAW_COOLDOWN}
          over={Boolean(result)}
          onFlip={() => setFacing(opponent)}
          onResign={store.resign}
          onOfferToBot={() => {
            setAskedForDraw(position.moves.length);
            answerDrawOffer();
          }}
          onAgreeDraw={store.agreeDraw}
          onDeclineDraw={store.declineDraw}
        />
        {saveFailed && (
          <p role="alert" className="mt-2 text-small">
            This browser won&apos;t let Sideline save. Keep this tab open until you finish the game.
          </p>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {lastMove && sayMove(lastMove, { check: position.chess.isCheck(), result })}
        {result && ` ${sayResult(result, names).headline}. ${sayResult(result, names).detail}`}
      </p>
      {bot && (
        <p className="sr-only" aria-live="polite">
          {game.said.length > 0 && `${names[bot.side]} says: ${game.said.at(-1)?.text}`}
        </p>
      )}
    </main>
  );
}

function countMoves(plies: number): string {
  const moves = Math.ceil(plies / 2);
  return moves === 0 ? '' : `${moves} ${moves === 1 ? 'move' : 'moves'}.`;
}

/** Re-renders ten times a second while a clock runs, and calls time when a flag falls. */
function useClockTick(game: Game): number {
  const [now, setNow] = useState(() => Date.now());
  const running = Boolean(game.clock?.running) && !game.result;

  useEffect(() => {
    if (!running) return;
    let lastMark = 0;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      useGame.getState().checkFlag();
      if (time - lastMark > 2000) {
        lastMark = time;
        markSeen(game.id, time);
      }
    };
    tick();
    const timer = window.setInterval(tick, 100);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [running, game.id]);

  return now;
}
