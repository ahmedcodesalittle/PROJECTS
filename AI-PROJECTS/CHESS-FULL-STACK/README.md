# Sideline

Chess on a wood, paper or stone board you can almost pick up. In chess, a sideline is a less-played variation, and that is what this app is for: play a game, find where it turned, then try the move you missed.

![A game in progress](docs/board.png)

![The story of a game, with a what-if branching off it](docs/review.png)

![The same boards in 3D](docs/solid.jpg)

![Wood, paper and stone, each in light and dark](docs/looks.png)

## What works today

- Five characters to play against, each with a style, a weakness and plenty to say
- The story of every finished game: up to three moments that decided it, explained in plain words
- What-ifs: go back to any move and play something else. Each move is described and judged as it is played, and the line can be compared with the real game
- Your own mistakes come back as puzzles after 1, 3, 7 and 21 days
- Wood, paper and stone boards, each in light and dark. Paper pieces fold and tear, stone ones shatter, and each has its own sounds
- A 3D board you can turn and zoom, with the same rules, moves and keyboard control as the flat one
- Settings for your name, board, coordinates, sounds, reduced motion, a high-contrast board, larger moves and moves read aloud
- Two players on one device, with a board that turns to face whoever is moving
- 5, 10 or 30 minutes each, or no clock
- Drag, tap or keyboard, with moves read out to screen readers
- Every rule: promotion, castling, en passant, stalemate, repetition, fifty moves, dead positions, and draws on time
- Games are saved in the browser, listed, and can be picked up later or copied as PGN
- With an account, games, what-ifs and puzzles follow you to every device, and Biscuit will play you

Online play comes next.

## Running it

Needs Node 20.9 or later.

```
npm install
npm run dev
```

Then open http://localhost:3000. Everything but accounts works straight away.

For accounts, make a [Supabase](https://supabase.com) project with Google sign-in turned on, run the files in `supabase/migrations` in its SQL Editor, and copy `.env.example` to `.env.local` with your own keys.

| Command | Does |
|---|---|
| `npm test` | Rules, clocks, reviews, puzzles and 120 full bot games |
| `npm run test:browser` | Whole games and accounts in Chrome, against a stand-in for Supabase |
| `npm run typecheck`, `npm run lint` | Static checks |

## How the bots choose

Every bot asks [Stockfish](https://github.com/nmrugg/stockfish.js) for several good moves, then picks between them like a person would.

1. Moves that give away more than the bot's tolerance are dropped.
2. The rest gain or lose points for taste. Viktor likes checks and sacrifices, Ines likes trades, Marguerite likes closed positions.
3. A little randomness, seeded per game, settles it.

The weaknesses change the tolerance. Dev's grows as his clock runs down. Professor Adeyemi plays from a book of 23 openings and wobbles when it runs out. Strength sets how far the engine looks, how much it may give away and how much taste counts.

Searches are limited by positions rather than seconds, so a slow phone gets the same opponent as a fast laptop. The engine runs in a worker and is only downloaded when a bot game starts.

## How it explains a game

The engine reads every position, and each score becomes a chance of winning. A move that costs 10 points or more is a turning point, and the three costliest are kept.

Each explanation has to be proved on the board before it is used: a piece really is undefended, a fork really hits two things, a mate really is mate. If nothing can be proved, the story only says which move was better. Every reason has one test position that must trigger it and a near twin that must not.

## How it is put together

`src/features/game` holds the rules, clocks and results as plain functions. `src/features/board` draws the position and animates it. A saved game is only its moves and clock, so the position is always replayed from the start.

A look is a pair of attributes on the page, theme and mode. The colours live in `src/app/themes.css`, and how each material moves, breaks and falls at checkmate is in `src/features/board/manners`. The choice is applied before the first paint, so the page never flashes the wrong one.

## How the 3D board works

Nothing is modelled by hand or downloaded as a model. Pawns, bishops, rooks, queens and kings are profiles turned on a lathe, with battlements, crown points and crosses added. The knight's outline is filled with small triangles and inflated, so it looks carved. Paper pieces are the drawn ones, cut out of thick card. When stone breaks, the piece's own triangles are sorted into shards.

It uses React Three Fiber and is only fetched when somebody asks for it. It opens looking straight down, lined up with the flat board, then leans back. Frames are drawn only while something moves. If they stay under 30 a second, it first lowers the sharpness, then returns to the flat board and says why. Both boards share one hook for choosing moves, in `src/features/board/useMoveChoice.ts`.

## How accounts work

The browser's own database always comes first, so the game never waits for a server and carries on without one. Beside every game it notes whose it is and whether the server has the latest. Every save names the version it was based on. If another device got there first the save is refused, the two copies are combined, and it is sent again. A game only ever grows, so the copy that went further wins.

Row level security in Postgres keeps people to their own rows. `npm test` runs the real migrations in an in-memory Postgres and tries to break in. The Supabase library is only downloaded by people who sign in.

## Clocks

Clocks store the time left and the moment they started, never a countdown. A sleeping tab or a reload therefore cannot give anyone extra time. Closing a two-player game for more than 90 seconds pauses it.

## Credits

Rules by [chess.js](https://github.com/jhlywa/chess.js). Engine by [Stockfish.js](https://github.com/nmrugg/stockfish.js). Sounds from [Pixabay](https://pixabay.com/sound-effects/). Type is Schibsted Grotesk and Literata. The code is GPL-3.0; the sounds and fonts have their own terms, listed in [THIRD_PARTY.md](THIRD_PARTY.md).
