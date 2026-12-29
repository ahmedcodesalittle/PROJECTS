import { Chess } from 'chess.js';
import type { Game } from '@/features/game/game';

/** The game as standard text that any chess program can open. */
export function pgnOf({ names, startedAt, moves, minutes, result }: Game): string {
  const chess = new Chess();
  const day = new Date(startedAt);
  const date = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('.');
  const score = !result ? '*' : result.winner === 'w' ? '1-0' : result.winner === 'b' ? '0-1' : '1/2-1/2';

  const headers = {
    Event: 'Sideline',
    Site: '?',
    Date: date,
    Round: '-',
    White: names.w,
    Black: names.b,
    Result: score,
    ...(minutes && { TimeControl: String(minutes * 60) }),
  };
  Object.entries(headers).forEach(([key, value]) => chess.setHeader(key, value));
  moves.forEach((turn) => chess.move(turn));
  const text = chess.pgn();
  return text.endsWith(score) ? text : `${text} ${score}`;
}
