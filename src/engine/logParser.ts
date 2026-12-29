/** Events Isaac Rebirth writes to log.txt that we care about. */
export type LogEvent =
  | { kind: 'newRun'; seed: string }
  | { kind: 'character'; subtype: number }
  | { kind: 'item'; id: number; name: string }
  | { kind: 'floor'; stage: number; alt: number }
  | { kind: 'pillOrCard' }; // the log doesn't say which one

const PATTERNS: [RegExp, (m: RegExpMatchArray) => LogEvent][] = [
  [/RNG Start Seed: (\S+ \S+)/, (m) => ({ kind: 'newRun', seed: m[1] })],
  [/Initialized player with Variant \d+ and Subtype (\d+)/, (m) => ({ kind: 'character', subtype: +m[1] })],
  [/Adding collectible (\d+) \((.*)\)/, (m) => ({ kind: 'item', id: +m[1], name: m[2] })],
  [/Level::Init m_Stage (\d+), m_AltStage (\d+)/, (m) => ({ kind: 'floor', stage: +m[1], alt: +m[2] })],
  [/Action PillCard Triggered/, () => ({ kind: 'pillOrCard' })],
];

export function parseLine(line: string): LogEvent | null {
  for (const [re, build] of PATTERNS) {
    const m = line.match(re);
    if (m) return build(m);
  }
  return null;
}

export const parseLines = (text: string): LogEvent[] =>
  text.split(/\r?\n/).flatMap((l) => parseLine(l) ?? []);
