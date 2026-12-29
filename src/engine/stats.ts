import { characterBase } from '../data/characterStats';
import { ITEM, TRANSFORMATIONS } from '../data/effects';
import { PILL_BY_ID } from '../data/pills';
import { activeUseEffect, itemEffect, trinketEffect } from './catalog';
import type { Effect, RunState, Stats } from './types';

/** Base damage every character shares (Rebirth); the rest of the base stats are per character. */
export const BASE = { damage: 3.5 } as const;

export const SPEED_MIN = 0.1;
export const SPEED_MAX = 2;
export const SHOT_SPEED_MIN = 0.6;
export const TEAR_DELAY_CAP = 5; // lowest delay reachable through tears ups alone
export const TEAR_DELAY_MIN = 1; // lowest delay overall (flat modifiers can pass the cap)
const MONEY_DMG_PER_COIN = 0.04;
const WHORE = { dmg: 1.5, speed: 0.3 };

/** Rebirth tear delay from total tears ups (Isaac = 0 → 10). */
export function baseTearDelay(tearsUps: number): number {
  if (tearsUps >= 0) return 16 - 6 * Math.sqrt(1.3 * tearsUps + 1);
  // Wiki quotes the threshold as -0.77; it's really where the radicand hits 0 (-1/1.3).
  if (1.3 * tearsUps + 1 > 0) return 16 - 6 * Math.sqrt(1.3 * tearsUps + 1) - 6 * tearsUps;
  return 16 - 6 * tearsUps;
}

/** Rebirth damage: 3.5 × √(1 + 1.2 × ups), before multipliers. */
export const baseDamage = (dmgUps: number) => BASE.damage * Math.sqrt(Math.max(0, 1 + 1.2 * dmgUps));

export const whoreActive = (s: RunState) =>
  s.passives.includes(ITEM.WHORE_OF_BABYLON) && s.health.red <= (characterBase(s.character).whoreAt ?? 1);

/** Every effect currently contributing to stats, in pickup order. */
function activeEffects(s: RunState, useActive: boolean): Effect[] {
  const fx: Effect[] = s.passives.map(itemEffect);
  if (s.active !== null) fx.push(itemEffect(s.active)); // held-active passives (Pony)
  fx.push(...s.trinkets.map(trinketEffect));
  for (const p of s.pills) {
    const e = PILL_BY_ID.get(p)?.effect;
    if (e) fx.push(e);
  }
  if (whoreActive(s)) fx.push(WHORE);
  if (useActive && s.active !== null) {
    const use = activeUseEffect(s.active);
    if (use) fx.push(use);
  }
  return fx;
}

const sum = (fx: Effect[], key: 'dmg' | 'flatDmg' | 'tears' | 'delay' | 'range' | 'shotSpeed' | 'speed' | 'luck') =>
  fx.reduce((acc, e) => acc + (e[key] ?? 0), 0);

export function computeStats(s: RunState, { useActive = false } = {}): Stats {
  const fx = activeEffects(s, useActive);
  const char = characterBase(s.character);

  // --- damage ---
  const belialUsed = useActive && s.active === ITEM.BOOK_OF_BELIAL;
  const mult15 =
    fx.some((e) => e.dmgMult15) || (belialUsed && s.passives.includes(ITEM.BLOOD_OF_THE_MARTYR));
  let damage = baseDamage(sum(fx, 'dmg')) * (mult15 ? 1.5 : 1);
  damage *= whoreActive(s) ? (char.whoreDmgMult ?? char.dmgMult) : char.dmgMult;
  for (const e of fx) if (e.dmgMult) damage *= e.dmgMult;
  for (const e of fx) if (e.dmgPost) damage = e.dmgPost(damage);
  damage += sum(fx, 'flatDmg');
  if (s.passives.includes(ITEM.MONEY_EQUALS_POWER)) damage += s.coins * MONEY_DMG_PER_COIN;

  // --- tears ---
  let delay = Math.max(TEAR_DELAY_CAP, Math.floor(baseTearDelay(char.tears + sum(fx, 'tears'))));
  if (fx.some((e) => e.tripleDelay)) delay = delay * 2.1 + 3;
  for (const e of fx) if (e.delayPost) delay = e.delayPost(delay);
  delay = Math.max(TEAR_DELAY_MIN, Math.floor(delay + sum(fx, 'delay')));

  // --- movement & misc ---
  let speed = char.speed + sum(fx, 'speed');
  for (const e of fx) if (e.minSpeed) speed = Math.max(speed, e.minSpeed);

  return {
    damage,
    tearDelay: delay,
    tearsPerSecond: 30 / (delay + 1),
    range: char.range + sum(fx, 'range'),
    shotSpeed: Math.max(SHOT_SPEED_MIN, char.shotSpeed + sum(fx, 'shotSpeed')),
    speed: Math.min(SPEED_MAX, Math.max(SPEED_MIN, speed)),
    luck: char.luck + sum(fx, 'luck'),
    flight: !!char.flight || fx.some((e) => e.flight) || transformations(s).some((t) => t.done),
  };
}

export function transformations(s: RunState) {
  const owned = new Set(s.collected);
  return TRANSFORMATIONS.map((t) => {
    const have = t.items.filter((id) => owned.has(id)).length;
    return { name: t.name, effect: t.effect, have, need: 3, done: have >= 3 };
  });
}
