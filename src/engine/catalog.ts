import itemsJson from '../data/items.json';
import trinketsJson from '../data/trinkets.json';
import cardsJson from '../data/cards.json';
import { ITEM_EFFECTS, ACTIVE_USE_EFFECTS, TRINKET_EFFECTS } from '../data/effects';
import { PILLS } from '../data/pills';
import type { Effect } from './types';

export interface CatalogEntry {
  id: number;
  name: string;
  pickup: string;
  desc: string[];
}
export interface Item extends CatalogEntry {
  kind: 'active' | 'passive';
}

export const ITEMS = itemsJson as Item[];
export const TRINKETS = trinketsJson as CatalogEntry[];
export const CARDS = cardsJson as CatalogEntry[];
export { PILLS };

export const ITEM_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
export const TRINKET_BY_ID = new Map(TRINKETS.map((t) => [t.id, t]));
export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));

export const itemEffect = (id: number): Effect => ITEM_EFFECTS[id] ?? {};
export const activeUseEffect = (id: number): Effect | undefined => ACTIVE_USE_EFFECTS[id];
export const trinketEffect = (id: number): Effect => {
  const t = TRINKET_BY_ID.get(id);
  return (t && TRINKET_EFFECTS[t.name]) ?? {};
};
