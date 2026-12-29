/** The words for a player, so "You" and "Viktor" both read naturally. */
export type Voice = { subject: string; possessive: string; object: string };

export function voiceOf(name: string): Voice {
  if (name === 'You') return { subject: 'you', possessive: 'your', object: 'you' };
  return { subject: name, possessive: `${name}'s`, object: name };
}

export const sentence = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}.`;

export const times = (count: number) => (count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`);

export function list(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
