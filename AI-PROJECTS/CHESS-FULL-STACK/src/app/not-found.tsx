import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-120 flex-col items-start gap-5 px-5 py-13">
      <h1 className="text-title font-bold">There is no page here</h1>
      <p className="text-muted">The address may be mistyped. The board is where you left it.</p>
      <Link href="/" className="button button-filled">
        Back to the board
      </Link>
    </main>
  );
}
