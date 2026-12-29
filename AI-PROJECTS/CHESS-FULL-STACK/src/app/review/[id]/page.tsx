import type { Metadata } from 'next';
import { ReviewScreen } from '@/features/review/ReviewScreen';

export const metadata: Metadata = { title: 'Review' };

type ReviewPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
};

export default async function ReviewPage({ params, searchParams }: ReviewPageProps) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  const startAt = typeof from === 'string' && /^\d+$/.test(from) ? Number(from) : null;
  return <ReviewScreen id={id} startAt={startAt} />;
}
