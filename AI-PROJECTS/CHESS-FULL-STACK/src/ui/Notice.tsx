import Link from 'next/link';
import type { ReactNode } from 'react';

type NoticeProps = {
  title: string;
  children: ReactNode;
  link: { href: string; label: string };
  /** Anything more than words, which goes between them and the link. */
  aside?: ReactNode;
};

/** A page with nothing to show, and the way back to something useful. */
export function Notice({ title, children, link, aside }: NoticeProps) {
  return (
    <main className="mx-auto flex max-w-120 flex-col items-start gap-5 px-5 py-13">
      <h1 className="text-title font-bold">{title}</h1>
      <p className="text-muted">{children}</p>
      {aside}
      <Link href={link.href} className="button button-filled">
        {link.label}
      </Link>
    </main>
  );
}
