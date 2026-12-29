# Chess assets

- `paper/`, `wood/`, `stone/`: 12 pieces each (`{white|black}-{piece}.webp`, 512 x 512, transparent) and `board.webp` (1600 x 1600, 200 px per square, a8 top left).
- `shadows/`: one soft shadow per piece shape, drawn separately so pieces can lift and tip.
- `pieces-svg/`: the six piece shapes as plain vectors, for icons, the loader and extruding into 3D.
- `sounds/`: `{theme}-{move|check|checkmate}.mp3`, plus `win.mp3` and `lose.mp3`, trimmed and levelled.
- `original-split/`: the 12 pieces cut from the supplied image. Reference only. The source is low resolution and its licence is unknown, so do not ship these.

The themed pieces were redrawn from scratch in the same traditional style; they contain no pixels from the supplied image.
