import { describe, expect, it } from 'vitest';
import { bookingRowKey } from './rates';
import { playerFee, playerName } from './reservation';
import { copyParty, isMovable, otherNine, placeParties, planMoveTo, splitParty, timeRuns } from './sheet-moves';
import { createInitialState, reducer, type PosState } from '../state/pos-store';
import { rateContext } from '../state/rate-context';
import type { Booking, Course } from '../types';

const course = { id: 'c1', name: 'One', slots: 4, visible: true, holes: 'FRONT 9' } as Course;
const back = { ...course, id: 'c2', name: 'Two', holes: 'BACK 9' } as Course;
const seat = (paid = false) => ({ paid, step: -1, noShow: false });
const booking = (over: Partial<Booking> = {}): Booking =>
  ({
    id: 'a', date: '2026-05-21', course: 'c1', timeMin: 912, slot: 0, players: 2, name: 'Cook, R.', phone: '555', conf: 'R-1',
    pay: 'open', status: 'booked', cart: 'cart', price: 26, holes: '9H', playerStates: Array.from({ length: over.players ?? 2 }, () => seat()),
    ...over,
  }) as Booking;
const spot = { date: '2026-05-21', course: 'c1', timeMin: 912 };

describe('placeParties', () => {
  it('uses the slot under the pointer when the party fits there', () => {
    expect(placeParties([], [2], course, spot, 2)).toEqual([2]);
    expect(placeParties([], [2], course, spot, 3)).toEqual([2]);
  });
  it('never straddles another party', () => {
    expect(placeParties([booking({ slot: 1, players: 1 })], [3], course, spot)).toBeNull();
    expect(placeParties([booking({ slot: 1, players: 1 })], [2], course, spot, 0)).toEqual([2]);
  });
  it('fits several parties or none', () => {
    expect(placeParties([], [1, 3], course, spot)?.slice().sort()).toEqual([0, 1].map((n) => (n ? 3 : 0)));
    expect(placeParties([], [2, 3], course, spot)).toBeNull();
  });
  it('refuses a locked course', () => {
    expect(placeParties([], [1], { ...course, locked: true }, spot)).toBeNull();
  });
});

describe('splitParty', () => {
  const b = booking({
    players: 3, playerStates: [seat(true), seat(), seat()], pay: 'open',
    guests: [{ name: 'Cook, R.' }, { name: 'Diaz, M.' }, { name: '' }] as Booking['guests'], playerNotes: { 2: 'Late' },
  });
  it('keeps the original with whoever stays', () => {
    const { stay, go } = splitParty(b, [1], 'new');
    expect(stay).toMatchObject({ id: 'a', name: 'Cook, R.', players: 2, playerNotes: { 1: 'Late' } });
    expect(go).toMatchObject({ id: 'new', name: 'Diaz, M.', players: 1, phone: '' });
  });
  it('gives the lead to the next player when the booker leaves', () => {
    const { stay, go } = splitParty(b, [0, 1], 'new');
    expect(stay?.name).toBe('Guest of Cook, R.');
    expect(go).toMatchObject({ name: 'Cook, R.', phone: '555' });
    expect(playerName(go, 1)).toBe('Diaz, M.');
  });
  it('works out paid for each side', () => {
    const { stay, go } = splitParty(b, [1, 2], 'new');
    expect(stay?.pay).toBe('paid');
    expect(go.pay).toBe('open');
  });
  it('moves the reservation itself when everyone goes', () => {
    expect(splitParty(b, [0, 1, 2], 'new')).toEqual({ stay: null, go: b });
  });
});

describe('planMoveTo', () => {
  it('moves to another day and keeps the id', () => {
    const [b] = planMoveTo([booking()], [{ bookingId: 'a', seats: [0, 1] }], course, { ...spot, date: '2026-05-23' }, () => 'x')!;
    expect(b).toMatchObject({ id: 'a', date: '2026-05-23' });
  });
  it('can move along its own row', () => {
    const [b] = planMoveTo([booking()], [{ bookingId: 'a', seats: [0, 1] }], course, spot, () => 'x', 2)!;
    expect(b.slot).toBe(2);
  });
  it('writes both halves of a split, with its own confirmation number', () => {
    const out = planMoveTo([booking()], [{ bookingId: 'a', seats: [1] }], back, { ...spot, course: 'c2' }, () => 'x')!;
    expect(out.map((b) => [b.id, b.course, b.players, b.conf])).toEqual([['a', 'c1', 1, 'R-1'], ['x', 'c2', 1, 'R-1-2']]);
  });
  it('is null when there is no room', () => {
    expect(planMoveTo([booking(), booking({ id: 'full', course: 'c2', players: 3 })], [{ bookingId: 'a', seats: [0, 1] }], back, { ...spot, course: 'c2' }, () => 'x')).toBeNull();
  });
});

it('copies as a new, unpaid reservation nobody has checked in to', () => {
  const c = copyParty(booking({ pay: 'paid', playerStates: [{ ...seat(true), step: 1, holes: 18 }, seat(true)] }), { ...spot, timeMin: 920 }, 1, 'cp-12345');
  expect(c).toMatchObject({ id: 'cp-12345', conf: 'R-2345', pay: 'open', timeMin: 920, slot: 1 });
  expect(c.playerStates[0]).toMatchObject({ paid: false, holes: 18 });
  expect(c.playerStates[0].step).toBeLessThan(0);
});

it('finds the other nine only on a front and back 9', () => {
  expect(otherNine(booking(), [course, back])).toMatchObject({ label: 'back 9' });
  expect(otherNine(booking({ course: 'c2' }), [course, back])).toMatchObject({ label: 'front 9' });
  expect(otherNine(booking(), [course])).toBeNull();
});

it('leaves blocks and leagues where they are', () => {
  expect([booking(), booking({ pay: 'block' }), booking({ pay: 'event' })].map(isMovable)).toEqual([true, false, false]);
});

it('splits picked times into unbroken runs', () => {
  expect(timeRuns([960, 912, 920])).toEqual([[912, 920], [960]]);
});

// ─── In the store ───────────────────────────────────────────────────────────

const alt = (s: PosState = createInitialState({ venueId: 'eighteen' })) => reducer(s, { type: 'setRowPriceWins', on: true });
const today = (s: PosState) => s.bookings.filter((b) => b.date === '2026-05-21' && isMovable(b) && b.price > 0 && b.status !== 'member');
const fee = (s: PosState, id: string, i = 0) => playerFee(s.bookings.find((b) => b.id === id)!, i, rateContext(s));

describe('moving in the store', () => {
  it('undo puts back exactly what was there', () => {
    const s = alt();
    const b = today(s)[0];
    const moved = reducer(s, { type: 'moveBookings', label: 'x', bookings: [{ ...b, timeMin: 1000 }, copyParty(b, spot, 0, 'cp-1')] });
    expect(moved.bookings).toHaveLength(s.bookings.length + 1);
    expect(reducer(moved, { type: 'undoMove' }).bookings).toEqual(s.bookings);
  });
  it('drops the undo once a booking changes, so a payment can’t be undone with the move', () => {
    const s = alt();
    const b = today(s)[0];
    const moved = reducer(s, { type: 'moveBookings', label: 'x', bookings: [{ ...b, timeMin: 1000 }] });
    expect(moved.sheetUndo).not.toBeNull();
    expect(reducer(moved, { type: 'patchBooking', bookingId: b.id, patch: { pay: 'paid' } }).sheetUndo).toBeNull();
  });
});

describe('row prices', () => {
  const set = (s: PosState, b: Booking, price: { fee?: number | null; fee9?: number | null } | null) =>
    reducer(s, { type: 'setTimePrice', key: bookingRowKey(b), price });

  it('charges an unpaid public player the row’s price, by length', () => {
    let s = alt();
    const b = { ...today(s)[0], id: 'zz', timeMin: 1000, holes: '9H' as const, price: 26, playerStates: [seat(), { ...seat(), holes: 18 as const }], players: 2, phone: '', guests: undefined };
    s = set({ ...s, bookings: [...s.bookings, b] }, b, { fee: 45, fee9: 28 });
    expect([fee(s, 'zz', 0), fee(s, 'zz', 1)]).toEqual([28, 45]);
  });
  it('keeps what a paid player paid when the price changes or they move', () => {
    let s = alt();
    const b = { ...today(s)[0], id: 'zz', timeMin: 1000, holes: '9H' as const, price: 26, playerStates: [seat(true), seat()], players: 2, phone: '', guests: undefined };
    s = set({ ...s, bookings: [...s.bookings, b] }, b, { fee: 45, fee9: 28 });
    expect([fee(s, 'zz', 0), fee(s, 'zz', 1)]).toEqual([26, 28]);
    const row = s.bookings.find((x) => x.id === 'zz')!;
    s = reducer(s, { type: 'moveBookings', label: 'x', bookings: [{ ...row, timeMin: 912 }] });
    expect([fee(s, 'zz', 0), fee(s, 'zz', 1)]).toEqual([26, 28]);
  });
  it('brings the dynamic price back when a staff price is removed', () => {
    const b = booking();
    const s = set(set(alt(), b, { fee: 60, fee9: 40 }), b, null);
    expect(s.timePrices[bookingRowKey(b)]).toMatchObject({ dynamic: true, fee: 45, fee9: 28 });
  });
  it('changes nothing in the current Birdie', () => {
    const s = createInitialState({ venueId: 'eighteen' });
    expect(s.timePrices).toEqual({});
    const b = today(s)[0];
    expect(fee(set(s, b, { fee: 99 }), b.id)).toBe(fee(s, b.id));
  });
});
