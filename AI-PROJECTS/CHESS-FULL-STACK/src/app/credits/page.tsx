import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Credits' };

const LIBRARIES = ['chess.js', 'idb', 'Next.js', 'React', 'Tailwind CSS', 'Zustand'];

export default function CreditsPage() {
  return (
    <main className="prose">
      <h1 className="text-title font-bold">Credits</h1>
      <p>The boards, pieces and portraits were drawn for Sideline.</p>

      <h2>Sounds</h2>
      <p>
        Edited from recordings on <a href="https://pixabay.com/sound-effects/">Pixabay</a>, used under the{' '}
        <a href="https://pixabay.com/service/license-summary/">Pixabay Content License</a>. Sideline&apos;s own licence does
        not cover them.
      </p>

      <h2>Chess engine</h2>
      <p>
        The characters and the game stories think with{' '}
        <a href="https://github.com/nmrugg/stockfish.js">Stockfish.js</a> by Nathan Rugg and Chess.com, based on Stockfish.
        It is free software under the <a href="/engine/COPYING.txt">GNU General Public License, version 3</a>.
      </p>

      <h2>Type</h2>
      <p>Schibsted Grotesk and Literata, both under the SIL Open Font License.</p>

      <h2>Also built with</h2>
      <p>{LIBRARIES.join(', ')}.</p>

      <h2>Source</h2>
      <p>
        Sideline is free software under the same GNU licence.{' '}
        <a href="https://github.com/ahmedcodesalittle/PROJECTS">Read the code on GitHub</a>.
      </p>
    </main>
  );
}
