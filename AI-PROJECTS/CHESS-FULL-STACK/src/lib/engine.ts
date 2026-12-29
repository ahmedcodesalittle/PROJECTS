/** Mate scores sit far above any material score, with quicker mates higher. */
export const MATE = 10_000;

export type Candidate = {
  /** In engine notation, such as e2e4 or e7e8q. */
  move: string;
  /** Centipawns for the side to move. */
  score: number;
  line: string[];
};

export type Search = {
  /** Every move since the start, so the engine can see repetitions. */
  moves: string[];
  candidates: number;
  /** Counted in positions rather than time, so a slow phone gets the same opponent as a fast laptop. */
  nodes: number;
  depth?: number;
  longest: number;
};

/** Whatever carries text to and from Stockfish: a worker in the browser, a process in the tests. */
export type EnginePort = {
  send: (line: string) => void;
  listen: (onLine: (line: string) => void, onFailure: () => void) => void;
  close: () => void;
};

export type Engine = {
  search: (search: Search) => Promise<Candidate[]>;
  close: () => void;
};

const INFO = /^info .*?\bdepth (\d+)\b.*?\bmultipv (\d+) score (cp|mate) (-?\d+)(?! (?:upper|lower)bound)\b.*? pv (.+)$/;

export function readCandidate(line: string): { depth: number; rank: number; candidate: Candidate } | null {
  const found = INFO.exec(line);
  if (!found) return null;
  const [, depth, rank, unit, amount, pv] = found;
  const value = Number(amount);
  const score = unit === 'cp' ? value : value > 0 ? MATE - value : -MATE - value;
  const moves = pv.trim().split(' ');
  return { depth: Number(depth), rank: Number(rank), candidate: { move: moves[0], score, line: moves } };
}

export function startEngine(port: EnginePort): Engine {
  let onLine: (line: string) => void = () => {};
  let onFailure: (reason: Error) => void = () => {};
  let queue: Promise<unknown> = Promise.resolve();
  let failure: Error | null = null;

  port.listen(
    (line) => onLine(line),
    () => {
      failure = new Error('The chess engine stopped');
      onFailure(failure);
    },
  );
  port.send('uci');

  function run({ moves, candidates, nodes, depth, longest }: Search): Promise<Candidate[]> {
    return new Promise((resolve, reject) => {
      if (failure) return reject(failure);
      const byRank = new Map<number, Candidate>();
      const overdue = setTimeout(() => reject(new Error('The chess engine did not answer')), longest + 8000);

      onFailure = (reason) => {
        clearTimeout(overdue);
        reject(reason);
      };
      onLine = (line) => {
        const info = readCandidate(line);
        if (info) byRank.set(info.rank, info.candidate);
        if (!line.startsWith('bestmove')) return;
        clearTimeout(overdue);
        // A search cut short can leave the same move under two ranks, one of them from the depth before.
        const seen = new Set<string>();
        const ranked = [...byRank.entries()].sort(([a], [b]) => a - b).map(([, candidate]) => candidate);
        resolve(ranked.filter(({ move }) => !seen.has(move) && seen.add(move)).sort((a, b) => b.score - a.score));
      };

      port.send(`setoption name MultiPV value ${candidates}`);
      port.send(moves.length ? `position startpos moves ${moves.join(' ')}` : 'position startpos');
      port.send(`go nodes ${nodes} movetime ${longest}${depth ? ` depth ${depth}` : ''}`);
    });
  }

  return {
    search(search) {
      const answer = queue.then(() => run(search));
      queue = answer.catch(() => {});
      return answer;
    },
    close: port.close,
  };
}

export function browserEngine(): Engine {
  const worker = new Worker('/engine/stockfish-19-lite-single.js');
  return startEngine({
    send: (line) => worker.postMessage(line),
    listen(onLine, onFailure) {
      worker.onmessage = (event) => onLine(String(event.data));
      worker.onerror = onFailure;
    },
    close: () => worker.terminate(),
  });
}
