// The opening pack: hand-reviewed levels that introduce one idea at a time, then grow the board from 6×6 to 9×9.
// Layouts came from the seeded generator (tools/search.ts; `seed` regenerates each one) and were checked by hand.
// Rules: one alien per row, column and color, and no two aliens touch, not even diagonally. tests/boards.test.ts proves for every level: N colors, one connected
// group per color, exactly one solution (the stored aliens), a no-guess path at the stated grade (and not below),
// and that each lesson step points at real cells.
//
// Color letters: R Red, O Orange, Y Yellow, G Green, T Teal, B Blue, V Violet, P Magenta, W White.

import type { Grade } from './catalog';
import { cellAt, parseColorArt } from './rules';

/** What finishes one inline lesson step. Coordinates are [row, column], 1-based. */
export type LessonGoal =
  | { find: [number, number] } // that alien has been revealed
  | { crossOut: [number, number] } // every other crystal in that alien's row, column and color, and every crystal touching it, is crossed out or opened
  | { mark: [number, number][] } // all these crystals are crossed out (or opened)
  | { swatch: string } // that color's swatch is selected (color letter)
  | { found: number }; // at least this many aliens found

export interface LessonStep {
  text: string;
  /** Rows or columns (1-based) to light up on the board while this step shows, so the player sees where it applies. */
  highlight?: { rows?: number[]; cols?: number[] };
  /** Omitted on the last step, which stays up until the board is finished. */
  until?: LessonGoal;
}

export interface Level {
  id: string;
  number: number;
  name: string;
  /** Board size N (N×N, N colors). */
  n: number;
  /** The one idea this level teaches or practises. */
  goal: string;
  /** Inline instructions, shown one at a time; each advances when the player does what it asks. */
  lesson: LessonStep[];
  /** Color of each cell (visible from the start). */
  colors: number[];
  /** Hidden alien cells (never drawn until revealed). */
  creatures: number[];
  /** Generator seed for this layout (generate(n, seed)). */
  seed: number;
  /** Lowest grade whose techniques solve it (see catalog.ts GRADES). */
  grade: Grade;
  /** A written no-guess path a player could follow. */
  walkthrough: string[];
}

/** [row, column], 1-based, as a player would say them. */
const at = (n: number, list: [number, number][]) => list.map(([r, c]) => cellAt(r - 1, c - 1, n));

export const LEVELS: Level[] = [
  {
    id: 'first-light',
    number: 1,
    name: 'First Light',
    n: 6,
    seed: 12,
    goal: 'A color with one crystal gives the first reveal. Crossing out its row, column, color and the crystals touching it leaves one crystal for the next color.',
    lesson: [
      { text: 'Red has only one crystal. Double-tap it to reveal its alien.', until: { find: [1, 3] } },
      { text: 'Aliens never share a row, column or color, and never touch. Tap or drag to cross out the rest of row 1, column 3 and the crystals touching the alien.', until: { crossOut: [1, 3] } },
      { text: "Now Green has just one crystal left that isn't crossed out. Double-tap it.", until: { find: [2, 5] } },
      { text: 'Cross out its row, column, the rest of Green and the crystals touching it.', until: { crossOut: [2, 5] } },
      { text: 'Keep going: find a color with one open crystal, reveal it, cross out.' },
    ],
    colors: parseColorArt([
      'WWRGGG',
      'WWWGGB',
      'WPPBBB',
      'PPPYBB',
      'PPYYBB',
      'YYYYYY',
    ]),
    creatures: at(6, [[1, 3], [2, 5], [3, 1], [4, 6], [5, 2], [6, 4]]),
    grade: 1,
    walkthrough: [
      "Red has one crystal, row 1, column 3, so Red's alien is there. Reveal it, then cross out the rest of row 1, column 3 and the three crystals below it that touch it.",
      'Green has lost row 1 and row 2, column 4 (it touches the Red alien), leaving row 2, column 5. Reveal it, then cross out row 2, column 5 and its neighbours.',
      'White is down to row 3, column 1. Reveal it, then cross out row 3, column 1 and its neighbours.',
      'Magenta is down to row 5, column 2. Reveal it and cross out row 5, column 2 and its neighbours.',
      'Blue is down to row 4, column 6, which leaves Yellow at row 6, column 4.',
    ],
  },
  {
    id: 'color-corral',
    number: 2,
    name: 'Color Corral',
    n: 6,
    seed: 281,
    goal: "Isolate a color group: a color that sits inside one column owns that column's alien.",
    lesson: [
      { text: 'No color has a single crystal this time. Tap the Yellow swatch at the top to outline every yellow crystal.', until: { swatch: 'Y' } },
      { text: "All the yellow crystals sit in column 1, so column 1's alien is yellow. Cross out the other crystals in column 1.", until: { mark: [[4, 1], [5, 1], [6, 1]] } },
      { text: 'That leaves Green with one open crystal. Double-tap it.', until: { find: [6, 2] } },
      { text: 'Cross out its row, column, color and neighbours. Tap a swatch any time to outline that color.', until: { crossOut: [6, 2] } },
      { text: 'Keep going. A color boxed into one row or column claims that line.' },
    ],
    colors: parseColorArt([
      'YRRRRR',
      'YRBBWR',
      'YRBWWW',
      'RRBWWW',
      'GBBWPW',
      'GGWWPP',
    ]),
    creatures: at(6, [[1, 4], [2, 1], [3, 6], [4, 3], [5, 5], [6, 2]]),
    grade: 2,
    walkthrough: [
      "All three Yellow crystals are in column 1. Column 1 has one alien and Yellow needs one, so column 1's alien is Yellow. Cross out the other crystals in column 1, without knowing yet which Yellow one it is.",
      'Green is left with row 6, column 2. Reveal it, then cross out row 6, column 2 and its neighbours.',
      'Magenta is down to row 5, column 5. Reveal it and cross out its lines and neighbours.',
      'Row 4 has one open crystal left, row 4, column 3 (Blue). Reveal it. Then White is at row 3, column 6.',
      'Red is down to row 1, column 4, and that leaves Yellow at row 2, column 1.',
    ],
  },
  {
    id: 'crossroads',
    number: 3,
    name: 'Crossroads',
    n: 6,
    seed: 2,
    goal: 'Combine row, column and color deductions, and spot a crystal that touches every open crystal of a line.',
    lesson: [
      { text: 'On your own now. A color inside one column claims that column, and a row of one color claims that color.', until: { found: 1 } },
      { text: "A crystal that touches every open crystal of a row or column can't hold an alien. Keep the chain going." },
    ],
    colors: parseColorArt([
      'BBBBBB',
      'WRGGBB',
      'WRGGBB',
      'WWGPPY',
      'PWPPPY',
      'PPPPPP',
    ]),
    creatures: at(6, [[1, 5], [2, 2], [3, 4], [4, 1], [5, 6], [6, 3]]),
    grade: 2,
    walkthrough: [
      "Red's two crystals are in column 2, Yellow's in column 6 and White's open crystals in column 1, so each claims its column: cross out the other crystals in columns 1, 2 and 6.",
      "Row 1 is all Blue, so Blue's alien is in row 1: cross out Blue below row 1. Row 6 is all Magenta: cross out Magenta above row 6.",
      'Row 5 has one open crystal left, row 5, column 6 (Yellow). Reveal it. Column 5 then has only row 1, column 5 (Blue). Reveal it.',
      "Column 2's open crystals are both Red, in rows 2 and 3; row 2, columns 1 and 3 touch both, so cross them out. Row 2 is left with row 2, column 2. Reveal it.",
      'White is down to row 4, column 1, Green to row 3, column 4, and Magenta to row 6, column 3.',
    ],
  },
  {
    id: 'wider-field',
    number: 4,
    name: 'Wider Field',
    n: 7,
    seed: 678,
    goal: 'A 7×7 board with the Level 1 idea: Teal joins the palette.',
    lesson: [
      { text: 'A bigger board, and Teal joins in. Start with the color that has only one crystal.', until: { found: 1 } },
      { text: 'Same chain as before, with more room. Remember the crystals touching each alien.' },
    ],
    colors: parseColorArt([
      'RWWWGGG',
      'WWPWGGG',
      'TPPPGGB',
      'TTPPPBB',
      'TTYYYYB',
      'TTTYBYB',
      'TYYYBBB',
    ]),
    creatures: at(7, [[1, 1], [2, 4], [3, 6], [4, 3], [5, 5], [6, 2], [7, 7]]),
    grade: 1,
    walkthrough: [
      'Red has one crystal, row 1, column 1. Reveal it, then cross out row 1, column 1 and its neighbours.',
      'White is down to row 2, column 4. Reveal it and cross out its lines and neighbours.',
      'Green is down to row 3, column 6, then Magenta to row 4, column 3.',
      'Teal is down to row 6, column 2, then Yellow to row 5, column 5.',
      'That leaves Blue at row 7, column 7.',
    ],
  },
  {
    id: 'boxed-in',
    number: 5,
    name: 'Boxed In',
    n: 7,
    seed: 7,
    goal: 'Isolation in both directions on a 7×7 board: a color inside a row, and a row that is all one color.',
    lesson: [
      { text: 'Look for colors boxed into one row.', until: { found: 1 } },
      { text: "A row that is all one color works the other way: that color's alien is in that row." },
    ],
    colors: parseColorArt([
      'WWWRTTT',
      'WWRRTYY',
      'WRRRBBB',
      'WRBBBBP',
      'BBBPPPP',
      'BPPPPPP',
      'GGGGPPP',
    ]),
    creatures: at(7, [[1, 5], [2, 7], [3, 4], [4, 1], [5, 3], [6, 6], [7, 2]]),
    grade: 2,
    walkthrough: [
      "Yellow sits in row 2, Green in row 7 and Teal in row 1: each claims its row, so cross out the rest of rows 1, 2 and 7. White's open crystals are then all in column 1: cross out the rest of column 1.",
      'Row 6 is now all Magenta and row 5 all Blue: cross out Magenta outside row 6 and Blue outside row 5.',
      "Row 2's open crystals (Yellow) both touch row 1, columns 6 and 7, so cross those out. Teal is left with row 1, column 5. Reveal it; Yellow is then at row 2, column 7.",
      "Column 6's last open crystal is row 6, column 6 (Magenta). Reveal it. Row 3, column 1 touches all of row 4's open crystals: cross it out.",
      'White is at row 4, column 1, Blue at row 5, column 3, Red at row 3, column 4 and Green at row 7, column 2.',
    ],
  },
  {
    id: 'orange-joins',
    number: 6,
    name: 'Orange Joins',
    n: 8,
    seed: 5,
    goal: 'An 8×8 board of isolation and touching steps, one after another.',
    lesson: [
      { text: 'Eight colors now: Orange joins in. Magenta is boxed into one column.', until: { found: 1 } },
      { text: 'Each find narrows another color into a single row or column.' },
    ],
    colors: parseColorArt([
      'GGGPYYYY',
      'OBGPYYYY',
      'OBBBYYYT',
      'OOBBBRTT',
      'OOOWWRRT',
      'WOOWWWRR',
      'WOOOOWRR',
      'WWWWWWWW',
    ]),
    creatures: at(8, [[1, 1], [2, 4], [3, 6], [4, 3], [5, 8], [6, 2], [7, 7], [8, 5]]),
    grade: 2,
    walkthrough: [
      'Both Magenta crystals are in column 4: cross out the rest of column 4. Row 8 is all White: cross out White above row 8.',
      "Column 4's two open crystals touch row 1, columns 3 and 5, and row 2, column 3: cross those out. Row 2, column 2 touches every open Green crystal: cross it out too.",
      'Green is now inside row 1: cross out the rest of row 1. Magenta is down to row 2, column 4. Reveal it.',
      'Yellow is now inside row 3 and Blue inside row 4: cross out the rest of both rows. Teal is down to row 5, column 8, and Red to row 7, column 7.',
      'Then Yellow at row 3, column 6, Blue at row 4, column 3, Orange at row 6, column 2, Green at row 1, column 1 and White at row 8, column 5.',
    ],
  },
  {
    id: 'pair-play',
    number: 7,
    name: 'Pair Play',
    n: 8,
    seed: 62,
    goal: 'Two colors that fit inside the same two rows use both rows up.',
    lesson: [
      {
        text: 'If two colors can only place aliens in these two rows, cross out all other colors in those rows.',
        highlight: { rows: [4, 5] }, // Orange and Teal both sit only in rows 4 and 5
        until: { found: 1 },
      },
      { text: 'Pairs, single-line colors, touching crystals and last crystals all work together now.' },
    ],
    colors: parseColorArt([
      'GGBBBYYY',
      'GGBWBYYY',
      'GWWWRYYY',
      'GOWWRRTR',
      'GOWWRRTR',
      'GWWWRRRR',
      'GPPWRRRR',
      'GGGGGGGR',
    ]),
    creatures: at(8, [[1, 5], [2, 8], [3, 4], [4, 7], [5, 2], [6, 6], [7, 3], [8, 1]]),
    grade: 3,
    walkthrough: [
      'Both Magenta crystals are in row 7: cross out the rest of row 7. Both Orange crystals are in column 2: cross out the rest of column 2. Magenta is then down to row 7, column 3. Reveal it.',
      "Teal sits in column 7, White's open crystals in column 4 and Blue's in column 5: cross out the rest of those columns. Column 1 is now all Green: cross out Green outside column 1.",
      "Cross out every crystal that touches all of a column's open crystals: row 1, column 6 and row 2, columns 4 and 6 (column 5); rows 4 and 5, column 1 (column 2); rows 4 and 5, columns 6 and 8 (column 7).",
      'Orange and Teal now both fit inside rows 4 and 5. Their two aliens use up both rows, so cross out everything else in rows 4 and 5.',
      'Then White is at row 3, column 4, Blue at row 1, column 5, Yellow at row 2, column 8, Red at row 6, column 6, Green at row 8, column 1, Teal at row 4, column 7 and Orange at row 5, column 2.',
    ],
  },
  {
    id: 'first-find',
    number: 8,
    name: 'First Find',
    n: 9,
    seed: 2,
    goal: 'The full 9×9 board, opening on a color with one crystal. Violet joins the palette.',
    lesson: [
      { text: 'Find the color with only one crystal. Double-tap that crystal to reveal the alien.', until: { found: 1 } },
      { text: "Now cross out that alien's row, column, color and neighbours. Tap or drag to mark." },
    ],
    colors: parseColorArt([
      'BRBBOTTTT',
      'BBBOOVTTT',
      'BBBOVVVTT',
      'BBOOVVTTT',
      'BWWWVVTYT',
      'GGGWGVVYT',
      'GPPWGGVVT',
      'GGGWGGVVT',
      'GGGGGVVVT',
    ]),
    creatures: at(9, [[1, 2], [2, 5], [3, 7], [4, 1], [5, 4], [6, 8], [7, 3], [8, 6], [9, 9]]),
    grade: 2,
    walkthrough: [
      'Red has one crystal, row 1, column 2. Reveal it, then cross out row 1, column 2 and its neighbours.',
      "Magenta's crystal in column 2 is gone, leaving row 7, column 3. Reveal it and cross out its lines and neighbours.",
      'White is down to row 5, column 4, Orange to row 2, column 5 and Yellow to row 6, column 8. Reveal each and cross out.',
      "Blue's open crystals are now all in column 1: cross out the rest of column 1.",
      'Green is down to row 8, column 6, Violet to row 3, column 7, Blue to row 4, column 1 and Teal to row 9, column 9.',
    ],
  },
  {
    id: 'color-lock',
    number: 9,
    name: 'Color Lock',
    n: 9,
    seed: 440,
    goal: 'No free crystal: open by isolating a color inside one column.',
    lesson: [
      { text: 'No color has a single crystal. Find a color that sits inside one column.', until: { found: 1 } },
      { text: 'A color inside one row or column claims it. Cross out the rest of that line.' },
    ],
    colors: parseColorArt([
      'OGVVVVVTT',
      'OGVVWVVTT',
      'OGGWWWVTT',
      'OGWWPPTTY',
      'OGPPPPTPY',
      'BPPYYPPPY',
      'BBYYPPPYY',
      'BRRYYYPYY',
      'RRRRRYYYY',
    ]),
    creatures: at(9, [[1, 7], [2, 5], [3, 3], [4, 8], [5, 1], [6, 6], [7, 2], [8, 9], [9, 4]]),
    grade: 2,
    walkthrough: [
      "All five Orange crystals are in column 1, so column 1's alien is Orange. Cross out the other crystals in column 1.",
      'Blue is left with row 7, column 2. Reveal it and cross out its lines and neighbours.',
      'Green is down to row 3, column 3, White to row 2, column 5 and Red to row 9, column 4.',
      'Violet is down to row 1, column 7, Teal to row 4, column 8 and Orange to row 5, column 1.',
      'That leaves Magenta at row 6, column 6 and Yellow at row 8, column 9.',
    ],
  },
  {
    id: 'chain',
    number: 10,
    name: 'Chain of Deductions',
    n: 9,
    seed: 27,
    goal: 'A long chain that needs pairs of colors sharing two rows or columns.',
    lesson: [
      { text: 'Start with the color that fits inside one column, then look for crystals that touch a whole group.', until: { found: 1 } },
      { text: 'Look for two colors squeezed into the same two rows or columns.' },
    ],
    colors: parseColorArt([
      'RRWVVVVVV',
      'RWWWWVVTY',
      'GGGVVVVTY',
      'PPGGVOVTT',
      'PGGVVOTTT',
      'GGGGOOOTT',
      'GBGGBBOOT',
      'GBBBBOOOT',
      'BBBOOOOOO',
    ]),
    creatures: at(9, [[1, 2], [2, 5], [3, 9], [4, 7], [5, 1], [6, 8], [7, 4], [8, 6], [9, 3]]),
    grade: 3,
    walkthrough: [
      'Both Yellow crystals are in column 9: cross out the rest of column 9.',
      'Cross out the crystals that touch every open crystal of a group: row 2, column 2 (Red), row 1, column 4 (White), rows 2 and 3, column 8 (column 9) and row 5, column 2 (Magenta).',
      'Red and White now fit inside rows 1 and 2: cross out everything else there. Yellow is down to row 3, column 9. Reveal it.',
      'Row 6, column 7 touches every open Teal crystal: cross it out. Violet and Magenta now fit inside rows 4 and 5: cross out the rest of those rows. Teal is down to row 6, column 8. Reveal it.',
      'Row 8, columns 5 and 7 touch all of column 6: cross them out. Red and Magenta fit inside columns 1 and 2: cross out the rest of those columns.',
      'Green is inside row 7 and column 6 is all Orange: cross out accordingly. Then Violet at row 4, column 7, Magenta at row 5, column 1, Red at row 1, column 2, White at row 2, column 5, Green at row 7, column 4, Blue at row 9, column 3 and Orange at row 8, column 6.',
    ],
  },
];

/** Build 01 name for the level list. */
export const BOARDS = LEVELS;
export type Board = Level;
