/**
 * Rebirth characters and their completion marks, as achievement ids (save chunk 1: byte i = achievement i).
 * Ids and names from the wiki.gg Achievements table (ids 1–178 are the Rebirth set). Unlock wording is the
 * wiki's current text; a few conditions differed slightly in Rebirth.
 */
export const MARKS = ['Isaac', 'Satan', '???', 'The Lamb', 'Boss Rush', "Mom's Heart (Hard)"] as const;
export type Mark = (typeof MARKS)[number];

export interface Character {
  name: string;
  /** Achievement that unlocks the character; null = available from the start. */
  unlock: { id: number; how: string } | null;
  /** Achievement id + reward name for each mark, in MARKS order. */
  marks: [id: number, reward: string][];
}

export const CHARACTERS: Character[] = [
  { name: 'Isaac', unlock: null,
    marks: [[106, "Isaac's Tears"], [43, "Mom's Knife"], [49, 'The D20'], [149, 'Missing Poster'], [70, "Isaac's Head"], [167, 'Lost Baby']] },
  { name: 'Magdalene', unlock: { id: 1, how: 'Have 7 or more red heart containers at once' },
    marks: [[20, 'A Cross'], [45, 'Guardian Angel'], [50, 'Celtic Cross'], [71, "Maggy's Faith"], [109, "Maggy's Bow"], [168, 'Cute Baby']] },
  { name: 'Cain', unlock: { id: 2, how: 'Hold 55 coins at once' },
    marks: [[21, 'A Bag of Pennies'], [46, 'A Bag of Bombs'], [75, "Cain's Eye"], [51, 'Abel'], [110, "Cain's Other Eye"], [171, 'Glass Baby']] },
  { name: 'Judas', unlock: { id: 3, how: 'Defeat Satan' },
    marks: [[107, 'Guillotine'], [72, "Judas' Tongue"], [77, 'The Left Hand'], [52, 'Curved Horn'], [108, "Judas' Shadow"], [170, 'Shadow Baby']] },
  { name: '???', unlock: { id: 32, how: "Defeat Mom's Heart 10 times" },
    marks: [[29, 'The D6'], [48, 'Forget Me Now'], [113, 'Fate'], [73, "???'s Soul"], [114, "???'s Only Friend"], [174, 'Dead Baby']] },
  { name: 'Eve', unlock: { id: 42, how: "Don't pick up any hearts for 2 floors in a row" },
    marks: [[76, "Eve's Bird Foot"], [44, 'The Razor'], [53, 'Sacrificial Dagger'], [111, 'Black Lipstick'], [112, "Eve's Mascara"], [169, 'Crow Baby']] },
  { name: 'Samson', unlock: { id: 67, how: 'Complete 2 floors in a row without taking damage' },
    marks: [[54, 'Bloody Lust'], [56, 'Blood Rights'], [55, 'Blood Penny'], [74, "Samson's Lock"], [115, "Samson's Chains"], [177, 'Fighting Baby']] },
  { name: 'Azazel', unlock: { id: 79, how: 'Make 3 deals with the Devil in one run' },
    marks: [[126, 'Satanic Bible'], [127, "Daemon's Tail"], [128, 'Abaddon'], [47, 'Demon Baby'], [9, 'The Nail'], [172, 'Wrapped Baby']] },
  { name: 'Lazarus', unlock: { id: 80, how: 'Have 4 or more soul hearts at once' },
    marks: [[116, "Lazarus' Rags"], [117, 'Broken Ankh'], [118, 'Store Credit'], [119, "Pandora's Box"], [105, 'Missing No.'], [173, 'Begotten Baby']] },
  { name: 'Eden', unlock: { id: 81, how: 'Complete Chapter 4 (the Womb)' },
    marks: [[121, 'Blank Card'], [122, 'Book of Secrets'], [123, 'Mysterious Paper'], [124, 'Mystery Sack'], [125, 'Undefined'], [176, 'Glitch Baby']] },
  { name: 'The Lost', unlock: { id: 82, how: 'Die in a Sacrifice Room holding the Missing Poster trinket (after a specific death sequence)' },
    marks: [[129, "Isaac's Heart"], [130, 'The Mind'], [131, 'The Body'], [132, 'The Soul'], [133, 'The D100'], [175, '-0- Baby']] },
];

/** Extra: all hard-mode marks with The Lost. */
export const GODHEAD_ACHIEVEMENT = 156;
