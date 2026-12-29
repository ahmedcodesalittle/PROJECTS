import { useState } from 'react';
import type { Turn } from '@/features/game/game';
import { Button } from '@/ui/Button';
import { replay } from './reading';
import { moveLabel } from './story';
import { type BranchNode, branchPath, branchRoot, turnsTo } from './tree';

export function defaultName(trunk: Turn[], branches: BranchNode[], root: BranchNode): string {
  const turns = turnsTo(trunk, branches, root.id);
  const san = replay(turns).history().at(-1) ?? '';
  return `What if ${moveLabel(turns.length - 1, san)}`;
}

type BranchPanelProps = {
  trunk: Turn[];
  branches: BranchNode[];
  at: string;
  comparing: boolean;
  onVisit: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onCompare: () => void;
};

/** Every what-if by name. The one being looked at can be compared, renamed or deleted. */
export function BranchPanel({ trunk, branches, at, comparing, onVisit, onRename, onDelete, onCompare }: BranchPanelProps) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const roots = branches.filter((node) => branchRoot(branches, node.id)?.id === node.id);
  const current = branchPath(branches, at).chain.length > 0 ? branchRoot(branches, at)?.id : null;
  if (roots.length === 0) return null;

  return (
    <section>
      <h2 className="mb-1 font-medium">What-ifs</h2>
      <ul className="branches">
        {roots.map((root) => {
          const name = root.name ?? defaultName(trunk, branches, root);
          return (
            <li key={root.id} data-current={root.id === current || undefined}>
              {renaming === root.id ? (
                <form
                  className="flex gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    onRename(root.id, String(new FormData(event.currentTarget).get('name')));
                    setRenaming(null);
                  }}
                >
                  <input name="name" className="field" aria-label="Name" defaultValue={name} maxLength={40} autoFocus />
                  <Button type="submit">Save</Button>
                </form>
              ) : (
                <button className="branch-name" onClick={() => onVisit(root.id)} aria-current={root.id === current || undefined}>
                  {name}
                </button>
              )}
              {root.id === current && renaming !== root.id && (
                <div className="flex flex-wrap gap-1">
                  <Button look="plain" onClick={onCompare} aria-pressed={comparing}>
                    {comparing ? 'Stop comparing' : 'Compare'}
                  </Button>
                  <Button look="plain" onClick={() => setRenaming(root.id)}>
                    Rename
                  </Button>
                  <Button look="plain" onClick={() => onDelete(root.id)}>
                    Delete
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
