import { describe, expect, it } from 'vitest';
import { DEMO_TODAY } from '../data/bookings';
import { toDateStr } from '../data/courses';
import { ALL_GOLFERS } from '../data/golfers';
import { venueBookings } from '../data/venues';
import { missingDemoDay } from './demo-days';
import { createInitialState, reducer } from './pos-store';
import type { Modal, PosState } from './pos-store';
import { demoBookings } from './scenarios';
import { seatRecord } from '../logic/seat-pricing';
import { hashToState, isNavigation, stateToHash, withPageNames } from './url-state';

/**
 * The deep-link codec.
 *
 * The property that matters is the round trip: encoding a state and decoding it must give
 * back a state that produces the *same link*. If that holds, a shared URL reopens the screen
 * it was copied from — which is the whole feature.
 */

/** Build a state, encode it, decode it, and re-encode. Round-trips iff the two hashes match. */
function roundTrip(overrides: Partial<PosState>): { first: string; second: string } {
  const state = createInitialState(overrides);
  const first = stateToHash(state);
  const decoded = createInitialState(hashToState(first));
  return { first, second: stateToHash(decoded) };
}

const expectStable = (overrides: Partial<PosState>) => {
  const { first, second } = roundTrip(overrides);
  expect(second, `round trip changed the link: ${first} -> ${second}`).toBe(first);
};

describe('screens', () => {
  it('encodes the register as the default, with no query noise', () => {
    expect(stateToHash(createInitialState())).toBe('#/register');
  });

  it('puts an open category in the path', () => {
    expect(stateToHash(createInitialState({ currentCategory: 'GOLF BALLS' }))).toBe(
      '#/register/GOLF%20BALLS',
    );
  });

  it('distinguishes the two tee-sheet modes by path', () => {
    const cal = createInitialState({ view: 'tee', leftPanelCollapsed: true });
    const list = createInitialState({ view: 'tee', teeSheetMode: 'list', leftPanelCollapsed: true });
    expect(stateToHash(cal)).toBe('#/tee-sheet');
    expect(stateToHash(list)).toBe('#/tee-sheet/list');
  });

  it.each([
    ['register', {}],
    ['register with a category', { currentCategory: 'RENTALS' }],
    ['tee sheet', { view: 'tee' as const, leftPanelCollapsed: true }],
    ['tee sheet list', { view: 'tee' as const, teeSheetMode: 'list' as const, leftPanelCollapsed: true }],
    ['tee sheet with the panel open', { view: 'tee' as const, leftPanelCollapsed: false }],
    ['register with the panel collapsed', { leftPanelCollapsed: true }],
  ])('round-trips %s', (_label, overrides) => expectStable(overrides));
});

describe('day and band', () => {
  it('omits the date when it is the demo day', () => {
    expect(stateToHash(createInitialState())).not.toContain('date=');
  });

  it('encodes and restores another day', () => {
    const date = new Date(2026, 4, 23);
    const hash = stateToHash(createInitialState({ view: 'tee', leftPanelCollapsed: true, currentDate: date }));
    expect(hash).toContain('date=2026-05-23');
    expect(toDateStr(hashToState(hash).currentDate!)).toBe('2026-05-23');
  });

  it('round-trips each time band', () => {
    for (const shift of ['early', 'peak', 'twilight'] as const) {
      expectStable({ view: 'tee', leftPanelCollapsed: true, shift });
    }
  });

  it('ignores a bogus date rather than throwing', () => {
    const patch = hashToState('#/tee-sheet?date=not-a-date');
    expect(patch.currentDate).toBeUndefined();
  });
});

describe('the order', () => {
  it('restores a loaded booking, cart and all', () => {
    const booking = demoBookings().find((b) => b.date === toDateStr(DEMO_TODAY()) && b.players === 4)!;
    const hash = stateToHash(createInitialState({ selectedBookingId: booking.id, cart: [] }));
    expect(hash).toContain(`booking=${booking.id}`);

    const patch = hashToState(hash);
    expect(patch.selectedBookingId).toBe(booking.id);
    // A link that named a booking but restored an empty cart would look like the screen
    // and behave like nothing — the cart has to come back with it.
    expect(patch.cart?.length).toBeGreaterThan(0);
  });

  it('names a cart scenario rather than serializing line items', () => {
    const hash = stateToHash(
      createInitialState({ orderScenario: 'walkin', cart: [{ name: 'x', price: 1, qty: 1 }] }),
    );
    expect(hash).toContain('order=walkin');

    const patch = hashToState(hash);
    expect(patch.cart?.some((i) => i.isCheckIn)).toBe(true);
    expect(patch.orderScenario).toBe('walkin');
  });

  it('drops a booking id that no longer exists', () => {
    const patch = hashToState('#/register?booking=does-not-exist');
    expect(patch.selectedBookingId).toBeUndefined();
    expect(patch.cart).toBeUndefined();
  });

  it('ignores an unknown scenario name', () => {
    expect(hashToState('#/register?order=nonsense').orderScenario).toBeUndefined();
  });
});

describe('modals', () => {
  const cases: Array<[string, Modal]> = [
    ['checkout', { kind: 'checkout' }],
    ['payment reader', { kind: 'paymentReader', method: 'card' }],
    ['payment reader with a tip', { kind: 'paymentReader', method: 'card', tip: 12.5 }],
    ['booking detail', { kind: 'bookingDetail', bookingId: 'p01', tab: 2 }],
    ['tee picker', { kind: 'teePicker', is18H: true }],
    ['reserve confirm', { kind: 'reserveConfirm', payMode: 'now' }],
    ['member lookup', { kind: 'memberLookup', itemName: 'Senior Member 18 Holes', requiredType: 'senior' }],
    ['golfer search (primary)', { kind: 'golferSearch', target: 'primary' }],
    ['golfer search (a seat)', { kind: 'golferSearch', target: { itemIdx: 0, playerIdx: 2 } }],
    ['guest detail', { kind: 'guestDetail', guestIndex: 2 }],
    ['new customer', { kind: 'newCustomer' }],
    ['walk-in', { kind: 'walkIn' }],
    ['open item', { kind: 'openItem' }],
    ['player modifiers', { kind: 'playerModifier', itemIdx: 0, playerIdx: 1 }],
    ['new booking', { kind: 'newBooking', courseId: 'ponds', timeMin: 520, startSlot: 2 }],
    ['action panel', { kind: 'actionPanel', action: 'refund' }],
    ['block time', { kind: 'blockTime', timeMin: 552, editing: true }],
    ['time note', { kind: 'timeNote', timeMin: 552 }],
    ['time price', { kind: 'timePrice', timeMin: 552 }],
    ['time rates', { kind: 'timeRates', timeMin: 552 }],
    ['league', { kind: 'league', timeMin: 480, editGroupId: 'grp-1' }],
    ['move players', { kind: 'movePlayers', timeMin: 552 }],
    ['course time settings', { kind: 'courseTimeSettings', courseId: 'valley' }],
    ['course rates', { kind: 'courseRates', courseId: 'ponds' }],
    ['tee sheet search', { kind: 'teeSheetSearch' }],
  ];

  it.each(cases)('round-trips %s', (_label, modal) => {
    const patch = hashToState(stateToHash(createInitialState({ modal })));
    expect(patch.modal).toEqual(modal);
  });

  it('writes times as readable HHMM, not raw minutes', () => {
    expect(stateToHash(createInitialState({ modal: { kind: 'timeNote', timeMin: 552 } }))).toContain(
      't=0912',
    );
  });

  it('does not link the confirm dialog', () => {
    // It carries prose and only ever follows an action you just took, so a bare
    // "are you sure?" link would be a question with no context.
    const hash = stateToHash(
      createInitialState({
        modal: {
          kind: 'confirm',
          title: 'Delete this booking?',
          body: 'Cannot be undone.',
          confirmLabel: 'Delete',
          onConfirm: 'deleteBooking:p01',
        },
      }),
    );
    expect(hash).not.toContain('modal=');
  });

  it('drops a modal that is missing the thing it operates on', () => {
    expect(hashToState('#/tee-sheet?modal=booking').modal).toBeUndefined();
    expect(hashToState('#/tee-sheet?modal=block').modal).toBeUndefined();
    expect(hashToState('#/tee-sheet?modal=new-booking&course=ponds').modal).toBeUndefined();
  });

  it('ignores an unrecognized modal slug', () => {
    expect(hashToState('#/register?modal=not-a-dialog').modal).toBeUndefined();
  });
});

describe('tee-sheet chrome', () => {
  it('round-trips the summary drawer, for the day and for one course', () => {
    expect(hashToState('#/tee-sheet?summary=day').sidebarCourse).toBeNull();
    expect(hashToState('#/tee-sheet?summary=ponds').sidebarCourse).toBe('ponds');
    expect(hashToState('#/tee-sheet?summary=day').sidebarOpen).toBe(true);
  });

  it('round-trips multi-select', () => {
    const patch = hashToState('#/tee-sheet?select=p01,p02');
    expect(patch.multiSelectActive).toBe(true);
    expect(patch.multiSelectIds).toEqual(['p01', 'p02']);
  });

  it('round-trips the display toggles', () => {
    const patch = hashToState('#/tee-sheet?compact=1&hide-empty=1');
    expect(patch.settings?.compactMode).toBe(true);
    expect(patch.settings?.hideEmpty).toBe(true);
  });

  it('keeps picked tee times and a single reservation’s Move in the link (Alt, Dec 28)', () => {
    const g = globalThis as { __BIRDIE_EDITION__?: string };
    const before = g.__BIRDIE_EDITION__;
    try {
      delete g.__BIRDIE_EDITION__;
      expect(hashToState('#/tee-sheet?times=1512,1520').timeSelect).toBeUndefined();
      expect(hashToState('#/tee-sheet?modal=move&t=1416&id=p46').modal).toEqual({ kind: 'movePlayers', timeMin: 856 });
      g.__BIRDIE_EDITION__ = 'alt';
      expect(hashToState('#/tee-sheet?times=1520,1512').timeSelect).toEqual([912, 920]);
      expect(hashToState('#/tee-sheet?times=on').timeSelect).toEqual([]);
      expect(hashToState('#/tee-sheet?modal=block&t=1512&times=1512,1520').modal).toMatchObject({ kind: 'blockTime', times: [912, 920] });
      expect(hashToState('#/tee-sheet?modal=move&t=1416&id=p46').modal).toEqual({ kind: 'movePlayers', timeMin: 856, bookingId: 'p46' });
      const s = createInitialState();
      expect(stateToHash({ ...s, timeSelect: [912, 920] })).toContain('times=1512');
    } finally {
      if (before === undefined) delete g.__BIRDIE_EDITION__;
      else g.__BIRDIE_EDITION__ = before;
    }
  });

  it("round-trips Alt's every-player names, and ignores them in other editions", () => {
    const g = globalThis as { __BIRDIE_EDITION__?: string };
    const was = g.__BIRDIE_EDITION__;
    try {
      g.__BIRDIE_EDITION__ = 'v1v2';
      expect(hashToState('#/tee-sheet?names=all').settings).toBeUndefined();
      g.__BIRDIE_EDITION__ = 'alt';
      expect(hashToState('#/tee-sheet?names=all').settings?.sheetNames).toBe('all');
      expectStable({ view: 'tee', teeSheetMode: 'cal', leftPanelCollapsed: true, settings: { ...createInitialState().settings, sheetNames: 'all' } });
      // Before the hash works too, on first load.
      expect(withPageNames('#/tee-sheet', '?edition=alt&names=all')).toBe('#/tee-sheet?names=all');
      expect(withPageNames('#/tee-sheet?res=p36', '?names=all')).toBe('#/tee-sheet?res=p36&names=all');
      expect(withPageNames('#/tee-sheet', '?edition=alt')).toBe('#/tee-sheet');
    } finally {
      g.__BIRDIE_EDITION__ = was;
    }
  });

  it('round-trips list filters', () => {
    expectStable({
      view: 'tee',
      teeSheetMode: 'list',
      leftPanelCollapsed: true,
      listFilters: {
        status: 'open',
        guest: 'all',
        membership: 'senior',
        courses: ['ponds', 'valley'],
        holes: '18H',
        players: [],
        special: [],
        sort: 'status',
        search: 'blake',
      },
    });
  });

  it('leaves list filters out of the link when the list is not showing', () => {
    const hash = stateToHash(
      createInitialState({ view: 'tee', listFilters: { ...createInitialState().listFilters, status: 'open' } }),
    );
    expect(hash).not.toContain('status=');
  });
});

describe('history behaviour', () => {
  const base = createInitialState();

  it('treats a change of screen, day, dialog, or loaded booking as navigation', () => {
    expect(isNavigation(base, createInitialState({ view: 'tee' }))).toBe(true);
    expect(isNavigation(base, createInitialState({ modal: { kind: 'checkout' } }))).toBe(true);
    expect(isNavigation(base, createInitialState({ currentDate: new Date(2026, 4, 23) }))).toBe(true);
    expect(isNavigation(base, createInitialState({ selectedBookingId: 'p01' }))).toBe(true);
    expect(
      isNavigation(
        createInitialState({ view: 'tee' }),
        createInitialState({ view: 'tee', teeSheetMode: 'list' }),
      ),
    ).toBe(true);
  });

  it('does not, for incidental changes that would bury the Back button', () => {
    expect(isNavigation(base, createInitialState({ currentCategory: 'SNACKS' }))).toBe(false);
    expect(
      isNavigation(base, createInitialState({ listFilters: { ...base.listFilters, search: 'ab' } })),
    ).toBe(false);
    expect(
      isNavigation(base, createInitialState({ settings: { ...base.settings, compactMode: true } })),
    ).toBe(false);
  });
});

describe('malformed input', () => {
  it.each([
    ['', '#'],
    ['a bare slash', '#/'],
    ['an unknown screen', '#/nope'],
    ['junk query', '#/register?%%%=&&'],
    ['a truncated time', '#/tee-sheet?modal=note&t=99'],
  ])('degrades to a usable screen: %s', (_label, hash) => {
    expect(() => hashToState(hash)).not.toThrow();
    const patch = hashToState(hash);
    expect(patch.view).toBeDefined();
  });
});

describe('reservation panel (Weston Edits)', () => {
  const id = demoBookings().find((b) => b.date === toDateStr(DEMO_TODAY()) && b.players >= 2)!.id;
  const tee = { view: 'tee' as const, leftPanelCollapsed: true };

  it('stays out of the link when closed', () => {
    expect(stateToHash(createInitialState(tee))).not.toContain('res=');
  });

  it('writes only the non-default parts', () => {
    const hash = stateToHash(
      createInitialState({ ...tee, reservationPanel: { bookingId: id, tab: 'players', playerIndex: 0 } }),
    );
    expect(hash).toBe(`#/tee-sheet?res=${id}`);
  });

  it.each([
    ['players', 0],
    ['financial', 0],
    ['notes', 0],
    ['activity', 0],
  ] as const)('round-trips the %s tab', (tab, playerIndex) => {
    expectStable({ ...tee, reservationPanel: { bookingId: id, tab, playerIndex } });
    const patch = hashToState(
      stateToHash(createInitialState({ ...tee, reservationPanel: { bookingId: id, tab, playerIndex } })),
    );
    expect(patch.reservationPanel).toEqual({ bookingId: id, tab, playerIndex });
  });

  it('survives a dialog opened on top of it', () => {
    const patch = hashToState(`#/tee-sheet?res=${id}&res-tab=financial&modal=new-customer`);
    expect(patch.reservationPanel?.tab).toBe('financial');
    expect(patch.modal).toEqual({ kind: 'newCustomer' });
  });

  it('degrades an old link to the Customer tab rather than breaking on it', () => {
    // The tab went in Weston's third round — the record opens from the player's name now. A
    // link someone saved before then still opens the right booking, just on Players.
    const patch = hashToState(`#/tee-sheet?res=${id}&res-tab=customer`);
    expect(patch.reservationPanel?.bookingId).toBe(id);
    expect(patch.reservationPanel?.tab).toBe('players');
  });

  it('drops a panel for a booking the club does not have, and a bogus tab', () => {
    expect(hashToState('#/tee-sheet?res=nope').reservationPanel).toBeUndefined();
    expect(hashToState(`#/tee-sheet?res=${id}&res-tab=bogus&res-p=-2`).reservationPanel).toEqual({
      bookingId: id,
      tab: 'players',
      playerIndex: 0,
    });
  });

  it('treats opening, closing or switching the panel as navigation, not changing its tab', () => {
    const open = createInitialState({ ...tee, reservationPanel: { bookingId: id, tab: 'players', playerIndex: 0 } });
    expect(isNavigation(createInitialState(tee), open)).toBe(true);
    expect(
      isNavigation(open, createInitialState({ ...tee, reservationPanel: { bookingId: id, tab: 'notes', playerIndex: 0 } })),
    ).toBe(false);
  });
});

describe('back and forward keep the session', () => {
  // What `useUrlSync` does on popstate: parse the new hash against the running state and
  // merge it in.
  const back = (state: PosState, hash: string) =>
    reducer(state, { type: 'applyUrl', patch: hashToState(hash, state) });

  const today = toDateStr(DEMO_TODAY());
  const tee = createInitialState({ view: 'tee', leftPanelCollapsed: true });
  const target = tee.bookings.find((b) => b.date === today && b.status !== 'block' && b.players >= 2)!;
  const checkedIn = reducer(tee, {
    type: 'patchBooking',
    bookingId: target.id,
    patch: { name: 'Edited, E.', playerStates: target.playerStates.map((p) => ({ ...p, step: 0 })) },
  });

  it('keeps a booking edit across a link to another screen and day', () => {
    const away = back(checkedIn, '#/register?date=2026-05-23');
    expect(away.view).toBe('pos');
    expect(toDateStr(away.currentDate)).toBe('2026-05-23');
    const home = back(away, '#/tee-sheet');
    expect(home.view).toBe('tee');
    const b = home.bookings.find((x) => x.id === target.id)!;
    expect(b.name).toBe('Edited, E.');
    expect(b.playerStates.every((p) => p.step === 0)).toBe(true);
    expect(home.bookings).toBe(checkedIn.bookings);
  });

  it('leaves the sheet and the course layout out of a same-club patch', () => {
    const patch = hashToState('#/tee-sheet?date=2026-05-23', checkedIn);
    expect(patch.bookings).toBeUndefined();
    expect(patch.courses).toBeUndefined();
    // …but a first load, with no session, still seeds both.
    expect(hashToState('#/tee-sheet').bookings?.length).toBeGreaterThan(0);
    expect(hashToState('#/tee-sheet').courses?.length).toBeGreaterThan(0);
  });

  it('keeps course edits, new tee times, notes, prices and added golfers', () => {
    const added = { ...target, id: 'new-1', timeMin: target.timeMin + 8, name: 'New, N.' };
    let s = reducer(checkedIn, { type: 'addBookings', bookings: [added] });
    s = reducer(s, { type: 'patchCourse', courseId: s.courses[0].id, patch: { locked: true, note: 'Frost' } });
    s = reducer(s, { type: 'setTimeNote', key: '2026-5-21_552', note: { text: 'Shotgun', color: 'yellow' } });
    s = reducer(s, { type: 'setTimePrice', key: '2026-5-21_552', price: { fee: 10 } });
    s = reducer(s, { type: 'addGolfer', golfer: { ...ALL_GOLFERS[0], id: 'g-new', name: 'Zed, Z.' } });
    const after = back(back(s, '#/register'), '#/tee-sheet');
    expect(after.bookings.some((b) => b.id === 'new-1')).toBe(true);
    expect(after.courses[0]).toMatchObject({ locked: true, note: 'Frost' });
    expect(after.timeNotes).toBe(s.timeNotes);
    expect(after.timePrices).toBe(s.timePrices);
    expect(after.addedGolfers).toBe(s.addedGolfers);
  });

  it('opens the reservation panel for a booking made this session', () => {
    const added = { ...target, id: 'new-2', name: 'New, N.' };
    const s = reducer(checkedIn, { type: 'addBookings', bookings: [added] });
    expect(back(s, '#/tee-sheet?res=new-2').reservationPanel?.bookingId).toBe('new-2');
  });

  it('keeps the cart of the booking already on the order', () => {
    const loaded = reducer(checkedIn, { type: 'loadBooking', bookingId: target.id });
    const edited = reducer(loaded, { type: 'addItem', name: 'Titleist Pro V1 Box', price: 54 });
    const s = back(back(edited, '#/tee-sheet'), `#/register?booking=${target.id}`);
    expect(s.selectedBookingId).toBe(target.id);
    expect(s.cart).toBe(edited.cart);
  });

  it('keeps generated days across Back', () => {
    const june12 = new Date(2026, 5, 12);
    const filled = reducer(reducer(tee, { type: 'setDate', date: june12 }), {
      type: 'fillDemoDay',
      date: '2026-06-12',
      bookings: missingDemoDay(tee, june12),
    });
    const s = back(filled, '#/tee-sheet');
    expect(s.generatedDates).toEqual(['2026-06-12']);
    expect(s.bookings).toBe(filled.bookings);
    expect(s.bookings.some((b) => b.date === '2026-06-12')).toBe(true);
  });

  it('re-homes onto another club when the link changes venue', () => {
    const s = back(checkedIn, '#/tee-sheet?venue=nine');
    expect(s.venueId).toBe('nine');
    expect(s.bookings).toBe(venueBookings('nine'));
    expect(s.courses.map((c) => c.id)).toEqual(['the-nine']);
    expect(s.generatedDates).toEqual([]);
    // …and back to the first club is a fresh sheet too: the venue changed twice.
    const again = back(s, '#/tee-sheet');
    expect(again.venueId).toBe(checkedIn.venueId);
    expect(again.bookings.find((b) => b.id === target.id)!.name).toBe(target.name);
  });
});

describe('back and forward restore the day and band', () => {
  const back = (state: PosState, hash: string) =>
    reducer(state, { type: 'applyUrl', patch: hashToState(hash, state) });

  it('returns to the demo day and the full band when the link omits them', () => {
    // A link leaves out the defaults, so Back from another day's link to a bare `#/tee-sheet`
    // has to mean "today" — otherwise the sheet would stay on the day you came back from.
    const away = back(createInitialState({ view: 'tee' }), '#/tee-sheet?date=2026-05-23&shift=peak');
    expect(toDateStr(away.currentDate)).toBe('2026-05-23');
    expect(away.shift).toBe('peak');
    const home = back(away, '#/tee-sheet');
    expect(toDateStr(home.currentDate)).toBe(toDateStr(DEMO_TODAY()));
    expect(home.shift).toBe('full');
  });
});

// ─── Weston Edits: linking into the reservation ─────────────────────────────

/**
 * Deep links that land *inside* a reservation, for QA.
 *
 * The `res=` panel has been linkable since round 3, but everything reached from it —
 * the customer record, the ID document, a seat's rate editor, the rate catalog — was
 * component state, so a reviewer could only be handed a link to the reservation and a
 * sentence describing the three taps that follow. These tests pin the round trip for
 * each of those, and pin the two ways a stale link is allowed to fail.
 */
describe('weston deep links', () => {
  const eighteen = venueBookings('eighteen');
  /** A four-player booking whose booker resolves to a record — most do not. */
  const party = eighteen.find((b) => b.players >= 3 && seatRecord(b, 0))!;
  const record = seatRecord(party, 0)!;

  const teeSheet = (overrides: Partial<PosState>) =>
    createInitialState({ view: 'tee', venueId: 'eighteen', bookings: eighteen, ...overrides });

  const panel = (extra: Partial<NonNullable<PosState['reservationPanel']>> = {}) => ({
    bookingId: party.id,
    tab: 'players' as const,
    playerIndex: 0,
    ...extra,
  });

  it('round-trips the customer record opened from a seat', () => {
    const state = teeSheet({
      reservationPanel: panel(),
      customerModal: { customerId: record.id, bookingId: party.id, seat: 0 },
    });
    const hash = stateToHash(state);
    expect(hash).toContain(`cust=${record.id}`);
    expect(hash).toContain('cust-seat=0');
    expect(stateToHash(createInitialState({ ...teeSheet({}), ...hashToState(hash, state) }))).toBe(hash);
  });

  it('round-trips the ID document open over the record', () => {
    const state = teeSheet({
      reservationPanel: panel(),
      customerModal: { customerId: record.id, bookingId: party.id, seat: 0, viewingId: true },
    });
    const hash = stateToHash(state);
    expect(hash).toContain('id-doc=1');
    const back = hashToState(hash, state);
    expect(back.customerModal?.viewingId).toBe(true);
  });

  it('round-trips a seat’s rate editor and the catalog over it', () => {
    const state = teeSheet({ reservationPanel: panel({ expandedSeat: 1, rateCatalogOpen: true }) });
    const hash = stateToHash(state);
    expect(hash).toContain('rate=1');
    expect(hash).toContain('rate-all=1');
    const back = hashToState(hash, state);
    expect(back.reservationPanel?.expandedSeat).toBe(1);
    expect(back.reservationPanel?.rateCatalogOpen).toBe(true);
  });

  it('opens the search screen with nobody resolved on cust=assign', () => {
    const back = hashToState(`#/tee-sheet?res=${party.id}&cust=assign&cust-seat=2`, teeSheet({}));
    expect(back.customerModal).toMatchObject({ customerId: null, seat: 2, assigning: true });
  });

  it('drops a customer id that matches nobody, rather than showing the assign screen', () => {
    // Degrading to "Add golfer" would look like the link worked. It did not.
    const back = hashToState(`#/tee-sheet?res=${party.id}&cust=nosuchperson`, teeSheet({}));
    expect(back.customerModal).toBeUndefined();
  });

  it('drops a seat the booking does not have, rather than clamping it', () => {
    // `rate=7` on a foursome is a stale link. Opening seat 3 instead would hide that.
    const back = hashToState(`#/tee-sheet?res=${party.id}&rate=7`, teeSheet({}));
    expect(back.reservationPanel?.expandedSeat).toBeUndefined();
  });

  it('will not open the rate catalog without an editor under it', () => {
    const back = hashToState(`#/tee-sheet?res=${party.id}&rate-all=1`, teeSheet({}));
    expect(back.reservationPanel?.rateCatalogOpen).toBeUndefined();
  });

  it('round-trips the variant switches, and leaves them out at their defaults', () => {
    expect(stateToHash(teeSheet({ reservationPanel: panel() }))).not.toContain('density=');
    const state = teeSheet({
      reservationPanel: panel(),
      weston: { panelWidth: 'standard', rowDensity: 'dense', transportStyle: 'named', rateCatalog: 'heavy' },
    });
    const hash = stateToHash(state);
    expect(hash).toContain('density=dense');
    expect(hash).toContain('transport=named');
    expect(hash).toContain('catalog=heavy');
    expect(hash).toContain('width=standard');
    const back = hashToState(hash, state);
    expect(back.weston).toEqual(state.weston);
  });

  it('round-trips a per-panel width override, separately from the edition default', () => {
    const state = teeSheet({ reservationPanel: panel({ width: 'cover', backdrop: 'squeeze' }) });
    const hash = stateToHash(state);
    expect(hash).toContain('pw=cover');
    expect(hash).toContain('backdrop=squeeze');
    const back = hashToState(hash, state);
    expect(back.reservationPanel?.width).toBe('cover');
    expect(back.reservationPanel?.backdrop).toBe('squeeze');
  });

  it('counts opening the customer record as a Back step, but not expanding a rate row', () => {
    const base = teeSheet({ reservationPanel: panel() });
    const withRecord = createInitialState({
      ...base,
      customerModal: { customerId: record.id, bookingId: party.id, seat: 0 },
    });
    expect(isNavigation(base, withRecord)).toBe(true);
    // Otherwise walking a foursome would bury the real navigation under four entries.
    const expanded = createInitialState({ ...base, reservationPanel: panel({ expandedSeat: 2 }) });
    expect(isNavigation(base, expanded)).toBe(false);
  });
});

describe('back out of a customer record closes it', () => {
  const eighteen = venueBookings('eighteen');
  const party = eighteen.find((b) => b.players >= 3 && seatRecord(b, 0))!;

  it('closes the record when the link no longer carries one', () => {
    const open = reducer(
      createInitialState({ view: 'tee', venueId: 'eighteen', bookings: eighteen }),
      { type: 'applyUrl', patch: hashToState(`#/tee-sheet?res=${party.id}&cust=${seatRecord(party, 0)!.id}`) },
    );
    expect(open.customerModal).not.toBeNull();
    const back = reducer(open, { type: 'applyUrl', patch: hashToState(`#/tee-sheet?res=${party.id}`, open) });
    expect(back.customerModal).toBeNull();
    // …and the reservation it was opened from is still there underneath.
    expect(back.reservationPanel?.bookingId).toBe(party.id);
  });
});

describe('a seat without its booking', () => {
  const eighteen = venueBookings('eighteen');
  const teeSheet = () => createInitialState({ view: 'tee', venueId: 'eighteen', bookings: eighteen });

  it('drops the customer screen when the booking id does not exist', () => {
    // The search screen used to open anyway on a booking id that does not exist, floating
    // over a sheet with nothing behind it and a Cancel that returned to nowhere.
    const back = hashToState('#/tee-sheet?res=nosuchbooking&cust=assign&cust-seat=0', teeSheet());
    expect(back.reservationPanel).toBeUndefined();
    expect(back.customerModal).toBeUndefined();
  });

  it('still opens a record addressed on its own, with no seat', () => {
    // Without `cust-seat` there is no seat to be orphaned from — this is a link to a person.
    const back = hashToState('#/tee-sheet?cust=458349', teeSheet());
    expect(back.customerModal?.customerId).toBe('458349');
  });
});

describe('the League view (V1 → V2, 100226)', () => {
  const MAY30 = new Date(2026, 4, 30);
  const league = (extra: Partial<PosState> = {}): Partial<PosState> => ({
    venueId: 'eighteen',
    view: 'league',
    leagueGroupId: 'grp-senior-league',
    currentDate: MAY30,
    ...extra,
  });

  it('links a league, and its Assign tab', () => {
    expect(stateToHash(createInitialState(league()))).toBe('#/league?venue=eighteen&date=2026-05-30&group=grp-senior-league');
    expect(stateToHash(createInitialState(league({ leagueTab: 'assign' })))).toBe(
      '#/league?venue=eighteen&date=2026-05-30&group=grp-senior-league&league-tab=assign',
    );
  });

  it.each([
    ['check in', league()],
    ['assign', league({ leagueTab: 'assign' })],
    ['another league', league({ leagueGroupId: 'grp-mens-league' })],
  ])('round-trips %s', (_label, overrides) => expectStable(overrides));

  it('opens the League view from the link', () => {
    const patch = hashToState('#/league?venue=eighteen&date=2026-05-30&group=grp-skins-league&league-tab=assign');
    expect(patch).toMatchObject({ view: 'league', leagueGroupId: 'grp-skins-league', leagueTab: 'assign', venueId: 'eighteen' });
  });

  it('lands on the tee sheet for a league the club does not have', () => {
    expect(hashToState('#/league?group=grp-nope').view).toBe('tee');
    // The Senior League plays at the 18-hole club, not the three nines.
    expect(hashToState('#/league?venue=three-nines&group=grp-senior-league').view).toBe('tee');
  });

  it('round-trips the register’s way back to a league', () => {
    expect(stateToHash(createInitialState({ venueId: 'eighteen', returnToLeague: 'grp-senior-league' }))).toContain(
      'from-league=grp-senior-league',
    );
    expectStable({ venueId: 'eighteen', returnToLeague: 'grp-senior-league' });
  });

  it('keeps the League view on screen when an order is open behind it', () => {
    const base = createInitialState(league());
    const session = { ...base, bookings: [...base.bookings, { ...base.bookings[0], id: 'league-grp-senior-league-2' }] };
    const patch = hashToState(
      '#/league?venue=eighteen&date=2026-05-30&group=grp-senior-league&booking=league-grp-senior-league-2',
      session,
    );
    expect(patch.selectedBookingId).toBe('league-grp-senior-league-2');
    expect(patch.view).toBe('league');
  });

  it('treats switching league as navigation', () => {
    const a = createInitialState(league());
    expect(isNavigation(a, { ...a, leagueGroupId: 'grp-mens-league' })).toBe(true);
  });
});

describe('courts and bays switched off (Nov 26)', () => {
  it('carries the bay sheet’s switched-off bays in hide=, and round-trips', () => {
    const { first } = roundTrip({ view: 'bays', hiddenResources: ['bay-3', 'palmer'] });
    expect(first).toContain('#/bays?');
    expect(new URLSearchParams(first.split('?')[1]).get('hide')).toBe('bay-3,palmer');
    expectStable({ view: 'bays', hiddenResources: ['bay-3', 'palmer'] });
  });

  it('only carries the sheet on screen — a bay off doesn’t ride along on the court sheet’s link', () => {
    const hash = stateToHash(createInitialState({ view: 'courts', hiddenResources: ['bay-3', 'pool-1'] }));
    expect(new URLSearchParams(hash.split('?')[1]).get('hide')).toBe('pool-1');
  });

  it('drops ids the club doesn’t have, so a stale link shows every column', () => {
    expect(hashToState('#/bays?hide=bay-3,no-such-bay').hiddenResources).toEqual(['bay-3']);
  });

  it('switches a column off and on, and All brings back only its own sheet’s', () => {
    let s = createInitialState({ view: 'bays' });
    s = reducer(s, { type: 'setResourceShown', resourceId: 'bay-3', shown: false });
    s = reducer(s, { type: 'setResourceShown', resourceId: 'pool-1', shown: false });
    expect(s.hiddenResources).toEqual(['bay-3', 'pool-1']);
    s = reducer(s, { type: 'setResourceShown', resourceId: 'bay-3', shown: true });
    expect(s.hiddenResources).toEqual(['pool-1']);
    s = reducer(s, { type: 'setResourceShown', resourceId: 'palmer', shown: false });
    s = reducer(s, { type: 'showAllResources', kind: 'bay' });
    expect(s.hiddenResources).toEqual(['pool-1']);
  });
});

describe('the tab editor’s Table view (Nov 26)', () => {
  it('lands on Tables in the tab’s room with its table selected, and drops the open tab', () => {
    let s = createInitialState({ view: 'tabs', activeTabId: 'T-1003' });
    const tab = s.tabs.find((t) => t.id === 'T-1003')!;
    s = reducer(s, { type: 'showTabOnFloor', tabId: 'T-1003' });
    expect(s.view).toBe('tables');
    expect(s.activeTabId).toBeNull();
    expect(s.floorTableId).toBe(tab.tableId);
    expect(s.floor.find((r) => r.id === s.floorRoomId)!.elements.some((e) => e.id === tab.tableId)).toBe(true);
  });

  it('names the selected table in the link (table=), and round-trips', () => {
    const s = reducer(createInitialState({ view: 'tabs', activeTabId: 'T-1003' }), { type: 'showTabOnFloor', tabId: 'T-1003' });
    const hash = stateToHash(s);
    expect(hash).toContain('#/tables?');
    expect(new URLSearchParams(hash.split('?')[1]).get('table')).toBe(s.floorTableId);
    expect(stateToHash(createInitialState(hashToState(hash)))).toBe(hash);
  });

  it('a table selected elsewhere switches the floor to its room; null clears it', () => {
    let s = createInitialState({ view: 'tables' });
    const other = s.floor.find((r) => r.id !== s.floorRoomId && r.elements.some((e) => e.kind === 'table'))!;
    const t = other.elements.find((e) => e.kind === 'table')!;
    s = reducer(s, { type: 'selectFloorTable', tableId: t.id });
    expect([s.floorRoomId, s.floorTableId]).toEqual([other.id, t.id]);
    s = reducer(s, { type: 'selectFloorTable', tableId: null });
    expect(s.floorTableId).toBeNull();
  });
});
