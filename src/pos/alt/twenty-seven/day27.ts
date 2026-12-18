/**
 * Alt › 27-hole tee sheet: the day, with tee times set per nine.
 *
 * Built on the Dec 15 review's invented 27-hole day (`glance-data.ts`, Reviews › Dec 15 › Tee
 * sheet at a glance): the same two overlapping rotations, the 2 h 08 turn, the blocks, 9 holes only
 * from 3 PM and "now" at 1:12 PM. What Weston asked for on Dec 17 and this file adds:
 *
 * - **Each nine has its own tee times.** One nine can run every 8 minutes and the next every 10, or
 *   start later. `TeeSetup` holds an interval and a first tee time per nine; the default demo is
 *   Ponds 8 min from 6:00, Valley 10 min from 6:00, Rolling 8 min from 6:30.
 * - **A crossover lands on the receiving nine's own tee time**: the first one at or after the
 *   group's first-nine tee time + 2 h 08. When that tee time has no room left, the group can't be
 *   sold 18 holes (it plays 9), the way a club's software stops an 18 that can't make the turn.
 *   `squeezed` counts those, because it is the cost of mismatched intervals.
 * - **The rotation in force at any time, per nine** (`phasesFor` / `phaseAt`), so the sheet can
 *   say "Turning to Valley until 9:52 AM" for whatever part of the day is on screen.
 *
 * Dec 18: **every course, not only the 27.** The same model draws any number of nines from a
 * `SheetLayout`: the three nines, the 18 (Front 9 turns to Back 9) and the 9 (an 18-hole round goes
 * round twice, so a group comes back to the first tee 2 h 08 later). Functions take the layout last
 * and default to the 27, so the 27's callers and tests read as before.
 *
 * Pure functions only. Every name and number is invented, and the draw is seeded, so a setup and a
 * day always give the same sheet.
 */
import {
  BLOCKS,
  NINE_ONLY_FROM,
  NOW,
  ROTATIONS,
  TODAY_SEED,
  TURN,
  WEEK,
  type SeatState,
} from '../../../showcase/reviews/dec-15/tee-sheet-at-a-glance/glance-data';

export { NOW, TURN, NINE_ONLY_FROM, TODAY_SEED, WEEK };

/** A nine's id. Unique across every layout, so a name, an abbreviation and an accent each need only the id. */
export type NineId = string;
/** The 27's nines, in sheet order. */
export const NINE_IDS: readonly NineId[] = ['ponds', 'valley', 'rolling'];

export const NINE_NAME: Record<NineId, string> = { ponds: 'Ponds', valley: 'Valley', rolling: 'Rolling', front: 'Front 9', back: 'Back 9', loop: 'The Nine' };
export const NINE_ABBR: Record<NineId, string> = { ponds: 'PON', valley: 'VAL', rolling: 'ROL', front: 'FRT', back: 'BCK', loop: 'NINE' };

/** The first and last minute the sheet draws: 6:00 AM, or earlier if a nine starts earlier, to 7:00 PM. */
export const DAY_END = 19 * 60;
export const EARLIEST_FIRST = 5 * 60 + 30;
export const LATEST_FIRST = 8 * 60;
export const INTERVAL_MIN = 7;
export const INTERVAL_MAX = 12;

export interface NineTimes {
  /** Minutes between tee times on this nine. */
  interval: number;
  /** First tee time, minutes after midnight. */
  first: number;
}
export type TeeSetup = Record<NineId, NineTimes>;

// ─── Layouts ──────────────────────────────────────────────────────────────

export interface RotationDef {
  from: NineId;
  to: NineId;
  /** First and last tee time on `from` whose 18s turn to `to`. `from === to`: they go round again. */
  start: number;
  end: number;
}

export interface BlockDef {
  nine: NineId;
  from: number;
  to: number;
  label: string;
  kind: 'block' | 'league';
}

/** One club's sheet: its nines in order, its rotations, its blocks and its usual tee times. */
export interface SheetLayout {
  id: 'three-nines' | 'eighteen' | 'nine';
  /** The toolbar's chip, e.g. `27 holes · 3 nines`. */
  label: string;
  nines: readonly NineId[];
  rotations: readonly RotationDef[];
  blocks: readonly BlockDef[];
  nineOnlyFrom: number;
  defaultSetup: TeeSetup;
  presets: readonly { label: string; value: TeeSetup }[];
}

/** Weston's example: Ponds every 8 from 6:00, Valley every 10 from 6:00, Rolling every 8 from 6:30. */
export const DEFAULT_SETUP: TeeSetup = {
  ponds: { interval: 8, first: 6 * 60 },
  valley: { interval: 10, first: 6 * 60 },
  rolling: { interval: 8, first: 6 * 60 + 30 },
};

/** For comparison: the Dec 15 review's sheet, every nine on 8-minute times from 6:00. */
export const SAME_SETUP: TeeSetup = {
  ponds: { interval: 8, first: 6 * 60 },
  valley: { interval: 8, first: 6 * 60 },
  rolling: { interval: 8, first: 6 * 60 },
};

const every = (nines: readonly NineId[], interval: number, first = 6 * 60): TeeSetup => Object.fromEntries(nines.map((n) => [n, { interval, first }]));

/** The three nines: the Dec 15 review's rotations and blocks. */
export const LAYOUT_27: SheetLayout = {
  id: 'three-nines',
  label: '27 holes · 3 nines',
  nines: NINE_IDS,
  rotations: ROTATIONS as RotationDef[],
  blocks: BLOCKS.filter((b) => NINE_IDS.includes(b.course)).map((b) => ({ nine: b.course, from: b.from, to: b.to, label: b.label, kind: b.kind })),
  nineOnlyFrom: NINE_ONLY_FROM,
  defaultSetup: DEFAULT_SETUP,
  presets: [
    { label: '8 · 10 · 8', value: DEFAULT_SETUP },
    { label: 'All 8 min', value: SAME_SETUP },
  ],
};

/**
 * The 18: the morning's 18s start on the Front and turn to the Back, which holds its tee times for
 * them from 8 AM to 2 PM. Before that the Back sells 9s; from 3 PM both nines are 9 holes only.
 */
export const LAYOUT_18: SheetLayout = {
  id: 'eighteen',
  label: '18 holes · Front and Back',
  nines: ['front', 'back'],
  rotations: [{ from: 'front', to: 'back', start: 6 * 60, end: 11 * 60 + 52 }],
  blocks: [
    { nine: 'front', from: 12 * 60 + 56, to: 13 * 60 + 44, label: 'Outing · Lakeside Realty', kind: 'block' },
    { nine: 'back', from: 16 * 60, to: 17 * 60 + 28, label: 'Tuesday men’s league', kind: 'league' },
  ],
  nineOnlyFrom: NINE_ONLY_FROM,
  defaultSetup: { front: { interval: 8, first: 6 * 60 }, back: { interval: 10, first: 6 * 60 + 30 } },
  presets: [
    { label: '8 · 10', value: { front: { interval: 8, first: 6 * 60 }, back: { interval: 10, first: 6 * 60 + 30 } } },
    { label: 'Both 8 min', value: every(['front', 'back'], 8) },
  ],
};

/**
 * The 9: an 18 goes round twice, so the first tee holds seats for the groups coming back to it.
 * Two windows (early morning, late morning), so the morning's first tee times can still sell.
 */
export const LAYOUT_9: SheetLayout = {
  id: 'nine',
  label: '9 holes · round twice for 18',
  nines: ['loop'],
  rotations: [
    { from: 'loop', to: 'loop', start: 6 * 60, end: 8 * 60 },
    { from: 'loop', to: 'loop', start: 10 * 60 + 16, end: 12 * 60 },
  ],
  blocks: [{ nine: 'loop', from: 16 * 60, to: 17 * 60 + 28, label: 'Tuesday men’s league', kind: 'league' }],
  nineOnlyFrom: NINE_ONLY_FROM,
  defaultSetup: every(['loop'], 8),
  presets: [
    { label: '8 min', value: every(['loop'], 8) },
    { label: '10 min', value: every(['loop'], 10) },
  ],
};

export const LAYOUTS = { 'three-nines': LAYOUT_27, eighteen: LAYOUT_18, nine: LAYOUT_9 } as const;

/** The layout for a club; anything unknown draws the 27. */
export const layoutFor = (venueId: string): SheetLayout => LAYOUTS[venueId as SheetLayout['id']] ?? LAYOUT_27;

/** True when a rotation's 18s come back to the nine they started on (a 9-hole course). */
export const isLoop = (w: { from: NineId; to: NineId }) => w.from === w.to;

/** First tee times the settings offer. */
export const FIRST_OPTIONS = [330, 345, 360, 375, 390, 405, 420, 450, 480];

export const dayStart = (setup: TeeSetup) => Math.min(6 * 60, ...Object.values(setup).map((n) => n.first));

/** Every tee time on a nine, first to the last one before 7 PM. */
export function teeTimes({ interval, first }: NineTimes): number[] {
  const out: number[] = [];
  for (let t = first; t < DAY_END; t += interval) out.push(t);
  return out;
}

/** The receiving nine's tee time a turning group lands on: the first at or after it arrives. */
export function landingTime(times: readonly number[], arrival: number): number | undefined {
  return times.find((t) => t >= arrival);
}

// ─── URL ──────────────────────────────────────────────────────────────────

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** `6:30` (or `06:30`, `630`, `18:00`) → minutes. Hours under 5 are read as PM, so `1:30` is 1:30 PM. */
export function parseClock(s: string): number | undefined {
  const m = /^(\d{1,2}):?(\d{2})$/.exec(s.trim());
  if (!m) return undefined;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (min > 59 || h > 23) return undefined;
  if (h < 5) h += 12;
  return h * 60 + min;
}

/** Minutes → `6:30`, the form the URL uses. */
export const clock = (min: number) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;

/**
 * Reads `?intervals=8,10,8&starts=6:00,6:00,6:30` (the layout's nines in order: Ponds, Valley,
 * Rolling on the 27). Anything missing or unreadable falls back to the default for that nine;
 * intervals are held to 7–12 minutes and first tee times to 5:30–8:00 AM, so a hand-typed link
 * can't draw an impossible sheet.
 */
export function parseSetup(search: string, fallback: TeeSetup = DEFAULT_SETUP, nines: readonly NineId[] = Object.keys(fallback)): TeeSetup {
  const q = new URLSearchParams(search);
  const intervals = (q.get('intervals') ?? '').split(',');
  const starts = (q.get('starts') ?? '').split(',');
  const out = {} as TeeSetup;
  nines.forEach((n, i) => {
    const iv = Number.parseInt(intervals[i] ?? '', 10);
    const st = parseClock(starts[i] ?? '');
    out[n] = {
      interval: Number.isFinite(iv) ? clamp(iv, INTERVAL_MIN, INTERVAL_MAX) : fallback[n].interval,
      first: st === undefined ? fallback[n].first : clamp(st, EARLIEST_FIRST, LATEST_FIRST),
    };
  });
  return out;
}

export const hasSetupParams = (search: string) => {
  const q = new URLSearchParams(search);
  return q.has('intervals') || q.has('starts');
};

/** The setup as the two query values a shared link carries. */
export function setupParams(setup: TeeSetup): { intervals: string; starts: string } {
  return {
    intervals: Object.values(setup).map((n) => n.interval).join(','),
    starts: Object.values(setup).map((n) => clock(n.first)).join(','),
  };
}

export const setupKey = (s: TeeSetup) => {
  const p = setupParams(s);
  return `${p.intervals}|${p.starts}`;
};

// ─── Rotations ────────────────────────────────────────────────────────────

/** One rotation, resolved against the setup: real tee times on both nines. */
export interface RotationWindow {
  from: NineId;
  to: NineId;
  /** First and last tee time on `from` whose 18-hole groups turn to `to`. */
  sendFirst: number;
  sendLast: number;
  /** First and last tee time on `to` held for them. */
  recvFirst: number;
  recvLast: number;
}

export function rotationWindows(setup: TeeSetup, layout: SheetLayout = LAYOUT_27): RotationWindow[] {
  const out: RotationWindow[] = [];
  for (const r of layout.rotations) {
    const { from, to } = r;
    const sends = teeTimes(setup[from]).filter((t) => t >= r.start && t <= r.end);
    if (!sends.length) continue;
    const toTimes = teeTimes(setup[to]);
    const recvFirst = landingTime(toTimes, sends[0] + TURN);
    const recvLast = landingTime(toTimes, sends[sends.length - 1] + TURN);
    if (recvFirst === undefined || recvLast === undefined) continue;
    out.push({ from, to, sendFirst: sends[0], sendLast: sends[sends.length - 1], recvFirst, recvLast });
  }
  return out;
}

export type PhaseKind = 'send' | 'receive' | 'open' | 'nineOnly';

/** What a nine is doing for a stretch of the day. `end` is exclusive. */
export interface Phase {
  nine: NineId;
  kind: PhaseKind;
  start: number;
  end: number;
  /** For `send`, the nine its 18s turn to; for `receive`, the nine the crossovers come from. */
  other?: NineId;
  /** For `send` and `receive`: the last tee time in the window (the label's "until"). */
  last?: number;
}

/** A nine's day, first tee time to 7 PM, as back-to-back phases. */
export function phasesFor(nine: NineId, setup: TeeSetup, windows = rotationWindows(setup), nineOnlyFrom = NINE_ONLY_FROM): Phase[] {
  const iv = setup[nine].interval;
  const marked: Phase[] = [];
  for (const w of windows) {
    if (w.from === nine) marked.push({ nine, kind: 'send', start: w.sendFirst, end: w.sendLast + iv, other: w.to, last: w.sendLast });
    if (w.to === nine) marked.push({ nine, kind: 'receive', start: w.recvFirst, end: w.recvLast + iv, other: w.from, last: w.recvLast });
  }
  marked.push({ nine, kind: 'nineOnly', start: nineOnlyFrom, end: DAY_END });
  marked.sort((a, b) => a.start - b.start);
  const out: Phase[] = [];
  let at = setup[nine].first;
  for (const p of marked) {
    const start = Math.max(p.start, at);
    if (start >= p.end) continue;
    if (start > at) out.push({ nine, kind: 'open', start: at, end: start });
    out.push({ ...p, start });
    at = p.end;
  }
  if (at < DAY_END) out.push({ nine, kind: 'open', start: at, end: DAY_END });
  return out;
}

/** The phase in force at `time` on a nine, and the one after it. */
export function phaseAt(phases: readonly Phase[], time: number): { current: Phase; next?: Phase } {
  const i = phases.findIndex((p) => time >= p.start && time < p.end);
  const idx = i >= 0 ? i : time < phases[0].start ? 0 : phases.length - 1;
  // A short gap with no rotation (Ponds between its last turning tee time and its first
  // crossover) isn't worth announcing: say what comes after it instead.
  let next = phases[idx + 1];
  if (next?.kind === 'open' && next.end - next.start < 30 && phases[idx + 2]) next = phases[idx + 2];
  return { current: phases[idx], next };
}

// ─── The day ──────────────────────────────────────────────────────────────

export interface Booking27 {
  id: string;
  nine: NineId;
  time: number;
  slot: number;
  players: number;
  name: string;
  holes: 9 | 18;
  state: 'booked' | 'in18' | 'in9' | 'noshow';
  /** An 18-hole group on a rotation's first nine: where and when it turns. */
  turnsTo?: NineId;
  turnAt?: number;
}

export interface Crossover27 {
  /** The receiving nine and its tee time. */
  nine: NineId;
  time: number;
  slot: number;
  players: number;
  fromNine: NineId;
  fromTime: number;
  name: string;
  bookingId: string;
}

export interface Seat27 {
  state: SeatState;
  label?: string;
}

export interface Row27 {
  nine: NineId;
  time: number;
  seats: Seat27[];
  /** Inside a crossover window on this nine: the nine the groups come from. */
  band?: NineId;
  /** On a rotation's first nine: where this tee time's 18s turn. */
  sending?: NineId;
  /** A block or league covers the row. */
  block?: { label: string; kind: 'block' | 'league' };
}

export interface Day27 {
  layout: SheetLayout;
  seed: number;
  setup: TeeSetup;
  windows: RotationWindow[];
  phases: Record<NineId, Phase[]>;
  bookings: Booking27[];
  crossovers: Crossover27[];
  rowsByNine: Record<NineId, Row27[]>;
  /** 18-hole groups that had to play 9 because the receiving tee time was full, per rotation. */
  squeezed: Record<string, number>;
}

const NAMES = [
  'Harrison', 'Garcia', 'Simmons', 'Brooks', 'Allen', 'Wright', 'Reed', 'Foster', 'Sanders', 'Mitchell', 'Diaz', 'Lewis', 'King', 'Phillips', 'Turner',
  'Nguyen', 'Patel', 'Morgan', 'Bennett', 'Hughes', 'Price', 'Ward', 'Coleman', 'Russell', 'Fisher', 'Hayes', 'Ellis', 'Grant', 'Lowe', 'Barker', 'Quinn',
  'Holt', 'Murphy', 'Kerr', 'Vance', 'Ochoa', 'Pruitt', 'Lam', 'Doyle', 'Ruiz',
];
const INITIALS = 'ABCDEFGHJKLMNPRSTW';

/** Mulberry32, as in the review: tiny and seeded. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A busy morning, a lunch dip, an after-work bump. */
function demand(time: number) {
  const h = time / 60;
  if (h < 6.5) return 0.55;
  if (h < 10) return 0.93;
  if (h < 11.5) return 0.82;
  if (h < 14) return 0.55;
  if (h < 16) return 0.62;
  if (h < 18) return 0.78;
  return 0.3;
}

export const blockAt = (nine: NineId, time: number, layout: SheetLayout = LAYOUT_27) => layout.blocks.find((b) => b.nine === nine && time >= b.from && time <= b.to);

const cache = new Map<string, Day27>();

export function buildDay27(setup: TeeSetup = DEFAULT_SETUP, seed = TODAY_SEED, layout: SheetLayout = LAYOUT_27): Day27 {
  const key = `${layout.id}|${seed}|${setupKey(setup)}`;
  const NINES = layout.nines;
  const hit = cache.get(key);
  if (hit) return hit;

  const rand = rng(seed * 7919);
  const bias = WEEK.find((w) => w.seed === seed)?.bias ?? 0;
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
  const windows = rotationWindows(setup, layout);
  const times = Object.fromEntries(NINES.map((n) => [n, teeTimes(setup[n])])) as Record<NineId, number[]>;
  const sendingAt = (nine: NineId, t: number) => windows.find((w) => w.from === nine && t >= w.sendFirst && t <= w.sendLast);
  const bandAt = (nine: NineId, t: number) => windows.find((w) => w.to === nine && t >= w.recvFirst && t <= w.recvLast);

  // Seats already taken on each receiving tee time, as crossovers are placed.
  const taken = new Map<string, number>();
  const bookings: Booking27[] = [];
  const crossovers: Crossover27[] = [];
  const squeezed: Record<string, number> = {};

  // Draw the day in clock order across the nines, so a rotation's crossovers fill its receiving
  // nine in the order the groups tee off.
  const all = NINES.flatMap((n) => times[n].map((t) => ({ nine: n, t }))).sort((a, b) => a.t - b.t || NINES.indexOf(a.nine) - NINES.indexOf(b.nine));
  for (const { nine, t } of all) {
    if (blockAt(nine, t, layout) || bandAt(nine, t)) continue;
    let seat = 0;
    const fill = Math.min(0.98, demand(t) + bias);
    while (seat < 4 && rand() < fill) {
      const players = Math.min(4 - seat, rand() < 0.55 ? 4 : rand() < 0.5 ? 2 : rand() < 0.5 ? 3 : 1);
      const rot = t < layout.nineOnlyFrom ? sendingAt(nine, t) : undefined;
      let holes: 9 | 18 = rot && rand() < 0.85 ? 18 : 9;
      let turnAt: number | undefined;
      if (holes === 18 && rot) {
        turnAt = landingTime(times[rot.to], t + TURN);
        const k = `${rot.to}-${turnAt}`;
        const used = taken.get(k) ?? 0;
        if (turnAt === undefined || used + players > 4) {
          holes = 9;
          turnAt = undefined;
          const w = `${rot.from}-${rot.to}`;
          squeezed[w] = (squeezed[w] ?? 0) + 1;
        }
      }
      const past = t < NOW - 6;
      const state: Booking27['state'] = past
        ? rand() < 0.05
          ? 'noshow'
          : holes === 18
            ? 'in18'
            : 'in9'
        : t < NOW + 20 && rand() < 0.5
          ? holes === 18
            ? 'in18'
            : 'in9'
          : 'booked';
      const b: Booking27 = {
        id: `${nine}-${t}-${seat}`,
        nine,
        time: t,
        slot: seat,
        players,
        name: `${pick(NAMES)}, ${INITIALS[Math.floor(rand() * INITIALS.length)]}.`,
        holes,
        state,
      };
      if (holes === 18 && rot && turnAt !== undefined) {
        b.turnsTo = rot.to;
        b.turnAt = turnAt;
        if (state !== 'noshow') {
          const k = `${rot.to}-${turnAt}`;
          const used = taken.get(k) ?? 0;
          taken.set(k, used + players);
          crossovers.push({ nine: rot.to, time: turnAt, slot: used, players, fromNine: nine, fromTime: t, name: b.name, bookingId: b.id });
        }
      }
      bookings.push(b);
      seat += players;
      if (rand() < 0.25) break;
    }
  }

  const rowsByNine = Object.fromEntries(NINES.map((n) => [n, [] as Row27[]])) as Record<NineId, Row27[]>;
  for (const nine of NINES) {
    for (const t of times[nine]) {
      const seats: Seat27[] = Array.from({ length: 4 }, () => ({ state: 'open' as SeatState }));
      const block = blockAt(nine, t, layout);
      const band = bandAt(nine, t);
      const send = sendingAt(nine, t);
      const row: Row27 = { nine, time: t, seats, band: band?.from, sending: send?.to };
      if (block) {
        seats.forEach((s) => Object.assign(s, { state: block.kind, label: block.label }));
        row.block = { label: block.label, kind: block.kind };
      } else if (band) {
        seats.forEach((s) => Object.assign(s, { state: 'hold', label: isLoop(band) ? 'Held for groups starting their second nine' : `Held for crossovers from ${NINE_NAME[band.from]}` }));
        for (const x of crossovers.filter((x) => x.nine === nine && x.time === t))
          for (let i = 0; i < x.players; i++) seats[x.slot + i] = { state: 'crossover', label: x.fromNine === nine ? `${x.name} · second nine` : `${x.name} · from ${NINE_NAME[x.fromNine]}` };
      } else
        for (const b of bookings.filter((b) => b.nine === nine && b.time === t))
          for (let i = 0; i < b.players; i++) seats[b.slot + i] = { state: b.state, label: b.name };
      rowsByNine[nine].push(row);
    }
  }

  const phases = Object.fromEntries(NINES.map((n) => [n, phasesFor(n, setup, windows, layout.nineOnlyFrom)])) as Record<NineId, Phase[]>;
  const day: Day27 = { layout, seed, setup, windows, phases, bookings, crossovers, rowsByNine, squeezed };
  cache.set(key, day);
  return day;
}

/** The row a time falls in on a nine: the tee time at or just before it. */
export function rowAt27(day: Day27, nine: NineId, time: number): Row27 {
  const rows = day.rowsByNine[nine];
  let best = rows[0];
  for (const r of rows) if (r.time <= time) best = r;
  return best;
}

// ─── Words ────────────────────────────────────────────────────────────────

export function fmt(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** `8:10 AM–12:00 PM`, or `8:10–9:52 AM` when both are in the same half of the day. */
export function fmtRange(a: number, b: number) {
  const fa = fmt(a);
  const fb = fmt(b);
  return fa.slice(-2) === fb.slice(-2) ? `${fa.slice(0, -3)}–${fb}` : `${fa}–${fb}`;
}

/** `10:16–2:00 PM`: a short span for a header, where the morning is obvious. */
export function fmtSpan(a: number, b: number) {
  return `${fmt(a).slice(0, -3)}–${fmt(b)}`;
}

/** The label a nine's header shows for a phase. Plain words, the way staff would say it. */
export function phaseLabel(p: Phase): string {
  switch (p.kind) {
    case 'send':
      return p.other === p.nine ? `18s go round again · until ${fmt(p.last!)}` : `Turning to ${NINE_NAME[p.other!]} · until ${fmt(p.last!)}`;
    case 'receive':
      return p.other === p.nine ? `Second nines · ${fmtSpan(p.start, p.last!)}` : `Crossovers from ${NINE_NAME[p.other!]} · ${fmtSpan(p.start, p.last!)}`;
    case 'nineOnly':
      return `9 holes only from ${fmt(p.start)}`;
    case 'open':
      return 'No rotation · 9 holes';
  }
}

/** The "then" line under it. */
export function nextLabel(p: Phase | undefined): string | undefined {
  if (!p) return undefined;
  switch (p.kind) {
    case 'send':
      return p.other === p.nine ? `Then from ${fmt(p.start)}: 18s go round again` : `Then from ${fmt(p.start)}: 18s turn to ${NINE_NAME[p.other!]}`;
    case 'receive':
      return p.other === p.nine ? `Then from ${fmt(p.start)}: second nines` : `Then from ${fmt(p.start)}: crossovers from ${NINE_NAME[p.other!]}`;
    case 'nineOnly':
      return `Then from ${fmt(p.start)}: 9 holes only`;
    case 'open':
      return `Then from ${fmt(p.start)}: no rotation`;
  }
}
