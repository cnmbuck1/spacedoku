// The opening pack: hand-reviewed levels that introduce one idea at a time, then grow the board from 6×6 to 9×9.
// Layouts came from the seeded generator (tools/search.ts, seed noted per level) and were checked by hand; the
// three 9×9 boards are the Build 01 boards. tests/boards.test.ts proves for every level: N colors, one connected
// group per color, exactly one solution (the stored aliens), a no-guess path at the stated grade (and not below),
// and that each lesson step points at real cells.
//
// Color letters: R Red, O Orange, Y Yellow, G Green, T Teal, B Blue, V Violet, P Magenta, W White.

import type { Grade } from './catalog';
import { cellAt, parseColorArt } from './rules';

/** What finishes one inline lesson step. Coordinates are [row, column], 1-based. */
export type LessonGoal =
  | { find: [number, number] } // that alien has been revealed
  | { crossOut: [number, number] } // every other crystal in that alien's row, column and color is crossed out or opened
  | { mark: [number, number][] } // all these crystals are crossed out (or opened)
  | { swatch: string } // that color's swatch is selected (color letter)
  | { found: number }; // at least this many aliens found

export interface LessonStep {
  text: string;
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
    goal: 'A color with one crystal gives the first reveal; crossing out its row, column and color shows the next.',
    lesson: [
      { text: 'Red has only one crystal. Double-tap it to reveal its alien.', until: { find: [1, 6] } },
      { text: 'Every row, column and color hides one alien. Tap or drag to cross out the rest of row 1 and column 6.', until: { crossOut: [1, 6] } },
      { text: 'Now White has just one crystal left that isn\'t crossed out. Double-tap it.', until: { find: [2, 2] } },
      { text: 'Cross out row 2, column 2 and the rest of White.', until: { crossOut: [2, 2] } },
      { text: 'Keep going: find a color with one open crystal, reveal it, cross out.' },
    ],
    colors: parseColorArt([
      'PWWWWR',
      'PWGGGG',
      'PPBBGG',
      'PPPBBG',
      'PPYYBB',
      'YYYYYY',
    ]),
    creatures: at(6, [[1, 6], [2, 2], [3, 5], [4, 4], [5, 1], [6, 3]]),
    grade: 1,
    walkthrough: [
      'Red has one crystal, row 1, column 6, so Red\'s alien is there. Reveal it, then cross out the rest of row 1 and column 6.',
      'White\'s crystals in row 1 are now crossed out, leaving only row 2, column 2. Reveal it, then cross out row 2 and column 2.',
      'Green loses row 2 and column 6, leaving row 3, column 5. Reveal it, then cross out row 3 and column 5.',
      'Blue is down to row 4, column 4. Reveal it, then cross out row 4 and column 4.',
      'Magenta is down to row 5, column 1, and that leaves Yellow at row 6, column 3.',
    ],
  },
  {
    id: 'color-corral',
    number: 2,
    name: 'Color Corral',
    n: 6,
    goal: 'Isolate a color group: a color that sits inside one row owns that row\'s alien.',
    lesson: [
      { text: 'No color has a single crystal this time. Tap the Yellow swatch at the top to outline every yellow crystal.', until: { swatch: 'Y' } },
      { text: 'All the yellow crystals sit in row 1, so row 1\'s alien is yellow. Cross out the other crystals in row 1.', until: { mark: [[1, 1], [1, 5], [1, 6]] } },
      { text: 'That leaves Red with one open crystal. Double-tap it.', until: { find: [2, 6] } },
      { text: 'Cross out its row, column and color. Tap a swatch any time to outline that color.', until: { crossOut: [2, 6] } },
      { text: 'Keep going. A color boxed into one row or column claims that line.' },
    ],
    colors: parseColorArt([
      'PYYYRR',
      'PPPPGR',
      'WWBPGG',
      'WWBBBG',
      'WBBWGG',
      'WWWWWG',
    ]),
    creatures: at(6, [[1, 2], [2, 6], [3, 4], [4, 3], [5, 5], [6, 1]]),
    grade: 2,
    walkthrough: [
      'All three Yellow crystals are in row 1. Row 1 has one alien and Yellow needs one, so row 1\'s alien is Yellow. Cross out the other crystals in row 1, without knowing yet which Yellow one it is.',
      'Red is left with row 2, column 6. Reveal it, then cross out row 2 and column 6.',
      'Magenta is down to row 3, column 4. Reveal it, then cross out row 3 and column 4.',
      'Green is down to row 5, column 5. Reveal it, then cross out row 5 and column 5.',
      'Blue is down to row 4, column 3. Reveal it. That leaves Yellow at row 1, column 2 and White at row 6, column 1.',
    ],
  },
  {
    id: 'crossroads',
    number: 3,
    name: 'Crossroads',
    n: 6,
    goal: 'Combine row, column and color deductions on your own.',
    lesson: [
      { text: 'On your own now. A color inside one column claims that column, and a row of one color claims that color.', until: { found: 1 } },
      { text: 'Each cross-out sets up the next. Keep the chain going.' },
    ],
    colors: parseColorArt([
      'YYYYYY',
      'RBBBPY',
      'RGBWPY',
      'RGWWWY',
      'RRWRRY',
      'RRRRRY',
    ]),
    creatures: at(6, [[1, 6], [2, 4], [3, 5], [4, 2], [5, 3], [6, 1]]),
    grade: 2,
    walkthrough: [
      'Both Green crystals are in column 2, so column 2\'s alien is Green: cross out the rest of column 2. Both Magenta crystals are in column 5: cross out the rest of column 5.',
      'Row 1 is all Yellow, so Yellow\'s alien is in row 1. Cross out the Yellow crystals in column 6 below it.',
      'Column 6 now has one open crystal, row 1, column 6. Reveal it and cross out row 1.',
      'Row 6\'s open crystals are all Red, so Red\'s alien is in row 6. Cross out the Red crystals above row 6.',
      'Row 5 has one open crystal left, row 5, column 3 (White). Reveal it, then cross out row 5 and column 3.',
      'Blue is down to row 2, column 4. Reveal it. That leaves Red at row 6, column 1, Magenta at row 3, column 5 and Green at row 4, column 2.',
    ],
  },
  {
    id: 'wider-field',
    number: 4,
    name: 'Wider Field',
    n: 7,
    goal: 'A 7×7 board with the Level 1 idea: Teal joins the palette.',
    lesson: [
      { text: 'A bigger board, and Teal joins in. Start with the color that has only one crystal.', until: { found: 1 } },
      { text: 'Same chain as before, with more room.' },
    ],
    colors: parseColorArt([
      'WWRBBYY',
      'GWWBBBY',
      'GBWBPPY',
      'GBBBPTT',
      'GGPPPPT',
      'PGPTTTT',
      'PPPPPTT',
    ]),
    creatures: at(7, [[1, 3], [2, 2], [3, 7], [4, 4], [5, 1], [6, 6], [7, 5]]),
    grade: 1,
    walkthrough: [
      'Red has one crystal, row 1, column 3. Reveal it, then cross out row 1 and column 3.',
      'White is down to row 2, column 2. Reveal it, then cross out row 2 and column 2.',
      'Yellow is down to row 3, column 7. Reveal it, then cross out row 3 and column 7.',
      'Blue is down to row 4, column 4, then Green to row 5, column 1.',
      'Magenta is down to row 7, column 5, which leaves Teal at row 6, column 6.',
    ],
  },
  {
    id: 'boxed-in',
    number: 5,
    name: 'Boxed In',
    n: 7,
    goal: 'Isolation on a 7×7 board, in both directions: a color inside a row, and a column that is all one color.',
    lesson: [
      { text: 'Look for a color boxed into one row.', until: { found: 1 } },
      { text: 'A column that is all one color works the other way: that color\'s alien is in that column.' },
    ],
    colors: parseColorArt([
      'BBYRTTT',
      'BBYRRRR',
      'BBRRWRR',
      'BBRWWWW',
      'BBBWWWG',
      'BWWWGGG',
      'BBPPGGG',
    ]),
    creatures: at(7, [[1, 5], [2, 3], [3, 6], [4, 1], [5, 7], [6, 2], [7, 4]]),
    grade: 2,
    walkthrough: [
      'All the Teal crystals are in row 1, so row 1\'s alien is Teal. Cross out the rest of row 1.',
      'Yellow is left with row 2, column 3. Reveal it, then cross out row 2 and column 3.',
      'Magenta is left with row 7, column 4. Reveal it, then cross out row 7 and column 4.',
      'Red\'s open crystals are now all in row 3: cross out the rest of row 3.',
      'Column 1 is all Blue, so Blue\'s alien is in column 1. Cross out the Blue crystals outside column 1.',
      'Column 2\'s last open crystal is row 6, column 2 (White). Reveal it. Then Green is at row 5, column 7, Red at row 3, column 6, Teal at row 1, column 5 and Blue at row 4, column 1.',
    ],
  },
  {
    id: 'orange-joins',
    number: 6,
    name: 'Orange Joins',
    n: 8,
    goal: 'An 8×8 board of isolation steps, one after another.',
    lesson: [
      { text: 'Eight colors now: Orange joins in. Two colors here are boxed into one line each.', until: { found: 1 } },
      { text: 'Each find narrows another color into a single row or column.' },
    ],
    colors: parseColorArt([
      'YYYBBRRG',
      'TYYYBBBG',
      'TPPYBGGG',
      'TPPPBWOG',
      'TTPWWWOG',
      'TTPPPWGG',
      'TTPPPWWW',
      'TTTPPPWW',
    ]),
    creatures: at(8, [[1, 6], [2, 2], [3, 5], [4, 7], [5, 4], [6, 8], [7, 3], [8, 1]]),
    grade: 2,
    walkthrough: [
      'Both Red crystals are in row 1: cross out the rest of row 1. Both Orange crystals are in column 7: cross out the rest of column 7.',
      'Red is left with row 1, column 6. Reveal it, then cross out row 1 and column 6.',
      'Green\'s open crystals are now all in column 8: cross out the rest of column 8. White\'s are all in row 5: cross out the rest of row 5.',
      'Orange is down to row 4, column 7. Reveal it. Blue is now inside column 5: cross out the rest of column 5. White is down to row 5, column 4: reveal it.',
      'Yellow is now inside row 2: cross out the rest of row 2. Then Blue is at row 3, column 5, Green at row 6, column 8, Magenta at row 7, column 3, Yellow at row 2, column 2 and Teal at row 8, column 1.',
    ],
  },
  {
    id: 'pair-play',
    number: 7,
    name: 'Pair Play',
    n: 8,
    goal: 'Two colors that share the same two columns use both columns up.',
    lesson: [
      { text: 'Find two colors that fit inside the same two columns. Their two aliens use up both columns.', until: { found: 1 } },
      { text: 'Pairs, single-line colors and last crystals all work together now.' },
    ],
    colors: parseColorArt([
      'OOOOWGGG',
      'OWWWWGBB',
      'OWOWWGYB',
      'OOOWPPYY',
      'OOOWWPPY',
      'OOTRWPPP',
      'TTTRTTTP',
      'TTTTTTTT',
    ]),
    creatures: at(8, [[1, 6], [2, 7], [3, 2], [4, 5], [5, 8], [6, 1], [7, 4], [8, 3]]),
    grade: 3,
    walkthrough: [
      'Both Red crystals are in column 4: cross out the rest of column 4.',
      'Row 8 is all Teal, so Teal\'s alien is in row 8. Cross out the Teal crystals above row 8.',
      'Every Yellow and Blue crystal fits inside columns 7 and 8. Those two aliens use up both columns, so cross out every other crystal in columns 7 and 8.',
      'Row 7\'s last open crystal is row 7, column 4 (Red). Reveal it.',
      'Green\'s open crystals are now all in column 6: cross out the rest of column 6. Magenta is down to row 4, column 5: reveal it.',
      'Row 6\'s open crystals are all Orange: cross out Orange elsewhere. Then Green is at row 1, column 6, Yellow at row 5, column 8, Blue at row 2, column 7, White at row 3, column 2, Orange at row 6, column 1 and Teal at row 8, column 3.',
    ],
  },
  {
    id: 'first-find',
    number: 8,
    name: 'First Find',
    n: 9,
    goal: 'The full 9×9 board, opening on a color with one crystal. Violet joins the palette.',
    lesson: [
      { text: 'Find the color with only one crystal. Double-tap that crystal to reveal the alien.', until: { found: 1 } },
      { text: 'Now cross out that alien\'s row, column and color. Tap or drag to mark.' },
    ],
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
    creatures: at(9, [[1, 8], [2, 9], [3, 2], [4, 4], [5, 1], [6, 6], [7, 3], [8, 7], [9, 5]]),
    grade: 2,
    walkthrough: [
      'Red has just one crystal on the whole board (row 1, column 8), so Red\'s alien must be there. Reveal it.',
      'Cross out the rest of row 1 and column 8. Magenta loses two of its three crystals to column 8, leaving only row 8, column 7. Reveal it, then cross out row 8 and column 7.',
      'Orange now has one open crystal left, row 2, column 9 (column 8 and row 1 took the rest, and column 7 took the rest of row 2\'s Orange). Reveal it and cross out row 2 and column 9.',
      'Yellow\'s last open crystal is row 3, column 2. Reveal it and cross out row 3 and column 2.',
      'Every Teal crystal is in column 1, so column 1\'s alien is Teal. Cross out the Violet crystals in column 1.',
      'Violet is left with row 7, column 3. Reveal it, cross out row 7 and column 3.',
      'Blue\'s only open crystal is row 6, column 6. Reveal it, cross out row 6 and column 6.',
      'Green\'s only open crystal is row 4, column 4. Reveal it. That leaves Teal at row 5, column 1 and White at row 9, column 5.',
    ],
  },
  {
    id: 'color-lock',
    number: 9,
    name: 'Color Lock',
    n: 9,
    goal: 'No free crystal: open by isolating a color inside one row.',
    lesson: [
      { text: 'No color has a single crystal. Find a color that sits inside one row.', until: { found: 1 } },
      { text: 'A color inside one row or column claims it. Cross out the rest of that line.' },
    ],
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
    creatures: at(9, [[1, 2], [2, 8], [3, 3], [4, 4], [5, 5], [6, 9], [7, 1], [8, 6], [9, 7]]),
    grade: 2,
    walkthrough: [
      'No color has a single crystal, but all three Violet crystals sit in row 9. Row 9 has exactly one alien and Violet needs one, so row 9\'s alien is Violet. Cross out the six non-Violet crystals in row 9, even though you don\'t know which Violet crystal it is yet.',
      'That removes Blue\'s crystal in row 9, so every Blue crystal left is in row 8. Same idea: cross out the rest of row 8.',
      'Red has lost rows 8 and 9, leaving only row 7, column 1. Reveal it, then cross out row 7 and column 1.',
      'White is down to row 6, column 9. Reveal it, then cross out row 6 and column 9.',
      'Teal\'s open crystals are now all in row 5: cross out the other colors in row 5. Magenta\'s open crystals are all in column 8: cross out the other colors in column 8.',
      'Violet is down to row 9, column 7, and Blue to row 8, column 6. Reveal them and cross out their columns.',
      'The rest fall in order: Teal at row 5, column 5, Green at row 4, column 4, Magenta at row 2, column 8, Orange at row 1, column 2 and Yellow at row 3, column 3. Creatures may sit diagonally next to each other.',
    ],
  },
  {
    id: 'chain',
    number: 10,
    name: 'Chain of Deductions',
    n: 9,
    goal: 'A long chain that needs a pair of colors sharing two rows.',
    lesson: [
      { text: 'Start with a color that fits inside one row, then look for two colors sharing two rows.', until: { found: 1 } },
      { text: 'Each cross-out sets up the next.' },
    ],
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
    creatures: at(9, [[1, 5], [2, 4], [3, 1], [4, 6], [5, 8], [6, 2], [7, 3], [8, 9], [9, 7]]),
    grade: 3,
    walkthrough: [
      'White sits entirely in row 9, so row 9\'s alien is White. Cross out the six other crystals in row 9.',
      'Now every open Violet crystal and every Magenta crystal is in rows 7 and 8. Two colors in two rows: those rows\' aliens must be Violet and Magenta, so cross out everything else in rows 7 and 8.',
      'Column 1 is now all Yellow, so Yellow\'s alien is in column 1. Cross out every Yellow crystal outside column 1.',
      'Teal and Blue are now both squeezed into rows 5 and 6. Cross out every other crystal in rows 5 and 6.',
      'Teal and Magenta now both fit inside columns 8 and 9. Cross out everything else in columns 8 and 9.',
      'White has one crystal left, row 9, column 7. Reveal it and cross out column 7.',
      'Green is down to row 4, column 6. Reveal it, then cross out row 4 and column 6.',
      'Red is down to row 1, column 5. Reveal it, then cross out row 1 and column 5.',
      'Orange is down to row 2, column 4, and that leaves Yellow at row 3, column 1. Reveal both and keep crossing out.',
      'Row 5 has one open crystal, row 5, column 8 (Teal). That leaves Magenta at row 8, column 9, Violet at row 7, column 3 and Blue at row 6, column 2.',
    ],
  },
];

/** Build 01 name for the level list. */
export const BOARDS = LEVELS;
export type Board = Level;
