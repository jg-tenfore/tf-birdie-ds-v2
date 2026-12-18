import type { Journey, ShotKey } from './flow-map/flow-data';

/**
 * Prototypes › Alt › Flows: every flow, as a tablet map and a phone map, with its edge cases.
 *
 * Four areas (Dec 17, 2026): Golf at the counter, Register sales, Credits and accounts, and Food
 * and drink on the handheld. Each flow has the same id on both devices (G1 on the tablet and G1
 * on the phone), so the two maps can be read side by side.
 *
 * - Screens come from `flow-shots.json`: Alt prototype deep links where the screen can be linked,
 *   otherwise the Storybook story that shows it (those open in Storybook, and tablet stories there
 *   render Current's look behind the dialog).
 * - An edge case is a branch whose screen has `edge: true` (amber on the map).
 * - Something the prototype doesn't show yet is a `missing` card: on the map as a dashed
 *   placeholder, so the gap stays visible. `NOT_YET` and `TABLET_ONLY` say why.
 * - Alt changes only the tablet (register rail and keypad, the slide-over, names, the 27-hole
 *   sheet). Alt's phone is the same as Current's, so phone maps show today's phone screens.
 */

const NOT_YET = 'Not in the prototype yet';
const TABLET_ONLY = 'Tablet only for now';
const DECLINED = { title: 'Card declined', missing: NOT_YET, edge: true } as const;
const OFFLINE = { title: 'Offline', missing: `${NOT_YET}: what the terminal does with no connection`, edge: true } as const;

export type FlowArea = 'golf' | 'register' | 'credits' | 'food';

export const AREAS: Record<FlowArea, { name: string; summary: string }> = {
  golf: { name: 'Golf at the counter', summary: 'Checking a group in and taking payment, walk-ins, and changing a booking.' },
  register: { name: 'Register sales', summary: 'A retail sale, the keypad and Open item, split payment, refunds and voids, and gift cards.' },
  credits: { name: 'Credits and accounts', summary: 'Punch cards, rain checks, and member charges and house accounts at checkout.' },
  food: { name: 'Food and drink on the handheld', summary: 'Seating a table, ordering, sending to the kitchen and paying the tab.' },
};

// ─── Golf at the counter ─────────────────────────────────────────────────────

const golfTablet: Journey[] = [
  {
    id: 'G1',
    name: 'Check in and pay a reservation',
    summary: 'From the tee sheet: open the booking, Check in & pay, take the card.',
    device: 'tablet',
    steps: [
      {
        shot: 'g-t-tee-sheet',
        note: 'Today, 18 holes',
        via: 'Start',
        branches: [
          { when: 'Already paid', steps: [{ shot: 'g-t-res-paid', edge: true, note: 'Footer reads Open in register' }] },
          { when: 'Already checked in', steps: [{ shot: 'g-t-res-checkedin', edge: true }] },
          { when: 'A no-show', steps: [{ shot: 'g-t-res-noshow', edge: true }] },
        ],
      },
      {
        shot: 'g-t-slideover',
        via: 'Tap the booking',
        note: '3 players, unpaid',
        branches: [
          { when: 'A golfer has no name yet', steps: [{ shot: 'g-t-no-name', edge: true }] },
          { when: 'Paying for some players only', steps: [{ shot: 'g-t-partly-paid', edge: true }] },
        ],
      },
      { shot: 'g-t-register', via: 'Check in & pay all' },
      { shot: 'g-t-checkout', via: 'Checkout' },
      { shot: 'g-t-reader', via: 'Card', branches: [{ when: 'The card is declined', steps: [DECLINED] }, { when: 'No connection', steps: [OFFLINE] }] },
      { shot: 'g-t-paid', via: 'Approved' },
    ],
  },
  {
    id: 'G2',
    name: 'Walk-in',
    summary: 'A round rung up with nothing on the order becomes a reservation at that rate.',
    device: 'tablet',
    steps: [
      { shot: 'g-t-rates', via: 'Start', note: 'Golf › Check in' },
      {
        shot: 'g-t-walkin',
        via: 'Tap a rate',
        branches: [
          { when: 'A different time', steps: [{ shot: 'g-t-walkin-time' }] },
          { when: 'No open tee times left today', steps: [{ title: 'No tee times left', missing: 'In the code, but the demo day always has room', edge: true }] },
        ],
      },
      { ref: 'G1 · Check in and pay', via: 'Check in & pay', journey: 'G1' },
    ],
  },
  {
    id: 'G3',
    name: 'Change a booking',
    summary: 'Move a group, book an empty row, add or remove players.',
    device: 'tablet',
    steps: [
      {
        shot: 'g-t-tee-sheet',
        via: 'Start',
        branches: [{ when: 'Book an empty row', steps: [{ shot: 'g-t-new-booking' }] }],
      },
      { shot: 'g-t-move', via: 'Move', branches: [{ when: 'Not enough room there', steps: [{ title: 'Not enough room', missing: 'A toast on the tee sheet; shown by tapping, no screen of its own', edge: true }] }] },
      { shot: 'g-t-moved', via: 'Pick the new time' },
      { shot: 'g-t-max-players', via: 'Add players', edge: true, note: 'At the player limit' },
    ],
  },
];

const golfPhone: Journey[] = [
  {
    id: 'G1',
    name: 'Check in and pay a reservation',
    summary: 'The same check-in on the handheld, ending at the reader.',
    device: 'phone',
    steps: [
      { shot: 'g-p-tee-sheet', via: 'Start' },
      {
        shot: 'g-p-reservation',
        via: 'Tap the booking',
        branches: [
          { when: 'Already paid', steps: [{ shot: 'g-p-paid', edge: true }] },
          { when: 'Partly paid', steps: [{ shot: 'g-p-partly', edge: true }] },
          { when: 'A member', steps: [{ shot: 'g-p-member', edge: true }] },
          { when: 'A no-show', steps: [{ shot: 'g-p-noshow', edge: true }] },
        ],
      },
      { shot: 'g-p-checkin-pay', via: 'Check in & pay' },
      { shot: 'g-p-after', via: 'Golf on the order' },
      { shot: 'g-p-checkout', via: 'Checkout' },
      { shot: 'g-p-tip', via: 'Tip' },
      { shot: 'g-p-reader', via: 'Card', branches: [{ when: 'The card is declined', steps: [DECLINED] }, { when: 'No connection', steps: [OFFLINE] }] },
      { shot: 'g-p-complete', via: 'Approved' },
    ],
  },
  {
    id: 'G2',
    name: 'Walk-in',
    summary: 'A walk-in started from the phone register.',
    device: 'phone',
    steps: [
      { shot: 'g-p-walkin', via: 'Tap a rate' },
      { ref: 'G1 · Check in and pay', via: 'Check in & pay', journey: 'G1' },
    ],
  },
  {
    id: 'G3',
    name: 'Change a booking',
    summary: 'Move the tee time, or change who is playing.',
    device: 'phone',
    steps: [
      { shot: 'g-p-reservation', via: 'Start', branches: [{ when: 'Change who is playing', steps: [{ shot: 'g-p-add-player' }, { shot: 'g-p-remove-player' }, { shot: 'g-p-swap' }] }] },
      { shot: 'g-p-move', via: 'Move' },
      { shot: 'g-p-move-all', via: 'Everyone' },
    ],
  },
];

// ─── Register sales ──────────────────────────────────────────────────────────

const registerTablet: Journey[] = [
  {
    id: 'R1',
    name: 'Retail sale',
    summary: 'Favorites, a group, checkout, card.',
    device: 'tablet',
    steps: [
      { shot: 'r-t-favorites', via: 'Start', note: 'Categories in the side rail' },
      { shot: 'r-t-group', via: 'Golf shop › Golf balls', branches: [{ when: 'Low or out of stock', steps: [{ shot: 'r-t-low-stock', edge: true, note: 'It still sells' }] }] },
      { shot: 'r-t-checkout', via: 'Checkout', branches: [{ when: 'A tender switched off in Settings', steps: [{ shot: 'r-t-tender-off', edge: true }] }] },
      { shot: 'r-t-reader', via: 'Card', branches: [{ when: 'The card is declined', steps: [DECLINED] }, { when: 'No connection', steps: [OFFLINE] }] },
      { shot: 'g-t-paid', via: 'Approved' },
    ],
  },
  {
    id: 'R2',
    name: 'Keypad and Open item',
    summary: 'A custom amount, keyed where the items sit (Alt), or Open item for credits.',
    device: 'tablet',
    steps: [
      {
        shot: 'r-t-keypad',
        via: 'Keypad in the rail',
        branches: [
          { when: 'Nothing keyed yet', steps: [{ title: 'Add is off at $0', missing: 'The Add button stays disabled; no screen of its own', edge: true }] },
          { when: 'A credit or a negative amount', steps: [{ shot: 'r-t-open-item', note: 'Open item, top bar' }] },
        ],
      },
      { shot: 'r-t-keyed', via: 'Add to order' },
      { ref: 'R1 · Checkout', via: 'Checkout', journey: 'R1' },
    ],
  },
  {
    id: 'R3',
    name: 'Split payment',
    summary: 'Checkout › Split: evenly, or by item.',
    device: 'tablet',
    steps: [
      { shot: 'r-t-checkout', via: 'Start' },
      { shot: 'r-t-split-even', via: 'Split evenly', branches: [{ when: 'By item instead', steps: [{ shot: 'r-t-split-item' }] }] },
      { title: 'Balance still due', missing: 'A remaining balance shows as Balance due; no error screen of its own', edge: true, via: 'A part left unpaid' },
    ],
  },
  {
    id: 'R4',
    name: 'Refunds and voids',
    summary: 'Find the order, refund a line or the whole order; clearing an order is a void.',
    device: 'tablet',
    steps: [
      {
        shot: 'r-t-lookup',
        via: 'Order lookup',
        branches: [{ when: 'No order with that number', steps: [{ shot: 'r-t-no-order', edge: true }] }],
      },
      { shot: 'r-t-lookup-order', via: 'Open the order', branches: [{ when: 'Nothing paid yet', steps: [{ shot: 'r-t-nothing-refund', edge: true }] }, { when: 'Past the refund window', steps: [{ title: 'Too late to refund', missing: NOT_YET, edge: true }] }] },
      { shot: 'r-t-refund-line', via: 'Refund a line', branches: [{ when: 'A manager must approve', steps: [{ shot: 'r-t-manager', edge: true }] }] },
      { shot: 'r-t-refund-tenders', via: 'Back to the tenders' },
      { shot: 'r-t-void-manager', via: 'Or: clear an order', edge: true, note: 'Voids ask a manager too' },
    ],
  },
  {
    id: 'R5',
    name: 'Gift cards',
    summary: 'Sell a card, then spend it.',
    device: 'tablet',
    steps: [
      { shot: 'r-t-giftcards', via: 'Start' },
      { shot: 'r-t-gc-sell', via: 'Sell a card' },
      { shot: 'r-t-gc-part', via: 'Spend it', branches: [{ when: 'The card is spent', steps: [{ shot: 'r-t-gc-spent', edge: true }] }] },
    ],
  },
];

const registerPhone: Journey[] = [
  {
    id: 'R1',
    name: 'Retail sale',
    summary: 'The phone register: a category, the order, checkout, card or cash.',
    device: 'phone',
    steps: [
      { shot: 'r-p-empty', via: 'Start' },
      { shot: 'r-p-category', via: 'A category' },
      { shot: 'r-p-order', via: 'Add items' },
      { shot: 'r-p-checkout', via: 'Checkout', branches: [{ when: 'Cash', steps: [{ shot: 'r-p-reader-cash' }] }, { when: 'Gift certificate', steps: [{ shot: 'r-p-reader-gc' }] }] },
      { shot: 'r-p-reader-card', via: 'Card', branches: [{ when: 'The card is declined', steps: [DECLINED] }, { when: 'No connection', steps: [OFFLINE] }] },
      { shot: 'r-p-complete', via: 'Approved' },
    ],
  },
  {
    id: 'R2',
    name: 'Keypad and Open item',
    summary: 'Not on the phone yet.',
    device: 'phone',
    steps: [{ title: 'Keypad', missing: TABLET_ONLY, via: 'Start' }, { title: 'Open item', missing: TABLET_ONLY }],
  },
  {
    id: 'R3',
    name: 'Split payment',
    summary: 'The phone shows "coming soon" for Split.',
    device: 'phone',
    steps: [{ shot: 'r-p-checkout', via: 'Start' }, { title: 'Split', missing: 'A coming soon toast on the phone', via: 'Split', edge: true }],
  },
  {
    id: 'R4',
    name: 'Refunds and voids',
    summary: 'Not on the phone yet.',
    device: 'phone',
    steps: [{ title: 'Order lookup and refunds', missing: TABLET_ONLY, via: 'Start' }],
  },
  {
    id: 'R5',
    name: 'Gift cards',
    summary: 'The phone takes a gift certificate at checkout; selling one is tablet only.',
    device: 'phone',
    steps: [{ shot: 'r-p-checkout', via: 'Start' }, { shot: 'r-p-reader-gc', via: 'Gift certificate' }, { title: 'Sell a gift card', missing: TABLET_ONLY }],
  },
];

// ─── Credits and accounts ────────────────────────────────────────────────────

const creditsTablet: Journey[] = [
  {
    id: 'C1',
    name: 'Punch cards',
    summary: 'A punch pays for a round in the rate editor, or for a bucket at checkout.',
    device: 'tablet',
    steps: [
      {
        shot: 'c-t-rate',
        via: 'Start',
        note: 'Rate editor, on the slide-over',
        branches: [
          { when: 'Another customer’s card', steps: [{ shot: 'c-t-other-card', edge: true }] },
          { when: 'A ride, not a round', steps: [{ shot: 'c-t-rounds-not-rides', edge: true }] },
        ],
      },
      {
        shot: 'c-t-punch-bucket',
        via: 'At checkout',
        branches: [
          { when: 'No customer on the order', steps: [{ shot: 'c-t-attach-first', edge: true }] },
          { when: 'A lesson pack', steps: [{ shot: 'c-t-pack-instructor', edge: true, note: 'Pays only its instructor' }, { shot: 'c-t-lesson-length' }] },
          { when: 'Expired', steps: [{ shot: 'c-t-expired', edge: true }] },
          { when: 'No punches left', steps: [{ title: 'Every punch used', missing: 'In the logic; no screen shows it yet', edge: true }] },
        ],
      },
    ],
  },
  {
    id: 'C2',
    name: 'Rain checks',
    summary: 'Issue one for a paid round, spend it later on tee times.',
    device: 'tablet',
    steps: [
      { shot: 'c-t-raincheck-issue', via: 'Start', branches: [{ when: 'A walk-in guest', steps: [{ shot: 'c-t-guest-first', edge: true, note: 'Added first' }] }] },
      { shot: 'c-t-raincheck-flow', via: 'Issued' },
      { shot: 'c-t-raincheck-keyed', via: 'Spend it', branches: [{ when: 'Expired', steps: [{ title: 'Expired rain check', missing: 'In the logic; every demo rain check is still good', edge: true }] }] },
    ],
  },
  {
    id: 'C3',
    name: 'Member charge and house account',
    summary: 'Charge a member’s house account, from their record or at checkout.',
    device: 'tablet',
    steps: [
      { shot: 'c-t-customer', via: 'Start', branches: [{ when: 'Not a member', steps: [{ shot: 'c-t-only-members', edge: true }] }] },
      {
        shot: 'c-t-house',
        via: 'Charge the account',
        branches: [
          { when: 'Paying the account onto an account', steps: [{ shot: 'c-t-account-on-account', edge: true }] },
          { when: 'No card on file, or expired', steps: [{ shot: 'c-t-expired-card', edge: true }] },
          { when: 'Over their limit', steps: [{ title: 'Over the limit', missing: NOT_YET, edge: true }] },
        ],
      },
    ],
  },
];

const creditsPhone: Journey[] = [
  {
    id: 'C1',
    name: 'Punch cards',
    summary: 'A punch applied at check-in on the handheld.',
    device: 'phone',
    steps: [
      { shot: 'c-p-punch-own', via: 'Start' },
      { shot: 'c-p-punch-applied', via: 'Apply' },
      { shot: 'c-p-punch-spent', via: 'Check in', branches: [{ when: 'No punches left', steps: [{ title: 'Every punch used', missing: 'In the logic; no screen shows it yet', edge: true }] }] },
    ],
  },
  {
    id: 'C2',
    name: 'Rain checks',
    summary: 'Issue one from the booking; the phone has no credit tender at checkout yet.',
    device: 'phone',
    steps: [{ shot: 'c-p-raincheck', via: 'Start' }, { title: 'Spend a rain check', missing: TABLET_ONLY }],
  },
  {
    id: 'C3',
    name: 'Member charge and house account',
    summary: 'Member charge is a tender at phone checkout.',
    device: 'phone',
    steps: [
      {
        shot: 'c-p-member',
        via: 'Start',
        branches: [
          { when: 'No member on the order', steps: [{ title: 'Needs a member on the order', missing: 'Member charge is disabled with a note; no screen of its own', edge: true }] },
          { when: 'Over their limit', steps: [{ title: 'Over the limit', missing: NOT_YET, edge: true }] },
        ],
      },
    ],
  },
];

// ─── Food and drink on the handheld ──────────────────────────────────────────

const foodPhone: Journey[] = [
  {
    id: 'F1',
    name: 'Order to the kitchen to paid',
    summary: 'Seat a table, open a tab, order with modifiers, send, pay.',
    device: 'phone',
    steps: [
      { shot: 'f-p-floor', via: 'Start', branches: [{ when: 'The table is held', steps: [{ shot: 'f-p-held-table', edge: true }] }] },
      { shot: 'f-p-seat', via: 'Seat a walk-in' },
      { shot: 'f-p-tab', via: 'Open the tab' },
      { shot: 'f-p-menu', via: 'Menu', branches: [{ when: 'The menu isn’t running', steps: [{ shot: 'f-p-menu-off', edge: true }] }, { when: 'An item is 86’d mid-order', steps: [{ title: 'Item 86’d', missing: NOT_YET, edge: true }] }] },
      { shot: 'f-p-dish', via: 'A dish', note: 'Required modifiers block Add' },
      { shot: 'f-p-add-mod', via: 'Add' },
      { shot: 'f-p-send', via: 'Send to kitchen', branches: [{ when: 'Changing a sent line', steps: [{ shot: 'f-p-sent-locked', edge: true }] }] },
      {
        shot: 'f-p-pay',
        via: 'Pay',
        branches: [
          { when: 'The register is busy', steps: [{ shot: 'f-p-busy', edge: true }] },
          { when: 'The card is declined', steps: [DECLINED] },
          { when: 'No connection', steps: [OFFLINE] },
        ],
      },
    ],
  },
];

const foodTablet: Journey[] = [
  {
    id: 'F1',
    name: 'Order to the kitchen to paid',
    summary: 'The same at the counter: tables, a tab, send, pay at the register.',
    device: 'tablet',
    steps: [
      { shot: 'f-t-tables', via: 'Start' },
      { shot: 'f-t-tab', via: 'A tab', branches: [{ when: 'A required group', steps: [{ shot: 'f-t-required', edge: true }] }, { when: 'An allergy', steps: [{ shot: 'f-t-allergy', edge: true }] }] },
      { shot: 'f-t-send', via: 'Send to kitchen', branches: [{ when: 'Void a sent dish', steps: [{ shot: 'f-t-void', edge: true }] }] },
      { shot: 'f-t-pay', via: 'Pay', branches: [{ when: 'The register is busy', steps: [{ shot: 'f-t-busy', edge: true }] }] },
    ],
  },
];

export const FLOWS: Record<FlowArea, { tablet: Journey[]; phone: Journey[] }> = {
  golf: { tablet: golfTablet, phone: golfPhone },
  register: { tablet: registerTablet, phone: registerPhone },
  credits: { tablet: creditsTablet, phone: creditsPhone },
  food: { tablet: foodTablet, phone: foodPhone },
};

// ─── The edge-case table ─────────────────────────────────────────────────────

/** A cell: a screenshot key, or why there isn't one. */
export type EdgeCell = ShotKey | { none: string };

export interface EdgeCase {
  flow: string;
  edge: string;
  tablet: EdgeCell;
  phone: EdgeCell;
}

const no = (none: string) => ({ none });

/** Every edge case, per area, with where to see it on each device. */
export const EDGE_CASES: Record<FlowArea, EdgeCase[]> = {
  golf: [
    { flow: 'G1', edge: 'Already paid', tablet: 'g-t-res-paid', phone: 'g-p-paid' },
    { flow: 'G1', edge: 'Already checked in', tablet: 'g-t-res-checkedin', phone: no('Same screen as paid') },
    { flow: 'G1', edge: 'A no-show', tablet: 'g-t-res-noshow', phone: 'g-p-noshow' },
    { flow: 'G1', edge: 'Partly paid group', tablet: 'g-t-partly-paid', phone: 'g-p-partly' },
    { flow: 'G1', edge: 'Member, no charge', tablet: no('Not captured'), phone: 'g-p-member' },
    { flow: 'G1', edge: 'A golfer with no name yet', tablet: 'g-t-no-name', phone: no('Not captured') },
    { flow: 'G1', edge: 'Card declined', tablet: no(NOT_YET), phone: no(NOT_YET) },
    { flow: 'G1', edge: 'Offline', tablet: no(NOT_YET), phone: no(NOT_YET) },
    { flow: 'G2', edge: 'No open tee times left', tablet: no('In the code, not reachable'), phone: no('In the code, not reachable') },
    { flow: 'G3', edge: 'Not enough room to move', tablet: no('A toast, by tapping'), phone: no('A toast, by tapping') },
    { flow: 'G3', edge: 'Party at the player limit', tablet: 'g-t-max-players', phone: no('Not captured') },
  ],
  register: [
    { flow: 'R1', edge: 'Low or out of stock', tablet: 'r-t-low-stock', phone: no('Not captured') },
    { flow: 'R1', edge: 'A tender switched off', tablet: 'r-t-tender-off', phone: no('Not captured') },
    { flow: 'R1', edge: 'Card declined', tablet: no(NOT_YET), phone: no(NOT_YET) },
    { flow: 'R1', edge: 'Offline', tablet: no(NOT_YET), phone: no(NOT_YET) },
    { flow: 'R2', edge: 'Add is off at $0', tablet: no('By tapping'), phone: no(TABLET_ONLY) },
    { flow: 'R3', edge: 'Balance still due', tablet: no('By tapping'), phone: no('Split is coming soon on the phone') },
    { flow: 'R4', edge: 'No order with that number', tablet: 'r-t-no-order', phone: no(TABLET_ONLY) },
    { flow: 'R4', edge: 'Nothing paid, nothing to refund', tablet: 'r-t-nothing-refund', phone: no(TABLET_ONLY) },
    { flow: 'R4', edge: 'A manager must approve', tablet: 'r-t-manager', phone: no(TABLET_ONLY) },
    { flow: 'R4', edge: 'Past the refund window', tablet: no(NOT_YET), phone: no(TABLET_ONLY) },
    { flow: 'R5', edge: 'A spent gift card', tablet: 'r-t-gc-spent', phone: no('Not captured') },
  ],
  credits: [
    { flow: 'C1', edge: 'Another customer’s card', tablet: 'c-t-other-card', phone: no('Not captured') },
    { flow: 'C1', edge: 'Rounds, not rides', tablet: 'c-t-rounds-not-rides', phone: no('Not captured') },
    { flow: 'C1', edge: 'No customer on the order', tablet: 'c-t-attach-first', phone: no('Not captured') },
    { flow: 'C1', edge: 'A lesson pack pays only its instructor', tablet: 'c-t-pack-instructor', phone: no(TABLET_ONLY) },
    { flow: 'C1', edge: 'Expired', tablet: 'c-t-expired', phone: no('Not captured') },
    { flow: 'C1', edge: 'No punches left', tablet: no('In the logic, no screen'), phone: no('In the logic, no screen') },
    { flow: 'C2', edge: 'A walk-in guest is added first', tablet: 'c-t-guest-first', phone: no('Not captured') },
    { flow: 'C2', edge: 'An expired rain check', tablet: no('In the logic, no demo data'), phone: no(TABLET_ONLY) },
    { flow: 'C3', edge: 'Not a member', tablet: 'c-t-only-members', phone: no('Member charge disabled, by tapping') },
    { flow: 'C3', edge: 'No card on file, or expired', tablet: 'c-t-expired-card', phone: no('Not captured') },
    { flow: 'C3', edge: 'Over their limit', tablet: no(NOT_YET), phone: no(NOT_YET) },
  ],
  food: [
    { flow: 'F1', edge: 'A held table', tablet: no('Not captured'), phone: 'f-p-held-table' },
    { flow: 'F1', edge: 'The menu isn’t running', tablet: no('Not captured'), phone: 'f-p-menu-off' },
    { flow: 'F1', edge: 'A required modifier', tablet: 'f-t-required', phone: 'f-p-dish' },
    { flow: 'F1', edge: 'An allergy', tablet: 'f-t-allergy', phone: no('Not captured') },
    { flow: 'F1', edge: 'Changing a sent line', tablet: 'f-t-void', phone: 'f-p-sent-locked' },
    { flow: 'F1', edge: 'Pay refused while the register is busy', tablet: 'f-t-busy', phone: 'f-p-busy' },
    { flow: 'F1', edge: 'An item 86’d mid-order', tablet: no(NOT_YET), phone: no(NOT_YET) },
    { flow: 'F1', edge: 'Card declined', tablet: no(NOT_YET), phone: no(NOT_YET) },
    { flow: 'F1', edge: 'Offline', tablet: no(NOT_YET), phone: no(NOT_YET) },
  ],
};
