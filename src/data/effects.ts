import type { Effect } from '../engine/types';

/**
 * Stat effects for Rebirth (v1.05) collectibles, keyed by item id.
 * Source: platinumgod.co.uk snapshot from 2015-12 (pre-Afterbirth numbers) + Rebirth wiki (gamepedia, 2015-16).
 * Items with no stat/health/consumable impact are omitted; they still appear via items.json.
 */
export const ITEM_EFFECTS: Record<number, Effect> = {
  1: { tears: 0.7 }, // The Sad Onion
  2: { tripleDelay: true }, // The Inner Eye
  4: { dmg: 0.5, dmgMult15: true }, // Cricket's Head
  5: { range: 1.5, shotSpeed: 0.6 }, // My Reflection
  6: { tears: 1.5, range: -15.78 }, // Number One
  7: { dmg: 1 }, // Blood of the Martyr (1.5x with Belial handled in stats)
  12: { hp: 1, fullHeal: true, dmg: 0.3, dmgMult15: true, range: 5.25, speed: 0.3 }, // Magic Mushroom
  13: { speed: -0.1 }, // The Virus
  14: { speed: 0.6, range: 5.25 }, // Roid Rage
  15: { hp: 1, fullHeal: true }, // <3
  16: { hp: 2, fullHeal: true }, // Raw Liver
  17: { keys: 99 }, // Skeleton Key
  18: { coins: 99 }, // A Dollar
  19: { bombs: 10 }, // Boom!
  20: { flight: true }, // Transcendence
  22: { hp: 1 }, // Lunch
  23: { hp: 1 }, // Dinner
  24: { hp: 1 }, // Dessert
  25: { hp: 1 }, // Breakfast
  26: { hp: 1 }, // Rotten Meat
  27: { speed: 0.3 }, // Wooden Spoon
  28: { speed: 0.3 }, // The Belt
  29: { range: 5.25 }, // Mom's Underwear
  30: { range: 5.25 }, // Mom's Heels
  31: { range: 5.25 }, // Mom's Lipstick
  32: { tears: 0.7 }, // Wire Coat Hanger
  46: { luck: 1 }, // Lucky Foot
  50: { dmg: 1 }, // Steven
  51: { dmg: 1 }, // Pentagram
  52: { delayPost: (d) => d * 2.5, note: 'Bomb damage = damage × 5 + 30' }, // Dr. Fetus
  69: { note: 'Charge shots: tear delay not modelled' }, // Chocolate Milk
  70: { dmg: 1, speed: 0.4 }, // Growth Hormones
  71: { speed: 0.3, range: -4.25, note: '+1.5 tear height: effective range goes up' }, // Mini Mush
  72: { soul: 6 }, // Rosary
  74: { coins: 25 }, // A Quarter
  75: { heal: 4 }, // PhD (pill conversion handled in run reducer)
  79: { dmg: 1, speed: 0.2, soul: 2 }, // The Mark
  80: { dmg: 0.5, tears: 0.7, soul: 4 }, // The Pact
  81: { note: 'Sets heart containers to 1' }, // Dead Cat (handled in reducer)
  82: { speed: 0.3, flight: true }, // Lord of the Pit
  90: { dmg: 1, tears: 0.2, speed: -0.2 }, // The Small Rock
  92: { hp: 1, soul: 4 }, // Super Bandage
  101: { hp: 1, dmg: 0.3, tears: 0.2, range: 0.25, speed: 0.3 }, // The Halo
  106: { bombs: 5 }, // Mr. Mega
  109: { note: '+0.04 flat damage per coin held' }, // Money = Power (handled in stats)
  110: { range: 0.25 }, // Mom's Contacts
  114: { note: 'Melee damage = damage × 2' }, // Mom's Knife
  118: { delayPost: (d) => d * 3, note: 'Laser hits 13× per charge' }, // Brimstone
  119: { hp: 1, heal: 10, speed: 0.3 }, // Blood Bag
  120: { tears: 1.7, speed: 0.3, dmgPost: (d) => d * 0.9 - 0.4 }, // Odd Mushroom (Thin)
  121: { hp: 1, fill: 0, dmg: 0.3, range: 0.25, speed: -0.1 }, // Odd Mushroom (Thick)
  122: { note: '+1.5 damage, +0.3 speed at ≤ ½ red heart' }, // Whore of Babylon (handled in stats)
  125: { bombs: 5 }, // Bobby-Bomb
  129: { hp: 2, fill: 1, speed: -0.2 }, // Bucket of Lard
  130: { minSpeed: 1.5, flight: true }, // A Pony (while held)
  137: { bombs: 5 }, // Remote Detonator
  138: { hp: 1, dmg: 0.3 }, // Stigmata
  140: { bombs: 5 }, // Bob's Curse
  143: { speed: 0.3, shotSpeed: 0.2 }, // Speed Ball
  149: { flatDmg: 40, delayPost: (d) => d * 2 + 10 }, // Ipecac
  152: { dmgMult: 0.65 }, // Technology 2
  153: { tripleDelay: true }, // Mutant Spider
  154: { note: '+2 damage on left-eye tears only' }, // Chemical Peel
  157: { note: 'Floor-long damage ups on hit: not tracked' }, // Bloody Lust
  159: { flight: true }, // Spirit of the Night
  165: { dmg: 1, shotSpeed: 0.23 }, // Cat-O-Nine-Tails
  168: { note: 'Missile damage = damage × 20' }, // Epic Fetus
  169: { tripleDelay: true, dmgPost: (d) => (d + 4) * 2 }, // Polyphemus
  176: { hp: 1, shotSpeed: 0.16 }, // Stem Cells
  179: { eternal: 1, flight: true }, // Fate
  181: { minSpeed: 1.5, flight: true }, // White Pony (while held)
  182: { hp: 1, fullHeal: true, dmgPost: (d) => d * 2.3 + 1, tears: -0.4, shotSpeed: -0.25, range: 0.375 }, // Sacred Heart
  183: { tears: 0.7, shotSpeed: 0.16 }, // Toothpicks
  184: { hp: 1, flight: true }, // Holy Grail
  185: { flight: true }, // Dead Dove
  189: { hp: 1, fullHeal: true, dmg: 0.3, tears: 0.2, range: 0.5, speed: 0.2 }, // SMB Super Fan
  190: { bombs: 99 }, // Pyro
  193: { hp: 1, dmg: 0.3 }, // MEAT!
  194: { shotSpeed: 0.16 }, // Magic 8 Ball
  196: { soul: 4, tears: 0.4 }, // Squeezy
  197: { dmg: 0.5, range: 0.25 }, // Jesus Juice
  199: { keys: 2 }, // Mom's Key
  201: { dmg: 0.3 }, // Iron Bar
  206: { dmg: 1, delay: -1 }, // The Guillotine
  208: { dmg: 1 }, // Champion Belt
  209: { bombs: 5 }, // Butt Bombs
  213: { shotSpeed: -0.15 }, // Lost Contact
  214: { range: 5 }, // Anemic
  216: { black: 6, dmg: 1 }, // Ceremonial Robes
  218: { hp: 1 }, // Placenta
  219: { hp: 1, fill: 0 }, // Old Bandage
  220: { bombs: 5 }, // Sad Bombs
  222: { delay: -2 }, // Anti-Gravity
  223: { bombs: 5 }, // Pyromaniac
  224: { delay: -1, range: -10 }, // Cricket's Body
  226: { hp: 1, soul: 2, black: 2 }, // Black Lotus
  227: { coins: 3 }, // Piggy Bank
  228: { delay: -1 }, // Mom's Perfume
  229: { note: 'Charge shot: tear delay not modelled' }, // Monstro's Lung
  230: { black: 12, dmg: 1.5, speed: 0.2, note: 'Removes all red heart containers' }, // Abaddon (containers handled in reducer)
  232: { speed: 0.3 }, // Stop Watch
  237: { dmg: 1.5, tears: -0.3 }, // Death's Touch
  240: { note: 'Random stat changes: not modelled' }, // Experimental Treatment
  253: { hp: 1, luck: 1 }, // Magic Scab
  254: { note: '+1 damage, +5 range on left-eye tears only' }, // Blood Clot
  255: { tears: 0.5, shotSpeed: 0.2 }, // Screw
  256: { bombs: 5 }, // Hot Bombs
  259: { dmg: 1 }, // Dark Matter
  260: { black: 2 }, // Black Candle
  261: { note: 'Tear damage ×2 up close, falls off with distance' }, // Proptosis
  262: { black: 2 }, // Missing Page 2
  299: { speed: -0.3, note: 'Speed builds up in hostile rooms' }, // Taurus
  300: { speed: 0.25 }, // Aries
  301: { soul: 6 }, // Cancer
  304: { coins: 6, bombs: 6, keys: 6, note: 'Stat balancing: not modelled' }, // Libra
  306: { speed: 0.2 }, // Sagittarius
  307: { hp: 1, dmg: 0.5, delay: -1, speed: 0.1, range: 1.5, coins: 1, bombs: 1, keys: 1 }, // Capricorn
  309: { delay: -1 }, // Pisces
  310: { dmgMult: 2, delayPost: (d) => d * 2, shotSpeed: -0.5 }, // Eve's Mascara
  312: { hp: 1 }, // Maggy's Bow
  314: { hp: 1, speed: -0.4 }, // Thunder Thighs
  316: { note: 'Charge burst: tear delay not modelled' }, // Cursed Eye
  330: { dmgMult: 0.2, delayPost: (d) => d / 4 - 2 }, // Soy Milk
  331: { dmg: 0.5, range: 1.2, tears: -0.3, shotSpeed: -0.3 }, // GodHead
  334: { hp: 3 }, // The Body
  335: { soul: 4 }, // The Soul
  336: { range: -0.25, shotSpeed: -0.4 }, // Dead Onion
  339: { range: 5.25, shotSpeed: 0.16, black: 2 }, // Safety Pin
  340: { speed: 0.3 }, // Caffeine Pill
  341: { tears: 0.7, shotSpeed: 0.16 }, // Torn Photo
  342: { hp: 1, tears: 0.7, shotSpeed: -0.16 }, // Blue Cap
  343: { luck: 1, soul: 2 }, // Latch Key
  344: { black: 2, bombs: 3 }, // Match Book
  345: { dmg: 1, range: 5.25 }, // Synthoil
  346: { hp: 1 }, // A Snack
};

/** Temporary stat effects for the current room when an active item is used. */
export const ACTIVE_USE_EFFECTS: Record<number, Effect> = {
  33: { flight: true }, // The Bible
  34: { dmg: 2 }, // The Book of Belial (+1.5x with Blood of the Martyr)
  83: { dmg: 0.7, speed: -0.18 }, // The Nail
  107: { flight: true }, // Pinking Shears
  126: { dmg: 1.2 }, // Razor Blade
  298: { speed: 0.28 }, // Unicorn Stump
};

/** Trinket effects keyed by trinket NAME (trinket ids are local to this app). */
export const TRINKET_EFFECTS: Record<string, Effect> = {
  'Curved Horn': { flatDmg: 2 },
  Cancer: { delay: -2 },
  'Goat Hoof': { speed: 0.15 },
  'Lucky Toe': { luck: 1 },
  'Whip Worm': { shotSpeed: 0.5 },
  'Hook Worm': { range: 10, note: 'Effective range barely changes' },
};

export const ITEM = {
  BLOOD_OF_THE_MARTYR: 7,
  BOOK_OF_BELIAL: 34,
  PHD: 75,
  DEAD_CAT: 81,
  MONEY_EQUALS_POWER: 109,
  WHORE_OF_BABYLON: 122,
  MOMS_PURSE: 139,
  ABADDON: 230,
  VIRGO: 303,
} as const;

export const TRANSFORMATIONS = [
  { name: 'Guppy', effect: 'Flight; tears spawn blue flies', items: [81, 133, 134, 145, 187, 212] },
  {
    name: 'Lord of the Flies',
    effect: 'Flight; small enemy flies become blue flies',
    items: [9, 10, 57, 128, 148, 151, 248, 264, 272, 274, 279, 320],
  },
] as const;
