'use client';

import type { Color } from 'chess.js';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BoardView } from '@/features/board/BoardView';
import { ViewSwitch } from '@/features/board/ViewSwitch';
import { type Game, type Turn, positionAfter } from '@/features/game/game';
import { opponent, resultOnBoard } from '@/features/game/result';
import { chancesOf, sayResult } from '@/features/game/wording';
import { unlockSoundOnFirstTouch } from '@/lib/sound';
import { Button } from '@/ui/Button';
import { Choices } from '@/ui/Choices';
import { Notice } from '@/ui/Notice';
import { BackIcon, FirstIcon, ForwardIcon, LastIcon } from '@/ui/icons';
import { BranchPanel, defaultName } from './BranchPanel';
import { BranchTree } from './BranchTree';
import { Compare } from './Compare';
import { MoveNotes } from './MoveNotes';
import { pgnOf } from './pgn';
import { type Reading, winChance } from './reading';
import { type Passage, moveLabel, tellStory } from './story';
import { branchPath, branchRoot, grow, next, plyOnTrunk, previous, prune, rename, trunkId, turnsTo } from './tree';
import { type Replier, useReview } from './useReview';
import { voiceOf } from './voice';

/** Two full moves of run-up before the move in question. */
const RUN_UP = 4;
const REPLAY_PACE = 900;

export function ReviewScreen({ id, startAt }: { id: string; startAt: number | null }) {
  const session = useReview(id);
  const { game, stage } = session;

  useEffect(() => unlockSoundOnFirstTouch(), []);

  if (stage === 'missing') {
    return (
      <Notice title="That game isn't on this device" link={{ href: '/', label: 'Set up a new game' }}>
        Games are saved in the browser they were played in. It may have been cleared since.
      </Notice>
    );
  }
  if (stage === 'unfinished') {
    return (
      <Notice title="This game is still being played" link={{ href: `/play/${id}`, label: 'Back to the game' }}>
        The review opens once it is over, so nobody gets help halfway through.
      </Notice>
    );
  }
  return game ? <Study key={id} game={game} session={session} startAt={startAt} /> : <main />;
}

type StudyProps = { game: Game; session: ReturnType<typeof useReview>; startAt: number | null };

function Study({ game, session, startAt }: StudyProps) {
  const { review, stage, puzzleCount, change, readBranch, replyTo, retry } = session;
  const { branches, branchReadings, readings } = review;
  const { names, bot, moves: trunk } = game;

  const player: Color = bot ? opponent(bot.side) : 'w';
  const [at, setAt] = useState(trunkId(Math.min(startAt ?? trunk.length, trunk.length)));
  const [trying, setTrying] = useState(false);
  const [replier, setReplier] = useState<Replier>(bot ? 'bot' : 'both');
  const [waiting, setWaiting] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [copied, setCopied] = useState(false);
  const replayTimer = useRef(0);
  const visit = useRef(0);

  const turns = useMemo(() => turnsTo(trunk, branches, at), [trunk, branches, at]);
  const position = useMemo(() => positionAfter(turns), [turns]);
  const finished = useMemo(() => positionAfter(trunk), [trunk]);
  const story = useMemo(
    () => (stage === 'ready' ? tellStory(finished.moves, readings, names) : null),
    [stage, finished, readings, names],
  );

  const ply = turns.length;
  const onBranch = plyOnTrunk(at) === null;
  const reading = onBranch ? branchReadings[at] : readings[ply];
  const lastMove = position.moves.at(-1);
  const branchEnd = onBranch ? resultOnBoard(position.chess) : null;

  /** The chances of whoever the page is about: the player, or White when two people played. */
  const chanceFrom = (from: Reading | undefined, plies: number) => {
    if (!from) return null;
    const mover: Color = plies % 2 ? 'b' : 'w';
    return mover === player ? winChance(from.score) : 100 - winChance(from.score);
  };
  const chance = chanceFrom(reading, ply);

  const { from: leftAt, chain } = useMemo(() => branchPath(branches, at), [branches, at]);
  /** Trunk readings come with the story. A what-if can begin before that has got this far, so it may have its own. */
  const readingAfter = (plies: number) =>
    plies > leftAt ? branchReadings[chain[plies - leftAt - 1]?.id] : (readings[plies] ?? branchReadings[trunkId(plies)]);
  const originalMove = trying && !onBranch ? finished.moves[ply] : undefined;

  const path = useMemo(() => {
    return new Set([...Array.from({ length: leftAt + 1 }, (_, step) => trunkId(step)), ...chain.map((node) => node.id)]);
  }, [leftAt, chain]);

  useEffect(() => {
    return () => window.clearTimeout(replayTimer.current);
  }, []);

  useEffect(() => {
    // Every move of the line, in order, in case it was left before the engine had looked at all of them.
    if (chain.length === 0) return;
    if (!readings[leftAt]) readBranch(trunkId(leftAt), turns.slice(0, leftAt));
    chain.forEach((node, index) => readBranch(node.id, turns.slice(0, leftAt + index + 1)));
  }, [chain, leftAt, turns, readings, readBranch]);

  /** Any deliberate step cancels a replay, or a reply that has not arrived yet. */
  function go(id: string | null) {
    window.clearTimeout(replayTimer.current);
    visit.current += 1;
    setWaiting(false);
    if (id) setAt(id);
  }

  const back = () => go(previous(branches, at));
  const forward = () => go(next(trunk, branches, at));

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest('input, [role="grid"], .scoresheet')) return;
      if (event.key === 'ArrowLeft') back();
      else if (event.key === 'ArrowRight') forward();
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function show({ ply: turned }: Passage) {
    bringBoardIntoView();
    setTrying(false);
    setComparing(false);
    go(trunkId(Math.max(0, turned - RUN_UP)));
    const step = (to: number) => {
      replayTimer.current = window.setTimeout(() => {
        setAt(trunkId(to));
        if (to <= turned) step(to + 1);
      }, REPLAY_PACE);
    };
    step(Math.max(0, turned - RUN_UP) + 1);
  }

  function tryFrom(id: string) {
    bringBoardIntoView();
    setComparing(false);
    go(id);
    setTrying(true);
  }

  async function tryMove(turn: Turn) {
    window.clearTimeout(replayTimer.current);
    const mine = grow(trunk, branches, at, turn, crypto.randomUUID().slice(0, 8));
    change({ branches: mine.nodes });
    setAt(mine.id);
    const after = turnsTo(trunk, mine.nodes, mine.id);
    // Asked for before the reply, so the player hears about their own move first.
    if (plyOnTrunk(mine.id) === null) readBranch(mine.id, after);
    if (replier === 'both') return;

    const asked = ++visit.current;
    setWaiting(true);
    const [reply] = await Promise.all([
      replyTo(after, replier).catch(() => null),
      new Promise((resolve) => window.setTimeout(resolve, 500)),
    ]);
    if (asked !== visit.current) return;
    setWaiting(false);
    if (!reply) return;
    const theirs = grow(trunk, mine.nodes, mine.id, reply, crypto.randomUUID().slice(0, 8));
    change({ branches: theirs.nodes });
    setAt(theirs.id);
  }

  function remove(id: string) {
    const { from } = branchPath(branches, id);
    const parent = branches.find((node) => node.id === id)?.parent ?? trunkId(from);
    if (path.has(id)) go(parent);
    setComparing(false);
    change({ branches: prune(branches, id), removed: [...review.removed, id] });
  }

  async function copyPgn() {
    await navigator.clipboard.writeText(pgnOf(game));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  const outcome = game.result && sayResult(game.result, names);
  const root = onBranch ? branchRoot(branches, at) : null;
  const gamePly = Math.min(ply, trunk.length);
  const botName = bot ? names[bot.side] : null;

  const notes = (
    <MoveNotes
      key={onBranch ? 'what-if' : 'game'}
      moves={position.moves}
      since={onBranch ? leftAt : Math.max(0, ply - 1)}
      names={names}
      readingAfter={readingAfter}
      judging={stage !== 'failed'}
    />
  );

  return (
    <main className="table-layout" data-reviewing="">
      <div className="table-board">
        {comparing && root ? (
          <Compare
            facing={player}
            whose={{ color: player, name: names[player] }}
            sides={[
              { title: 'The game', position: positionAfter(trunk.slice(0, gamePly)), chance: chanceFrom(readings[gamePly], gamePly) },
              { title: root.name ?? defaultName(trunk, branches, root), position, chance },
            ]}
          />
        ) : (
          <BoardView
            position={position}
            facing={player}
            playable={trying && !waiting && !position.chess.isGameOver()}
            onTurn={tryMove}
          />
        )}
      </div>

      <div className="table-steps">
        <div className="steps">
          <Button look="plain" aria-label="Start of the game" disabled={at === trunkId(0)} onClick={() => go(trunkId(0))}>
            <FirstIcon />
          </Button>
          <Button look="plain" aria-label="Back one move" disabled={at === trunkId(0)} onClick={back}>
            <BackIcon />
          </Button>
          <p className="steps-label" aria-live="polite">
            {lastMove ? moveLabel(ply - 1, lastMove.san) : 'Start'}
          </p>
          <Button look="plain" aria-label="Forward one move" disabled={!next(trunk, branches, at)} onClick={forward}>
            <ForwardIcon />
          </Button>
          <Button
            look="plain"
            aria-label="End of the game"
            disabled={at === trunkId(trunk.length)}
            onClick={() => go(trunkId(trunk.length))}
          >
            <LastIcon />
          </Button>
          {!comparing && <ViewSwitch />}
          <p className="chances">
            <span>
              {chancesOf(names[player])} {chance === null ? '...' : `${Math.round(chance)}%`}
            </span>
            <span className="chances-bar" aria-hidden="true">
              <span style={{ transform: `scaleX(${(chance ?? 50) / 100})` }} />
            </span>
          </p>
        </div>
        <BranchTree
          length={trunk.length}
          branches={branches}
          at={at}
          path={path}
          turning={story?.passages.map((passage) => passage.ply) ?? []}
          onVisit={go}
        />
      </div>

      <div className="table-side review-side">
        <header>
          <h1 className="text-title font-bold">{outcome?.headline}</h1>
          <p className="text-muted">{outcome?.detail}</p>
        </header>

        {trying ? (
          <section className="trying" aria-label="Trying another move">
            {(branchEnd || waiting || !onBranch) && (
              <p className="font-story text-story">
                {branchEnd
                  ? sayResult(branchEnd, names).detail || 'That line ends here.'
                  : waiting
                    ? `${replier === 'bot' ? botName : 'The engine'} is thinking.`
                    : `${originalMove ? `In the game, ${voiceOf(names[originalMove.color]).subject} played ${originalMove.san} here. ` : ''}Play any move on the board. The real game stays as it was.`}
              </p>
            )}
            {onBranch && notes}
            <Choices
              legend="Who answers"
              options={[
                ...(botName ? [{ label: botName.split(' ')[0], value: 'bot' as const }] : []),
                { label: 'Nobody', value: 'both' as const },
                { label: 'Best move', value: 'engine' as const },
              ]}
              value={replier}
              onChange={setReplier}
            />
            <Button
              onClick={() => {
                setTrying(false);
                go(trunkId(branchPath(branches, at).from));
              }}
            >
              Back to the game
            </Button>
          </section>
        ) : (
          <>
            {notes}
            {!position.chess.isGameOver() && (
              <Button look="filled" onClick={() => tryFrom(at)}>
                Try another move from here
              </Button>
            )}
          </>
        )}

        <BranchPanel
          trunk={trunk}
          branches={branches}
          at={at}
          comparing={comparing}
          onVisit={(id) => {
            bringBoardIntoView();
            go(id);
          }}
          onRename={(id, name) => change({ branches: rename(branches, id, name) })}
          onDelete={remove}
          onCompare={() => {
            bringBoardIntoView();
            setTrying(false);
            setComparing((on) => !on);
          }}
        />

        <section aria-label="Story of the game" className="flex flex-col gap-5">
          {stage === 'reading' && <Progress done={readings.length} total={trunk.length + 1} />}
          {stage === 'failed' && (
            <div className="flex flex-col items-start gap-3">
              <p>The engine that reads your game did not load. You can still step through the moves.</p>
              <Button onClick={retry}>Read it again</Button>
            </div>
          )}
          {story && <p className="font-story text-story italic">{story.opening}</p>}
          {story?.passages.map((passage) => (
            <article key={passage.ply} className="passage" data-shown={at === trunkId(passage.ply + 1) || undefined}>
              <h2 className="font-bold">{passage.heading}</h2>
              <p className="font-story text-story">{passage.text}</p>
              <div className="flex flex-wrap gap-1">
                <Button look="plain" onClick={() => show(passage)}>
                  Watch it
                </Button>
                <Button look="plain" onClick={() => tryFrom(trunkId(passage.ply))}>
                  Try something else
                </Button>
              </div>
            </article>
          ))}
        </section>

        <footer className="review-footer">
          {puzzleCount > 0 && (
            <p>
              {puzzleCount === 1 ? 'One mistake' : `${puzzleCount} mistakes`} saved to{' '}
              <Link href="/puzzles" className="text-link">
                your puzzles
              </Link>
              .
            </p>
          )}
          <Button look="plain" onClick={copyPgn}>
            {copied ? 'Copied' : 'Copy PGN'}
          </Button>
        </footer>
      </div>
    </main>
  );
}

/** On a phone the story sits below the board, so choosing something in it should bring the board back. */
function bringBoardIntoView() {
  document.querySelector('.table-board')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div>
      <p id="reading" className="mb-2">
        Reading the game, move {Math.min(Math.ceil(done / 2), Math.ceil((total - 1) / 2))} of {Math.ceil((total - 1) / 2)}
      </p>
      <div
        className="progress"
        role="progressbar"
        aria-labelledby="reading"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <span style={{ transform: `scaleX(${done / total})` }} />
      </div>
    </div>
  );
}
