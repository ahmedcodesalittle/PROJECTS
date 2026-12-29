import type { Metadata } from 'next';
import { BoardSettings } from '@/features/settings/BoardSettings';

export const metadata: Metadata = { title: 'Board and pieces' };

export default function BoardPage() {
  return <BoardSettings />;
}
