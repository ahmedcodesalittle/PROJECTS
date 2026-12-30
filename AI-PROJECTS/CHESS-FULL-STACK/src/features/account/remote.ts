import type { SupabaseClient } from '@supabase/supabase-js';
import type { GameRow, PuzzleRow, Remote, Sent } from './sync';

/** Thrown when the project exists but its tables do not, so the message can say what to do about it. */
export class TablesMissing extends Error {}

const NO_SUCH_TABLE = ['42P01', '42883', 'PGRST202', 'PGRST205'];

type Answer<Data> = { data: Data | null; error: { code?: string; message: string } | null };

export function need<Data>({ data, error }: Answer<Data>): Data {
  if (error && NO_SUCH_TABLE.includes(error.code ?? '')) throw new TablesMissing(error.message);
  if (error || data === null) throw new Error(error?.message ?? 'The server sent nothing back');
  return data;
}

export function supabaseRemote(client: SupabaseClient): Remote {
  const since = async <Row>(table: string, columns: string, moment: string, skip: number, most: number) =>
    need(
      await client
        .from(table)
        .select(columns)
        .gte('saved_at', moment)
        .order('saved_at')
        .order('id')
        .range(skip, skip + most - 1),
    ) as Row[];

  return {
    gamesSince: (moment, skip, most) => since<GameRow>('games', 'id,game,branches,version,saved_at', moment, skip, most),
    puzzlesSince: (moment, skip, most) => since<PuzzleRow>('puzzles', 'id,puzzle,version,saved_at', moment, skip, most),
    saveGames: async (items) => need(await client.rpc('save_games', { items })) as Sent[],
    savePuzzles: async (items) => need(await client.rpc('save_puzzles', { items })) as Sent[],
  };
}
