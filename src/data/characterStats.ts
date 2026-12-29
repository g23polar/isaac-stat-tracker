import { makeHealth } from '../engine/health';
import type { Health, SpiritKind } from '../engine/types';

/**
 * Starting state and base stats per character, keyed by the subtype the log prints in
 * `Initialized player with Variant 0 and Subtype N`.
 *
 * Source: the gamepedia Characters table as archived on 2015-03-15 (page revision of 2015-01-12, pre-Afterbirth):
 * web.archive.org/web/20150315145952/http://bindingofisaacrebirth.gamepedia.com/Characters. Every value for the
 * eleven starting characters matches it. Samson's tears follow that table (-0.05); today's wiki.gg says -0.1.
 * Lazarus II and Black Judas are not in that table: their damage multipliers and health come from the 2015
 * platinumgod item text in items.json and wiki.gg's pre-Repentance blocks (Lazarus II speed 1.25, range 23.75).
 * Starting items are not listed: the log reports them as normal pickups.
 * Subtypes 3 (Judas), 5 (Eve) and 9 (Eden) have been seen in a real log; the other ids follow the game's
 * player-type order.
 */
export interface CharacterBase {
  name: string;
  health: Health;
  coins: number;
  bombs: number;
  keys: number;
  dmgMult: number;
  tears: number; // tears ups
  range: number;
  shotSpeed: number;
  speed: number;
  luck: number;
  flight?: boolean;
  /** 'soul': heart containers turn into soul hearts (???). 'none': no health at all (The Lost). */
  hearts?: 'soul' | 'none';
  /** Red half-hearts at or below which Whore of Babylon is active (default 1). */
  whoreAt?: number;
  /** Damage multiplier while Whore of Babylon is active, when it differs (Eve). */
  whoreDmgMult?: number;
  /** Shown in the UI when the character is only partly modelled. */
  note?: string;
}

const red = (containers: number): Health => makeHealth(containers);
/** No red containers: `hearts` full soul or black hearts. */
const only = (kind: SpiritKind, hearts: number): Health => makeHealth(0, 0, Array<SpiritKind>(hearts).fill(kind));

const ISAAC: CharacterBase = {
  name: 'Isaac', health: red(3), coins: 0, bombs: 1, keys: 0,
  dmgMult: 1, tears: 0, range: 23.75, shotSpeed: 1, speed: 1, luck: 0,
};
const from = (name: string, over: Partial<CharacterBase>): CharacterBase => ({ ...ISAAC, bombs: 0, name, ...over });

export const SUBTYPE = { ISAAC: 0, BLUE_BABY: 4, EVE: 5, EDEN: 9, THE_LOST: 10, LAZARUS_II: 11, BLACK_JUDAS: 12 } as const;

export const CHARACTER_BASE: Record<number, CharacterBase> = {
  0: ISAAC,
  1: from('Magdalene', { health: red(4), speed: 0.85 }),
  2: from('Cain', { health: red(2), keys: 1, dmgMult: 1.2, range: 17.75, speed: 1.3 }),
  3: from('Judas', { health: red(1), coins: 3, dmgMult: 1.35 }),
  4: from('???', { health: only('soul', 3), dmgMult: 1.05, speed: 1.1, hearts: 'soul' }),
  5: from('Eve', { health: red(2), dmgMult: 0.75, speed: 1.23, whoreAt: 2, whoreDmgMult: 1 }),
  6: from('Samson', {
    tears: -0.05, range: 18.75, shotSpeed: 1.31, speed: 1.1,
    note: 'Bloody Lust damage (gained each time Samson is hit) is not modelled.',
  }),
  7: from('Azazel', {
    health: only('black', 3), dmgMult: 1.5, range: 17.75, speed: 1.25, flight: true,
    // The 2015 table gives Azazel tears as "+0.5, *1/3"; that Brimstone rate is not modelled.
    note: 'Short-range Brimstone: the tears and range shown are for normal tears, not the beam.',
  }),
  8: from('Lazarus', { range: 17.75, luck: -1 }),
  9: from('Eden', { note: 'Eden starts with random stats and hearts that the log does not record: stats assume Isaac.' }),
  10: from('The Lost', { health: makeHealth(0), coins: 1, flight: true, hearts: 'none' }),
  11: from('Lazarus II', { health: red(1), dmgMult: 1.2, speed: 1.25 }),
  12: from('Black Judas', { health: only('black', 2), dmgMult: 2, speed: 1.1 }),
};

export const isKnownCharacter = (subtype: number) => subtype in CHARACTER_BASE;

/** Unknown subtypes fall back to Isaac. */
export const characterBase = (subtype: number): CharacterBase => CHARACTER_BASE[subtype] ?? ISAAC;
