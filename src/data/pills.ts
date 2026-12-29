import type { Effect } from '../engine/types';

export interface Pill {
  id: string;
  name: string;
  effect?: Effect;
  /** Pill PhD / Virgo turn this one into (Rebirth: bad pills become their positive counterpart). */
  goodVersion?: string;
}

/** Rebirth v1.05 pill pool. Values from the Rebirth wiki Pills page (2015-10). */
export const PILLS: Pill[] = [
  { id: 'tearsUp', name: 'Tears Up', effect: { tears: 0.35 } },
  { id: 'tearsDown', name: 'Tears Down', effect: { tears: -0.28 }, goodVersion: 'tearsUp' },
  { id: 'speedUp', name: 'Speed Up', effect: { speed: 0.15 } },
  { id: 'speedDown', name: 'Speed Down', effect: { speed: -0.12 }, goodVersion: 'speedUp' },
  { id: 'rangeUp', name: 'Range Up', effect: { range: 2.5 } },
  { id: 'rangeDown', name: 'Range Down', effect: { range: -2 }, goodVersion: 'rangeUp' },
  { id: 'luckUp', name: 'Luck Up', effect: { luck: 1 } },
  { id: 'luckDown', name: 'Luck Down', effect: { luck: -1 }, goodVersion: 'luckUp' },
  { id: 'healthUp', name: 'Health Up', effect: { hp: 1, fill: 0 } },
  { id: 'healthDown', name: 'Health Down', goodVersion: 'healthUp' }, // reducer: -1 container, or Health Up at ≤ 1
  { id: 'ballsOfSteel', name: 'Balls of Steel', effect: { soul: 4 } },
  { id: 'fullHealth', name: 'Full Health', effect: { fullHeal: true } },
  { id: 'badTrip', name: 'Bad Trip', goodVersion: 'ballsOfSteel' }, // reducer: -1 heart, or full heal at ≤ 1 heart
  { id: 'hematemesis', name: 'Hematemesis' }, // reducer: red to 1 heart; spawned hearts entered by hand
  { id: 'bombsAreKey', name: 'Bombs Are Key' }, // reducer: swap bombs and keys
  { id: 'amnesia', name: 'Amnesia', goodVersion: 'iCanSeeForever' },
  { id: 'iCanSeeForever', name: 'I Can See Forever' },
  { id: '48hourEnergy', name: '48 Hour Energy' },
  { id: 'badGas', name: 'Bad Gas' },
  { id: 'explosiveDiarrhea', name: 'Explosive Diarrhea' },
  { id: 'iFoundPills', name: 'I Found Pills' },
  { id: 'lemonParty', name: 'Lemon Party' },
  { id: 'paralysis', name: 'Paralysis' },
  { id: 'pheromones', name: 'Pheromones' },
  { id: 'puberty', name: 'Puberty' },
  { id: 'prettyFly', name: 'Pretty Fly' },
  { id: 'ruAWizard', name: 'R U a Wizard?' },
  { id: 'telepills', name: 'Telepills' },
  { id: 'unknown', name: '???' },
];

export const PILL_BY_ID = new Map(PILLS.map((p) => [p.id, p]));
