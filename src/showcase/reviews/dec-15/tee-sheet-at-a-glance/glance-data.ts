/**
 * Reviews › Dec 15 › Tee sheet at a glance: one invented day at a 27-hole club with a short
 * course, built for the three right-rail proposals.
 *
 * The shape follows what the client walked us through on Dec 8: three nines run as two
 * overlapping 18-hole rotations, every 18-hole group on a rotation's first nine is held a seat on
 * its second nine 2 h 08 later (the crossover), blocks keep staff and online golfers out of a
 * window, and after 3 PM the nines are 9 holes only so nobody books a round they can't finish.
 * The short course runs on 10-minute times from 9 AM.
 *
 * Every name and number here is invented. The generator is seeded, so a given day always draws
 * the same sheet (the stories and their tests depend on that).
 */

export type CourseId = 'ponds' | 'valley' | 'rolling' | 'short';

export interface GlanceCourse {
  id: CourseId;
  name: string;
  /** Three-letter label for the narrow heat-map columns. */
  abbr: string;
  holes: string;
  /** Minutes between tee times. */
  interval: number;
  first: number;
  last: number;
  /** The course's own accent: headers, and the tint of crossover cells coming off it. */
  accent: string;
}

export const COURSES: GlanceCourse[] = [
  { id: 'ponds', name: 'Ponds', abbr: 'PON', holes: '9 HOLES', interval: 8, first: 6 * 60, last: 18 * 60 + 56, accent: '#0e7490' },
  { id: 'valley', name: 'Valley', abbr: 'VAL', holes: '9 HOLES', interval: 8, first: 6 * 60, last: 18 * 60 + 56, accent: '#b45309' },
  { id: 'rolling', name: 'Rolling', abbr: 'ROL', holes: '9 HOLES', interval: 8, first: 6 * 60, last: 18 * 60 + 56, accent: '#be123c' },
  { id: 'short', name: 'Short course', abbr: 'PAR 3', holes: 'PAR 3 · 9 HOLES', interval: 10, first: 9 * 60, last: 18 * 60 + 50, accent: '#475569' },
];
export const NINES = COURSES.filter((c) => c.id !== 'short');
export const courseById = (id: CourseId) => COURSES.find((c) => c.id === id)!;

/** The day the rail can draw: 6:00 AM to 7:00 PM. */
export const DAY_START = 6 * 60;
export const DAY_END = 19 * 60;
/** Pace of play from the first tee of a rotation to its second nine. */
export const TURN = 128;
/** After this, the nines are 9 holes only. */
export const NINE_ONLY_FROM = 15 * 60;
/** "Now" on the sheet: the day is under way. */
export const NOW = 13 * 60 + 12;

export interface Rotation {
  from: CourseId;
  to: CourseId;
  /** First and last tee time on `from` that turns to `to`. */
  start: number;
  end: number;
}

/** Two overlapping rotations, the client's normal weekend setup. */
export const ROTATIONS: Rotation[] = [
  { from: 'ponds', to: 'valley', start: 6 * 60, end: 9 * 60 + 52 },
  { from: 'rolling', to: 'ponds', start: 8 * 60, end: 11 * 60 + 52 },
];

export type SeatState = 'open' | 'booked' | 'in18' | 'in9' | 'noshow' | 'league' | 'block' | 'crossover' | 'hold';

export interface Booking {
  id: string;
  course: CourseId;
  time: number;
  slot: number;
  players: number;
  name: string;
  holes: 9 | 18;
  state: 'booked' | 'in18' | 'in9' | 'noshow' | 'league';
  /** Where an 18-hole group on a rotation's first nine turns. */
  turnsTo?: CourseId;
}

export interface Block {
  course: CourseId;
  from: number;
  to: number;
  label: string;
  kind: 'block' | 'league';
}

export interface Crossover {
  course: CourseId;
  time: number;
  slot: number;
  players: number;
  fromCourse: CourseId;
  name: string;
}

export interface Seat {
  state: SeatState;
  /** What fills it, for labels and tests. */
  label?: string;
}

export interface Row {
  course: CourseId;
  time: number;
  seats: Seat[];
  /** The row sits inside a crossover band on this course. */
  band?: CourseId;
}

export interface Day {
  seed: number;
  label: string;
  bookings: Booking[];
  blocks: Block[];
  crossovers: Crossover[];
  /** Every tee time on every course, with its four seats resolved. */
  rows: Row[];
  rowsByCourse: Record<CourseId, Row[]>;
}

const NAMES = [
  'Harrison', 'Garcia', 'Simmons', 'Brooks', 'Allen', 'Wright', 'Reed', 'Foster', 'Sanders', 'Mitchell', 'Diaz', 'Lewis', 'King', 'Phillips', 'Turner',
  'Nguyen', 'Patel', 'Morgan', 'Bennett', 'Hughes', 'Price', 'Ward', 'Coleman', 'Russell', 'Fisher', 'Hayes', 'Ellis', 'Grant', 'Lowe', 'Barker', 'Quinn',
  'Holt', 'Murphy', 'Kerr', 'Vance', 'Ochoa', 'Pruitt', 'Lam', 'Doyle', 'Ruiz',
];
const INITIALS = 'ABCDEFGHJKLMNPRSTW';

/** Mulberry32: tiny, seeded, good enough to draw a believable sheet. */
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

/** How full a tee time tends to be at this hour: a busy morning, a lunch dip, an after-work bump. */
function demand(time: number, course: CourseId) {
  const h = time / 60;
  let d: number;
  if (h < 6.5) d = 0.55;
  else if (h < 10) d = 0.93;
  else if (h < 11.5) d = 0.82;
  else if (h < 14) d = 0.55;
  else if (h < 16) d = 0.62;
  else if (h < 18) d = 0.78;
  else d = 0.3;
  if (course === 'short') d = h < 15 ? 0.45 : 0.7;
  return d;
}

export const rotationFrom = (course: CourseId, time: number) => ROTATIONS.find((r) => r.from === course && time >= r.start && time <= r.end);
export const bandOn = (course: CourseId, time: number) => ROTATIONS.find((r) => r.to === course && time >= r.start + TURN && time <= r.end + TURN);

export function timesFor(c: GlanceCourse): number[] {
  const out: number[] = [];
  for (let t = c.first; t <= c.last; t += c.interval) out.push(t);
  return out;
}

export const BLOCKS: Block[] = [
  { course: 'rolling', from: 6 * 60, to: 6 * 60 + 48, label: 'Maintenance · greens', kind: 'block' },
  { course: 'valley', from: 13 * 60 + 4, to: 13 * 60 + 52, label: 'Outing · Lakeside Realty', kind: 'block' },
  { course: 'rolling', from: 16 * 60, to: 17 * 60 + 28, label: 'Tuesday men’s league', kind: 'league' },
  { course: 'short', from: 9 * 60, to: 9 * 60 + 50, label: 'Junior clinic', kind: 'block' },
];

/** The seven days on the week strip, Sunday first: each its own seed and level of busy. */
export const WEEK = [
  { seed: 11, label: 'Sun', date: 'May 17', bias: 0.04 },
  { seed: 12, label: 'Mon', date: 'May 18', bias: -0.22 },
  { seed: 13, label: 'Tue', date: 'May 19', bias: -0.12 },
  { seed: 14, label: 'Wed', date: 'May 20', bias: -0.08 },
  { seed: 15, label: 'Thu', date: 'May 21', bias: 0 },
  { seed: 16, label: 'Fri', date: 'May 22', bias: 0.03 },
  { seed: 17, label: 'Sat', date: 'May 23', bias: 0.06 },
];
export const TODAY_SEED = 15;

const cache = new Map<number, Day>();

export function buildDay(seed = TODAY_SEED): Day {
  const hit = cache.get(seed);
  if (hit) return hit;
  const rand = rng(seed * 7919);
  const bias = WEEK.find((w) => w.seed === seed)?.bias ?? 0;
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const bookings: Booking[] = [];

  for (const c of COURSES) {
    for (const t of timesFor(c)) {
      if (BLOCKS.some((b) => b.course === c.id && t >= b.from && t <= b.to)) continue;
      // Rows in a crossover band are held for the groups turning onto this nine.
      if (bandOn(c.id, t)) continue;
      let seat = 0;
      const fill = Math.min(0.98, demand(t, c.id) + bias);
      while (seat < 4 && rand() < fill) {
        const players = Math.min(4 - seat, rand() < 0.55 ? 4 : rand() < 0.5 ? 2 : rand() < 0.5 ? 3 : 1);
        const rot = rotationFrom(c.id, t);
        const holes: 9 | 18 = c.id === 'short' || t >= NINE_ONLY_FROM ? 9 : rot ? (rand() < 0.85 ? 18 : 9) : rand() < 0.35 ? 18 : 9;
        const past = t < NOW - 6;
        const state: Booking['state'] = past ? (rand() < 0.05 ? 'noshow' : holes === 18 ? 'in18' : 'in9') : t < NOW + 20 && rand() < 0.5 ? (holes === 18 ? 'in18' : 'in9') : 'booked';
        bookings.push({
          id: `${c.id}-${t}-${seat}`,
          course: c.id,
          time: t,
          slot: seat,
          players,
          name: `${pick(NAMES)}, ${INITIALS[Math.floor(rand() * INITIALS.length)]}.`,
          holes,
          state,
          turnsTo: holes === 18 && rot ? rot.to : undefined,
        });
        seat += players;
        if (rand() < 0.25) break;
      }
    }
  }

  // Every 18-hole group on a rotation's first nine holds the same seats on its second nine.
  const crossovers: Crossover[] = bookings
    .filter((b) => b.turnsTo && b.state !== 'noshow')
    .map((b) => ({ course: b.turnsTo!, time: b.time + TURN, slot: b.slot, players: b.players, fromCourse: b.course, name: b.name }));

  const rows: Row[] = [];
  const rowsByCourse = { ponds: [], valley: [], rolling: [], short: [] } as Record<CourseId, Row[]>;
  for (const c of COURSES) {
    for (const t of timesFor(c)) {
      const seats: Seat[] = Array.from({ length: 4 }, () => ({ state: 'open' }));
      const block = BLOCKS.find((b) => b.course === c.id && t >= b.from && t <= b.to);
      const band = bandOn(c.id, t);
      if (block) seats.forEach((s) => Object.assign(s, { state: block.kind, label: block.label }));
      else if (band) {
        seats.forEach((s) => Object.assign(s, { state: 'hold', label: `Crossover hold from ${courseById(band.from).name}` }));
        for (const x of crossovers.filter((x) => x.course === c.id && x.time === t))
          for (let i = 0; i < x.players; i++) seats[x.slot + i] = { state: 'crossover', label: `${x.name} · crossover from ${courseById(x.fromCourse).name}` };
      } else
        for (const b of bookings.filter((b) => b.course === c.id && b.time === t))
          for (let i = 0; i < b.players; i++) seats[b.slot + i] = { state: b.state, label: b.name };
      const row: Row = { course: c.id, time: t, seats, band: band?.from };
      rows.push(row);
      rowsByCourse[c.id].push(row);
    }
  }

  const day: Day = { seed, label: WEEK.find((w) => w.seed === seed)?.date ?? '', bookings, blocks: BLOCKS, crossovers, rows, rowsByCourse };
  cache.set(seed, day);
  return day;
}

/** Seats taken out of the seats that could be sold. Blocks and crossover holds can't be sold, so they're left out. */
export function bookedShare(rows: Row[]) {
  let sold = 0;
  let sellable = 0;
  for (const r of rows)
    for (const s of r.seats) {
      if (s.state === 'block' || s.state === 'hold') continue;
      sellable++;
      if (s.state !== 'open') sold++;
    }
  return sellable ? sold / sellable : 0;
}

export const openSeats = (r: Row) => r.seats.filter((s) => s.state === 'open').length;
export const heldSeats = (r: Row) => r.seats.filter((s) => s.state === 'hold').length;

export function fmtTime(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const ap = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ap}`;
}

export function fmtHour(min: number) {
  const h = Math.floor(min / 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** The row a time lands on for a course (the tee time at or just before it). */
export function rowAt(day: Day, course: CourseId, time: number): Row | undefined {
  const rows = day.rowsByCourse[course];
  let best: Row | undefined;
  for (const r of rows) if (r.time <= time) best = r;
  return best ?? rows[0];
}

/** Seat colors. `birdie` is one green ramp (darker = further along); `familiar` is the client's current key. */
export type Palette = 'birdie' | 'familiar';

export function seatColor(state: SeatState, palette: Palette, fromAccent?: string): string {
  const fam = palette === 'familiar';
  switch (state) {
    case 'open':
      return '#ffffff';
    case 'booked':
      return fam ? '#8b5cf6' : '#a7dcb9';
    case 'in9':
      return fam ? '#22c55e' : '#4fb874';
    case 'in18':
      return fam ? '#facc15' : '#0f6b33';
    case 'noshow':
      return fam ? '#ffffff' : '#ffffff';
    case 'league':
      return fam ? '#86efac' : '#7c3aed';
    case 'block':
      return fam ? '#93c5fd' : '#64748b';
    case 'crossover':
      return fromAccent ?? '#334155';
    case 'hold':
      return fromAccent ? `${fromAccent}38` : '#e2e8f0';
  }
}

export const KEY: { state: SeatState; label: string }[] = [
  { state: 'open', label: 'Open' },
  { state: 'booked', label: 'Booked, not checked in' },
  { state: 'in9', label: 'Checked in · 9 holes' },
  { state: 'in18', label: 'Checked in · 18 holes' },
  { state: 'noshow', label: 'No-show' },
  { state: 'league', label: 'League' },
  { state: 'block', label: 'Blocked' },
  { state: 'crossover', label: 'Crossover (turning group)' },
  { state: 'hold', label: 'Crossover hold, staff only' },
];
