# Sideline

Chess on a wooden board you can almost pick up. In chess, a sideline is a less-played variation, and that is where this app is heading: play a game, find where it turned, then try the move you missed.

![A game in progress](docs/board.png)

## What works today

- Two players on one device, with a board that turns to face whoever is moving
- 5, 10 or 30 minutes each, or no clock
- Drag, tap or keyboard, with moves read out to screen readers
- Every rule: promotion, castling, en passant, stalemate, repetition, fifty moves, dead positions, and draws on time
- Games are saved in the browser and can be picked up later

Bots, game review, more boards, accounts and online play come next.

## Running it

Needs Node 20.9 or later.

```
npm install
npm run dev
```

Then open http://localhost:3000.

| Command | Does |
|---|---|
| `npm test` | Rules, clocks and piece tracking |
| `npm run build` then `npm run test:browser` | Whole games in Chrome |
| `npm run typecheck`, `npm run lint` | Static checks |

## How it is put together

`src/features/game` holds the rules, clocks and results as plain functions. `src/features/board` draws the position and animates it. A saved game is only its moves and clock, so the position is always replayed from the start.

Clocks store the time left and the moment they started, never a countdown. A sleeping tab or a reload therefore cannot give anyone extra time. Closing a two-player game for more than 90 seconds pauses it.

## Credits

Rules by [chess.js](https://github.com/jhlywa/chess.js). Sounds from [Pixabay](https://pixabay.com/sound-effects/). Type is Schibsted Grotesk and Literata. The code is GPL-3.0; the sounds and fonts have their own terms, listed in [THIRD_PARTY.md](THIRD_PARTY.md).
