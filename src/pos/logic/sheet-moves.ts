import { ROUND_STEP } from '../data/config';
import { TIMES } from '../data/courses';
import type { Booking, Course, PlayerState } from '../types';
import { runsAt } from './bookings';
import type { RateContext } from './rates';
import { playerFee, playerName } from './reservation';

/**
 * Moving reservations around the tee sheet — Alt, from the Dec 23 call.
 *
 * Dragging, Move, cut and paste, copy, and Send to back 9 all end in the same question: does this
 * party fit there, side by side? They share these functions so they can't answer it differently.
 */

export interface Spot {
  /** `YYYY-MM-DD`. */
  date: string;
  course: string;
  timeMin: number;
}

/** A reservation staff can move. Blocks and leagues have their own dialogs. */
export const isMovable = (b: Booking): boolean => b.pay !== 'block' && b.pay !== 'event' && !b.groupEvent;

/**
 * A starting slot for each party, or `null` when they don't all fit.
 *
 * A party never straddles another one. `prefer` is the slot the pointer is over: used when the
 * party fits there, else the smallest opening that holds it, so big openings stay whole.
 */
export function placeParties(
  bookings: Booking[],
  sizes: number[],
  course: Course | undefined,
  spot: Spot,
  prefer?: number,
): number[] | null {
  if (!course || course.locked || !sizes.length) return null;
  const taken = bookings.filter((b) => b.date === spot.date && b.course === spot.course && b.timeMin === spot.timeMin);
  const slots: number[] = [];
  const order = sizes.map((size, i) => ({ size, i })).sort((a, b) => b.size - a.size);
  for (const { size, i } of order) {
    const runs = [...runsAt(taken, course, spot.timeMin).values()].filter((r) => r.nth === 1 && r.size >= size);
    const under = prefer === undefined ? undefined : runs.find((r) => prefer >= r.start && prefer < r.start + r.size);
    const run = under ?? runs.sort((a, b) => a.size - b.size)[0];
    if (!run) return null;
    const slot = under && prefer !== undefined ? Math.min(prefer, run.start + run.size - size) : run.start;
    slots[i] = slot;
    taken.push({ id: `placed-${i}`, course: spot.course, timeMin: spot.timeMin, slot, players: size } as Booking);
  }
  return slots;
}

const payFor = (b: Booking, states: PlayerState[]): Booking['pay'] =>
  b.pay !== 'paid' && b.pay !== 'open' ? b.pay : states.length > 0 && states.every((p) => p.paid) ? 'paid' : 'open';

/** The booking with only these seats left in it, the first of them the booker. */
function withSeats(b: Booking, seats: number[]): Booking {
  const states = seats.map((i) => b.playerStates[i]);
  const lead = seats[0];
  // A guest nobody named can't lead a reservation as "Guest 2", so they are the booker's guest.
  const leadName = lead === 0 || b.guests?.[lead]?.name ? playerName(b, lead) : `Guest of ${b.name}`;
  const named = seats.map((i, at) => ({ ...b.guests?.[i], name: at === 0 ? leadName : (b.guests?.[i]?.name ?? '') }));
  const notes = Object.fromEntries(seats.flatMap((i, at) => (b.playerNotes?.[i] ? [[at, b.playerNotes[i]]] : [])));
  return {
    ...b,
    name: leadName,
    phone: lead === 0 ? b.phone : (b.guests?.[lead]?.phone ?? ''),
    players: seats.length,
    playerStates: states,
    guests: named,
    playerNotes: notes,
    pay: payFor(b, states),
  };
}

/** Take some players out of a reservation. `stay` keeps its id; `go` is a new reservation. */
export function splitParty(b: Booking, seats: number[], newId: string): { stay: Booking | null; go: Booking } {
  const leaving = b.playerStates.map((_, i) => i).filter((i) => seats.includes(i));
  const staying = b.playerStates.map((_, i) => i).filter((i) => !seats.includes(i));
  if (!staying.length) return { stay: null, go: b };
  return {
    stay: withSeats(b, staying),
    // The payment stays with the original reservation, where its order number points.
    go: { ...withSeats(b, leaving), id: newId, paymentRecord: undefined },
  };
}

export interface Pick {
  bookingId: string;
  seats: number[];
}

/**
 * The bookings a move writes, or `null` when the players don't fit there.
 *
 * Seats picked from a reservation leave it as their own reservation; picking everyone moves the
 * reservation itself, so its id, order and history go with it.
 */
export function planMoveTo(
  bookings: Booking[],
  picks: Pick[],
  course: Course | undefined,
  to: Spot,
  newId: (bookingId: string) => string,
  prefer?: number,
): Booking[] | null {
  const parts = picks.flatMap((p) => {
    const b = bookings.find((x) => x.id === p.bookingId);
    return b && p.seats.length ? [splitParty(b, p.seats, newId(b.id))] : [];
  });
  if (!parts.length) return null;
  const stays = new Map(parts.flatMap((p) => (p.stay ? [[p.stay.id, p.stay] as const] : [])));
  const gone = new Set(parts.filter((p) => !p.stay).map((p) => p.go.id));
  const after = bookings.filter((b) => !gone.has(b.id)).map((b) => stays.get(b.id) ?? b);
  for (const p of parts) {
    if (!p.stay) continue;
    let n = 2;
    while (bookings.some((b) => b.conf === `${p.stay!.conf}-${n}`)) n++;
    p.go = { ...p.go, conf: `${p.stay.conf}-${n}` };
  }
  const slots = placeParties(after, parts.map((p) => p.go.players), course, to, prefer);
  if (!slots) return null;
  return [...stays.values(), ...parts.map((p, i) => ({ ...p.go, date: to.date, course: to.course, timeMin: to.timeMin, slot: slots[i] }))];
}

/** The same people and choices as a new, unpaid reservation. */
export function copyParty(b: Booking, to: Spot, slot: number, id: string): Booking {
  return {
    ...b,
    ...to,
    id,
    slot,
    conf: `R-${id.replace(/\D/g, '').slice(-4).padStart(4, '0')}`,
    pay: 'open',
    status: b.status === 'walkin' ? 'booked' : b.status,
    playerStates: b.playerStates.map(({ holes, transport, rateId, transportRateId, fee }) => ({
      paid: false,
      step: ROUND_STEP.notArrived,
      noShow: false,
      holes,
      transport,
      rateId,
      transportRateId,
      // The rate it was booked on, such as Replay. A fee adjusted for one player isn't copied.
      ...(fee !== undefined && fee === b.price && { fee }),
    })),
    groupId: undefined,
    groupMeta: undefined,
    activityLog: undefined,
    financialActions: undefined,
    paymentRecord: undefined,
    cartNum: undefined,
    keyNum: undefined,
  };
}

/** The other nine of an 18-hole course, or `null` where the nines are separate courses. */
export function otherNine(b: Booking, courses: Course[]): { course: Course; label: 'back 9' | 'front 9' } | null {
  const front = courses.find((c) => c.visible && c.holes === 'FRONT 9');
  const back = courses.find((c) => c.visible && c.holes === 'BACK 9');
  if (!front || !back) return null;
  if (b.course === front.id) return { course: back, label: 'back 9' };
  return b.course === back.id ? { course: front, label: 'front 9' } : null;
}

/**
 * Keep what a paid player paid when their row's price changes, by a move or a new price.
 *
 * An unpaid player takes the new price; a paid one already has a receipt for the old one.
 */
export function keepPaidFees(before: Booking, after: Booking, ratesBefore: RateContext, ratesAfter: RateContext): Booking {
  const states = after.playerStates.map((p, i) => {
    if (!p.paid || p.fee != null || p.paidFee != null) return p;
    // Only a whole reservation keeps its seat numbers; a split one is matched by its state.
    const was = before.playerStates.indexOf(p);
    if (was < 0) return p;
    const paid = playerFee(before, was, ratesBefore);
    return playerFee(after, i, ratesAfter) === paid ? p : { ...p, paidFee: paid };
  });
  return states.some((p, i) => p !== after.playerStates[i]) ? { ...after, playerStates: states } : after;
}

/** Tee times split into unbroken runs: 3:12, 3:20 and 4:00 are two. */
export function timeRuns(times: number[]): number[][] {
  const at = (t: number) => TIMES.findIndex((x) => x.totalMin === t);
  const runs: number[][] = [];
  for (const t of [...times].sort((a, b) => a - b)) {
    const last = runs[runs.length - 1];
    if (last && at(t) === at(last[last.length - 1]) + 1) last.push(t);
    else runs.push([t]);
  }
  return runs;
}
