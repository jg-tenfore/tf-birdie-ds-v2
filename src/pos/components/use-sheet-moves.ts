import { useCallback } from 'react';
import { DEMO_TODAY } from '../data/bookings';
import { formatTimeLabel, toDateStr } from '../data/courses';
import { moneyShort } from '../logic/cart';
import { playerFee } from '../logic/reservation';
import { copyParty, otherNine, placeParties, planMoveTo, type Pick, type Spot } from '../logic/sheet-moves';
import { rateContext } from '../state/rate-context';
import type { PosState } from '../state/pos-store';
import { usePos } from '../state/PosProvider';
import type { Booking } from '../types';

let made = 0;
const newId = (prefix: string) => `${prefix}-${Date.now()}${made++}`;

export const parseDay = (date: string): Date => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const dayLabel = (date: string): string =>
  parseDay(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export const everySeat = (b: Booking): Pick => ({ bookingId: b.id, seats: b.playerStates.map((_, i) => i) });

/** The reservation that is copied or cut, or `null` once it has been deleted. */
export const clipBooking = (s: PosState): Booking | null =>
  s.sheetClip ? (s.bookings.find((b) => b.id === s.sheetClip?.bookingId) ?? null) : null;

const players = (n: number) => `${n} player${n === 1 ? '' : 's'}`;

/**
 * Moving and pasting on the tee sheet — Alt, from the Dec 23 call. One hook behind dragging, Move,
 * paste and Send to back 9, so they all check for room, say what happened and undo the same way.
 */
export function useSheetMoves() {
  const { state, dispatch, toast } = usePos();

  const where = useCallback(
    (from: Booking, to: Spot) =>
      [
        formatTimeLabel(to.timeMin),
        to.date !== from.date && dayLabel(to.date),
        to.course !== from.course && state.courses.find((c) => c.id === to.course)?.name,
      ]
        .filter(Boolean)
        .join(', '),
    [state.courses],
  );

  /** Move the picked players. Returns false, having said so, when they don't fit side by side. */
  const move = (picks: Pick[], to: Spot, prefer?: number): boolean => {
    const course = state.courses.find((c) => c.id === to.course);
    const written = planMoveTo(state.bookings, picks, course, to, () => newId('mv'), prefer);
    const first = state.bookings.find((b) => b.id === picks[0]?.bookingId);
    if (!first) return false;
    const n = picks.reduce((sum, p) => sum + p.seats.length, 0);
    if (!written) {
      toast(
        course?.locked
          ? `${course.name} is locked`
          : `No room for ${n === 1 ? '1 player' : `${n} players together`} at ${formatTimeLabel(to.timeMin)}`,
      );
      return false;
    }
    const whole = picks.length === 1 && picks[0].seats.length === first.players;
    const seat = picks[0].seats.find((i) => !first.playerStates[i]?.paid);
    const moved = written[written.length - picks.length];
    const rates = rateContext(state);
    const was = seat === undefined ? 0 : playerFee(first, seat, rates);
    const now = seat === undefined ? 0 : playerFee(moved, picks[0].seats.indexOf(seat), rates);
    const price = was !== now ? ` · green fee now ${moneyShort(now)}` : '';
    dispatch({
      type: 'moveBookings',
      bookings: written,
      label: `${whole ? first.name : players(n)} moved to ${where(first, to)}${price}`,
    });
    return true;
  };

  /** Put the copied or cut reservation down here. */
  const paste = (to: Spot, prefer?: number): boolean => {
    const b = clipBooking(state);
    if (!b || !state.sheetClip) return false;
    if (state.sheetClip.mode === 'cut') return move([everySeat(b)], to, prefer);
    const course = state.courses.find((c) => c.id === to.course);
    const slots = placeParties(state.bookings, [b.players], course, to, prefer);
    if (!slots) {
      toast(course?.locked ? `${course.name} is locked` : `No room for ${players(b.players)} at ${formatTimeLabel(to.timeMin)}`);
      return false;
    }
    dispatch({
      type: 'moveBookings',
      bookings: [copyParty(b, to, slots[0], newId('cp'))],
      label: `${b.name} copied to ${where(b, to)}`,
    });
    return true;
  };

  return { move, paste };
}

/** Send to the other nine at the same time — `null` when there is no other nine, or no room on it. */
export function nineMove(state: PosState, b: Booking) {
  const other = otherNine(b, state.courses);
  if (!other) return null;
  const to: Spot = { date: b.date, course: other.course.id, timeMin: b.timeMin };
  const others = state.bookings.filter((x) => x.id !== b.id);
  return placeParties(others, [b.players], other.course, to) ? { label: `Send to ${other.label}`, to } : null;
}

export const isToday = (date: string) => date === toDateStr(DEMO_TODAY());
