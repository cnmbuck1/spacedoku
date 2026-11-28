// The three Build 01 boards. Original layouts, picked from authoring-tool candidates (tools/generate.spec.ts)
// and checked by hand. Each board stores its color grid (what the player sees) and, separately, the hidden
// creature locations. tests/boards.test.ts proves each board has exactly one solution, that the hidden
// locations are that solution, and that the deducer reaches it without guessing using the board's lesson.
//
// Color letters: R Red, O Orange, Y Yellow, G Green, T Teal, B Blue, V Violet, P Pink, W White.

import { cellAt, parseColorArt } from './rules';

export interface Board {
  id: string;
  number: number;
  name: string;
  /** The clue under the title until the first creature is found. */
  hint: string;
  /** The clue after the first correct reveal. */
  hintAfter: string;
  /** Color region of each cell (visible from the start). */
  colors: number[];
  /** Hidden creature cells (never drawn until revealed). */
  creatures: number[];
  /** Largest set size the intended solve needs (1 = color locks only). */
  maxSet: number;
  /** Whether the intended solve uses the "a creature here would wipe out a color" step. */
  contradiction: boolean;
  /** A written path a player could follow. */
  walkthrough: string[];
}

/** [row, column], 1-based, as a player would say them. */
const at = (list: [number, number][]) => list.map(([r, c]) => cellAt(r - 1, c - 1));

export const BOARDS: Board[] = [
  {
    id: 'first-find',
    number: 1,
    name: 'First Find',
    hint: 'Find the color with only one tile. Double-tap that tile to reveal the alien.',
    hintAfter: 'Now cross out that alien\'s row, column and color. Tap or drag to mark.',
    colors: parseColorArt([
      'YYOOOOORO',
      'TYYYYYOOO',
      'TYGGGGGOB',
      'TGGGWGGOB',
      'TGGWWWGGB',
      'VVGGWBBBB',
      'VVVWWBBPB',
      'VVVVWWPPB',
      'VVWWWWWWW',
    ]),
    creatures: at([[1, 8], [2, 9], [3, 2], [4, 4], [5, 1], [6, 6], [7, 3], [8, 7], [9, 5]]),
    maxSet: 1,
    contradiction: false,
    walkthrough: [
      'Red has just one tile on the whole board (row 1, column 8), so Red\'s creature must be there. Reveal it.',
      'Cross out the rest of row 1 and column 8. Pink loses two of its three tiles to column 8, leaving only row 8, column 7. Reveal it, then cross out row 8 and column 7.',
      'Orange now has one open tile left, row 2, column 9 (column 8 and row 1 took the rest, and column 7 took the rest of row 2\'s Orange). Reveal it and cross out row 2 and column 9.',
      'Yellow\'s last open tile is row 3, column 2. Reveal it and cross out row 3 and column 2.',
      'Every Teal tile is in column 1, so column 1\'s creature is Teal. Cross out the Violet tiles in column 1.',
      'Violet is left with row 7, column 3. Reveal it, cross out row 7 and column 3.',
      'Blue\'s only open tile is row 6, column 6. Reveal it, cross out row 6 and column 6.',
      'Green\'s only open tile is row 4, column 4. Reveal it. That leaves Teal at row 5, column 1 and White at row 9, column 5.',
    ],
  },
  {
    id: 'color-lock',
    number: 2,
    name: 'Color Lock',
    hint: 'No color has a single tile. Find a color that sits inside one row.',
    hintAfter: 'A color inside one row or column claims it. Cross out the rest of that line.',
    colors: parseColorArt([
      'OOYYYGGGP',
      'OOOYYGGPP',
      'OYYYYYGGP',
      'YYYGGGGPP',
      'YYGGTTPPP',
      'GGGTTTPPW',
      'RTTTTPPWW',
      'RTRTTBBBB',
      'RRRRRBVVV',
    ]),
    creatures: at([[1, 2], [2, 8], [3, 3], [4, 4], [5, 5], [6, 9], [7, 1], [8, 6], [9, 7]]),
    maxSet: 1,
    contradiction: false,
    walkthrough: [
      'No color has a single tile, but all three Violet tiles sit in row 9. Row 9 has exactly one creature and Violet needs one, so row 9\'s creature is Violet. Cross out the six non-Violet tiles in row 9, even though you don\'t know which Violet tile it is yet.',
      'That removes Blue\'s tile in row 9, so every Blue tile left is in row 8. Same idea: cross out the rest of row 8.',
      'Red has lost rows 8 and 9, leaving only row 7, column 1. Reveal it, then cross out row 7 and column 1.',
      'White is down to row 6, column 9. Reveal it, then cross out row 6 and column 9.',
      'Teal\'s open tiles are now all in row 5: cross out the other colors in row 5. Pink\'s open tiles are all in column 8: cross out the other colors in column 8.',
      'Violet is down to row 9, column 7, and Blue to row 8, column 6. Reveal them and cross out their columns.',
      'The rest fall in order: Teal at row 5, column 5, Green at row 4, column 4, Pink at row 2, column 8, Orange at row 1, column 2 and Yellow at row 3, column 3. Creatures may sit diagonally next to each other.',
    ],
  },
  {
    id: 'chain',
    number: 3,
    name: 'Chain of Deductions',
    hint: 'Start with a color that fits inside one row, then look for two colors sharing two rows.',
    hintAfter: 'Each cross-out sets up the next.',
    colors: parseColorArt([
      'YYYYRRRRR',
      'YYYOOOGRR',
      'YYYYOOGRR',
      'YOOOOGGRR',
      'YYOBGGGTR',
      'YBBBBBGTT',
      'YBVVVBGPT',
      'BBVVVBGPP',
      'VVVVBBWWW',
    ]),
    creatures: at([[1, 5], [2, 4], [3, 1], [4, 6], [5, 8], [6, 2], [7, 3], [8, 9], [9, 7]]),
    maxSet: 2,
    contradiction: false,
    walkthrough: [
      'White sits entirely in row 9, so row 9\'s creature is White. Cross out the six other tiles in row 9.',
      'Now every open Violet tile and every Pink tile is in rows 7 and 8. Two colors in two rows: those rows\' creatures must be Violet and Pink, so cross out everything else in rows 7 and 8.',
      'Column 1 is now all Yellow, so Yellow\'s creature is in column 1. Cross out every Yellow tile outside column 1.',
      'Teal and Blue are now both squeezed into rows 5 and 6. Cross out every other tile in rows 5 and 6.',
      'Teal and Pink now both fit inside columns 8 and 9. Cross out everything else in columns 8 and 9.',
      'White has one tile left, row 9, column 7. Reveal it and cross out column 7.',
      'Green is down to row 4, column 6. Reveal it, then cross out row 4 and column 6.',
      'Red is down to row 1, column 5. Reveal it, then cross out row 1 and column 5.',
      'Orange is down to row 2, column 4, and that leaves Yellow at row 3, column 1. Reveal both and keep crossing out.',
      'Row 5 has one open tile, row 5, column 8 (Teal). That leaves Pink at row 8, column 9, Violet at row 7, column 3 and Blue at row 6, column 2.',
    ],
  },
];
