import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { type Engine, startEngine } from '@/lib/engine';

/** The same Stockfish the browser uses, run by Node so bots can be tested against the real thing. */
export function nodeEngine(): Engine {
  const stockfish = spawn(process.execPath, ['public/engine/stockfish-19-lite-single.js'], { stdio: ['pipe', 'pipe', 'ignore'] });
  // Closing mid-search is expected in tests, and the engine already reports it.
  stockfish.stdin.on('error', () => {});
  const engine = startEngine({
    send: (line) => stockfish.stdin.write(`${line}\n`),
    listen(onLine, onFailure) {
      createInterface({ input: stockfish.stdout }).on('line', onLine);
      stockfish.on('exit', onFailure);
    },
    close: () => stockfish.kill(),
  });
  return engine;
}
