import type { Metadata } from 'next';
import { SignInScreen } from '@/features/account/SignInScreen';
import { safePath } from '@/features/account/paths';

export const metadata: Metadata = { title: 'Sign in' };

type SignInPageProps = { searchParams: Promise<{ next?: string | string[]; problem?: string | string[] }> };

const one = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value);

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const { next, problem } = await searchParams;
  return <SignInScreen next={safePath(one(next))} problem={one(problem)} />;
}
