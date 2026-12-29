import { characterBase, SUBTYPE } from '../data/characterStats';
import { ITEM } from '../data/effects';
import { PILL_BY_ID } from '../data/pills';
import { CARD_BY_ID, ITEM_BY_ID, itemEffect } from './catalog';
import { addEternal, addSpirit, EMPTY_HEALTH, normalize, payDeal, settleEternal, takeDamage } from './health';
import type { Effect, Health, Run, RunEvent, RunState } from './types';

const MAX_CONSUMABLE = 99;

export function startState(character: number): RunState {
  const c = characterBase(character);
  return {
    character,
    health: { ...c.health },
    coins: c.coins,
    bombs: c.bombs,
    keys: c.keys,
    passives: [],
    collected: [],
    active: null,
    trinkets: [],
    pills: [],
    cards: [],
    floor: null,
    syncedFloor: null,
    unknownItems: [],
  };
}

export const ISAAC_START: Readonly<RunState> = Object.freeze(startState(SUBTYPE.ISAAC));

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Apply the one-time (pickup) part of an effect: hearts and consumables. */
function applyPickup(s: RunState, e: Effect): RunState {
  let h = { ...s.health };
  if (e.hp) {
    h.containers += e.hp;
    h.red += e.fill ?? e.hp * 2;
  }
  if (e.heal) h.red += e.heal;
  h = normalize(h);
  if (e.fullHeal) h.red = h.containers * 2;
  if (e.soul) h = addSpirit(h, 'soul', e.soul);
  if (e.black) h = addSpirit(h, 'black', e.black);
  if (e.eternal) h = addEternal(h, e.eternal);
  return {
    ...s,
    health: normalize(h),
    coins: clamp(s.coins + (e.coins ?? 0), 0, MAX_CONSUMABLE),
    bombs: clamp(s.bombs + (e.bombs ?? 0), 0, MAX_CONSUMABLE),
    keys: clamp(s.keys + (e.keys ?? 0), 0, MAX_CONSUMABLE),
  };
}

function addItem(s: RunState, id: number, name?: string): RunState {
  const item = ITEM_BY_ID.get(id);
  if (!item) return { ...s, unknownItems: [...s.unknownItems, { id, name }] };

  const collected = [...s.collected, id];
  let next: RunState =
    item.kind === 'active'
      ? { ...s, collected, active: id }
      : { ...s, collected, passives: [...s.passives, id] };

  if (id === ITEM.ABADDON) next = { ...next, health: { ...next.health, containers: 0, red: 0 } };
  if (id === ITEM.DEAD_CAT) next = { ...next, health: normalize({ ...next.health, containers: 1 }) };

  return applyPickup(next, itemEffect(id));
}

export const trinketSlots = (s: RunState) => (s.passives.includes(ITEM.MOMS_PURSE) ? 2 : 1);

const convertsPills = (s: RunState) =>
  s.passives.includes(ITEM.PHD) || s.passives.includes(ITEM.VIRGO);

function takePill(s: RunState, rawId: string): RunState {
  const raw = PILL_BY_ID.get(rawId);
  if (!raw) return s;
  const pill = convertsPills(s) && raw.goodVersion ? PILL_BY_ID.get(raw.goodVersion)! : raw;
  let next: RunState = { ...s, pills: [...s.pills, pill.id] };
  const h = next.health;

  switch (pill.id) {
    case 'healthDown':
      // At ≤ 1 container it acts as Health Up instead.
      if (h.containers <= 1) return applyPickup(next, PILL_BY_ID.get('healthUp')!.effect!);
      return { ...next, health: normalize({ ...h, containers: h.containers - 1 }) };
    case 'badTrip':
      if (h.red + h.spiritHalves <= 2) return { ...next, health: { ...h, red: h.containers * 2 } };
      return { ...next, health: takeDamage(h, 2) };
    case 'hematemesis':
      return { ...next, health: { ...h, red: Math.min(h.red, 2) } };
    case 'bombsAreKey':
      return { ...next, bombs: s.keys, keys: s.bombs };
  }
  return pill.effect ? applyPickup(next, pill.effect) : next;
}

/** Character health rules: ??? keeps soul hearts instead of containers, The Lost has no health. */
function characterHealth(h: Health, character: number): Health {
  const rule = characterBase(character).hearts;
  if (rule === 'none') return EMPTY_HEALTH;
  if (rule === 'soul' && h.containers > 0) return addSpirit({ ...h, containers: 0, red: 0 }, 'soul', h.containers * 2);
  return h;
}

export function reduce(s: RunState, e: RunEvent): RunState {
  const next = step(s, e);
  return { ...next, health: characterHealth(next.health, next.character) };
}

function step(s: RunState, e: RunEvent): RunState {
  switch (e.type) {
    case 'item':
      return addItem(s, e.id, e.name);
    case 'trinket': {
      const held = [...s.trinkets, e.id];
      // Picking up a trinket with full slots swaps out the oldest one.
      return { ...s, trinkets: held.slice(-trinketSlots(s)) };
    }
    case 'dropTrinket': {
      const i = s.trinkets.indexOf(e.id);
      return i < 0 ? s : { ...s, trinkets: s.trinkets.filter((_, j) => j !== i) };
    }
    case 'pill':
      return takePill(s, e.id);
    case 'card':
      // Rune of Dagaz is the only card with a lasting effect (+1 soul heart).
      return { ...applyPickup(s, isDagaz(e.id) ? { soul: 2 } : {}), cards: [...s.cards, e.id] };
    case 'heart':
      if (e.kind === 'eternal') return { ...s, health: normalize(addEternal(s.health, 1)) };
      if (e.kind === 'red') return applyPickup(s, { heal: e.halves });
      return { ...s, health: addSpirit(s.health, e.kind, e.halves) };
    case 'damage':
      return { ...s, health: takeDamage(s.health, e.halves) };
    case 'deal':
      return { ...s, health: payDeal(s.health, e.hearts) };
    case 'container':
      return { ...s, health: normalize({ ...s.health, containers: s.health.containers + e.delta }) };
    case 'consumable':
      return { ...s, [e.kind]: clamp(s[e.kind] + e.delta, 0, MAX_CONSUMABLE) };
    case 'floor': {
      // An eternal heart turns into a container on a new floor (not when the same floor is re-entered on continue).
      const moved = s.floor !== null && (s.floor.stage !== e.stage || s.floor.alt !== e.alt);
      return { ...s, floor: { stage: e.stage, alt: e.alt }, health: moved ? settleEternal(s.health) : s.health };
    }
    case 'sync':
      return {
        ...s,
        health: normalize({
          containers: e.containers, red: e.red, spirit: e.spirit, spiritHalves: e.spiritHalves,
          soul: 0, black: 0, eternal: e.eternal ?? s.health.eternal,
        }),
        coins: e.coins,
        keys: e.keys,
        bombs: e.bombs,
        syncedFloor: s.floor,
      };
    case 'character': {
      if (e.subtype === s.character) return s; // repeated line (continued run)
      // Revived forms come back with their own health; any other change keeps what you have.
      const revived = e.subtype === SUBTYPE.LAZARUS_II || e.subtype === SUBTYPE.BLACK_JUDAS;
      return { ...s, character: e.subtype, health: revived ? { ...characterBase(e.subtype).health } : s.health };
    }
  }
}

const isDagaz = (cardId: number) => CARD_BY_ID.get(cardId)?.name === 'Rune of Dagaz';

export const replay = (run: Run): RunState => run.events.reduce(reduce, startState(run.character));
