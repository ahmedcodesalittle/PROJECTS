import type { Theme } from '@/features/settings/look';
import type { Manner } from './manner';
import { paper } from './paper';
import { stone } from './stone';
import { wood } from './wood';

export const MANNERS: Record<Theme, Manner> = { wood, paper, stone };
