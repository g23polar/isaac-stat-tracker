/** Additive / modifier effects an item, trinket, pill or card has on Isaac. All heart values are in HALF hearts. */
export interface Effect {
  // --- health (applied once, on pickup) ---
  hp?: number; // heart containers added (whole hearts)
  fill?: number; // red half-hearts filled on pickup; defaults to 2 * hp
  heal?: number; // extra red half-hearts healed
  fullHeal?: boolean;
  soul?: number;
  black?: number;
  eternal?: number;
  // --- consumables granted on pickup ---
  coins?: number;
  bombs?: number;
  keys?: number;
  // --- stats (continuous, while held) ---
  dmg?: number; // damage ups, fed through the sqrt formula
  flatDmg?: number; // added after formula and multipliers
  dmgMult?: number; // plain multiplier
  dmgMult15?: boolean; // the non-stacking 1.5x group (Cricket's Head, Magic Mushroom, Belial+Martyr)
  dmgPost?: (d: number) => number; // special post-formula transform (Polyphemus, Sacred Heart, ...)
  tears?: number; // tears ups, fed through the tear delay formula
  tripleDelay?: boolean; // the non-stacking (delay * 2.1 + 3) group
  delayPost?: (d: number) => number; // multiplicative tear delay modifier (Brimstone, Ipecac, ...)
  delay?: number; // flat tear delay change, applied last
  range?: number;
  shotSpeed?: number;
  speed?: number;
  minSpeed?: number; // sets speed to at least this value (Pony)
  luck?: number;
  flight?: boolean;
  /** Shown in the UI when the effect is only partly modelled. */
  note?: string;
}

export type HeartKind = 'red' | 'soul' | 'black' | 'eternal';
export type ConsumableKind = 'coins' | 'bombs' | 'keys';

export type RunEvent =
  | { type: 'item'; id: number; name?: string; source: 'log' | 'manual' }
  | { type: 'trinket'; id: number }
  | { type: 'dropTrinket'; id: number }
  | { type: 'pill'; id: string }
  | { type: 'card'; id: number }
  | { type: 'heart'; kind: HeartKind; halves: number } // pickup: positive halves
  | { type: 'damage'; halves: number }
  | { type: 'container'; delta: number } // container gained or lost outside an item
  | { type: 'deal'; hearts: number } // devil deal price: containers, or 3 soul hearts with none
  | { type: 'consumable'; kind: ConsumableKind; delta: number }
  | { type: 'floor'; stage: number; alt: number }
  | { type: 'character'; subtype: number } // mid-run change (Lazarus II, Black Judas)
  | SyncEvent;

/** Exact health and pickups read from the game's run save at the start of a floor. `at` is the save's mtime. */
export interface SyncEvent {
  type: 'sync';
  at: number;
  containers: number;
  red: number;
  spirit: SpiritKind[];
  spiritHalves: number;
  eternal: number | null; // null = not readable, keep the tracked value
  coins: number;
  keys: number;
  bombs: number;
}

export interface Run {
  seed: string | null;
  character: number; // log subtype at the start of the run, 0 = Isaac
  events: RunEvent[];
}

export type SpiritKind = 'soul' | 'black';

export interface Health {
  containers: number; // whole hearts
  red: number; // halves
  /** Soul and black hearts left to right, in pickup order. Only the last one can be a half heart. */
  spirit: SpiritKind[];
  spiritHalves: number; // total halves across `spirit`
  soul: number; // halves, derived from `spirit`
  black: number; // halves, derived from `spirit`
  eternal: number; // 0 or 1
}

export interface RunState {
  character: number; // current log subtype (changes on Lazarus II / Black Judas)
  health: Health;
  coins: number;
  bombs: number;
  keys: number;
  passives: number[]; // collectible ids in pickup order (duplicates allowed)
  collected: number[]; // every collectible ever picked up, incl. swapped-out actives
  active: number | null;
  trinkets: number[];
  pills: string[]; // effective pill effects taken (after PhD / Virgo conversion)
  cards: number[];
  floor: { stage: number; alt: number } | null;
  /** Floor on which health and pickups were last set from the game's save; null = never this run. */
  syncedFloor: { stage: number; alt: number } | null;
  unknownItems: { id: number; name?: string }[];
}

export interface Stats {
  damage: number;
  tearDelay: number;
  tearsPerSecond: number;
  range: number;
  shotSpeed: number;
  speed: number;
  luck: number;
  flight: boolean;
}
