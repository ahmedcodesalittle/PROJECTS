import { type Changing, database } from './database';
import { currentOwner } from './owner';

export type Kind = 'game' | 'puzzle';

/** What is known about a saved thing besides the thing itself: whose it is, and how much of it the server has. */
export type Entry = {
  key: string;
  kind: Kind;
  id: string;
  /** Null for a guest's, which stays in this browser. */
  owner: string | null;
  /** The version last seen on the server. 0 if it has never been there. */
  version: number;
  /** Counts changes made here. The server is behind while this differs from `sent`. */
  edits: number;
  sent: number;
};

export const entryKey = (kind: Kind, id: string) => `${kind}:${id}`;

export const isUnsent = ({ edits, sent }: Entry) => edits !== sent;

export const blankEntry = (kind: Kind, id: string, owner: string | null): Entry => ({
  key: entryKey(kind, id),
  kind,
  id,
  owner,
  version: 0,
  edits: 0,
  sent: 0,
});

const listeners = new Set<() => void>();

/** Tells the sync that something worth sending has been saved. */
export function onEdit(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const announceEdit = () => listeners.forEach((tell) => tell());

/** Notes a change in the same transaction that saves it, so the two can never disagree. */
export async function noteEdit(transaction: Changing, kind: Kind, id: string): Promise<void> {
  const ledger = transaction.objectStore('ledger');
  const entry = (await ledger.get(entryKey(kind, id))) ?? blankEntry(kind, id, currentOwner());
  await ledger.put({ ...entry, edits: entry.edits + 1 });
}

/** Tells which saved things belong to whoever is using this browser now. Anything not in the ledger is a guest's. */
export async function ownership(kind: Kind): Promise<(id: string) => boolean> {
  const owner = currentOwner();
  const entries = await (await database()).getAll('ledger');
  const owners = new Map(entries.filter((entry) => entry.kind === kind).map((entry) => [entry.id, entry.owner]));
  return (id) => (owners.get(id) ?? null) === owner;
}
