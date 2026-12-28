import type { CustomerEdits } from '../data/roster';
import type { Customer } from '../data/customers';
import type { ShiftKey } from '../../theme/tokens';
import { DEFAULT_TEE_SHEET_SETTINGS, toDateStr } from '../data/courses';
import { DEMO_TODAY, demoNow } from '../data/bookings';
import { resourcesOf, seedResourceDay, type ResourceBooking, type ResourceKind } from '../data/resources';
import { resourceCartLine } from '../logic/resource-booking';
import { orderNumberFromId } from '../logic/reservation';
import { checkInPlayer } from '../logic/bookings';
import type { OrderScenario } from './scenarios';
import {
  issueGiftCardsOnPayment,
  isRegisterExtrasAction,
  registerExtrasDefaults,
  registerExtrasReducer,
  type GiftCardRecipientTarget,
  type RegisterExtrasAction,
  type RegisterExtrasModal,
  type RegisterExtrasState,
} from './register-extras';
import {
  isRestaurantAction,
  recordRestaurantPayment,
  restaurantDefaults,
  restaurantReducer,
  type RestaurantAction,
  type RestaurantModal,
  type RestaurantState,
} from './restaurant';
import {
  amountDue,
  isOperationsAction,
  operationsDefaults,
  operationsReducer,
  recordOperationsPayment,
  unwindSplitTender,
  type OperationsAction,
  type OperationsModal,
  type OperationsState,
} from './operations';
import {
  isSettingsAction,
  settingsDefaults,
  settingsReducer,
  type SettingsAction,
  type SettingsModal,
  type SettingsState,
} from './settings';
import { isLeagueAction, leagueDefaults, leagueReducer, type LeagueAction, type LeagueState } from './league';
import { creditLedgerDefaults, type CreditLedgerState } from './credit-ledger';
import { checkoutDefaults, checkoutReducer, isCheckoutAction, type CheckoutAction, type CheckoutModal, type CheckoutState } from './checkout';
import type { PaymentRef } from '../logic/orders';
import { buildVenue, venue, venueBookings } from '../data/venues';
import type { VenueId } from '../data/venues';
import * as cartLogic from '../logic/cart';
import { bookingRowKey, timeRowKey } from '../logic/rates';
import { keepPaidFees } from '../logic/sheet-moves';
import { dynamicPrices } from '../data/dynamic-prices';
import type {
  Booking,
  CartItem,
  CartPlayer,
  CartTeeTime,
  Course,
  FlowMode,
  Golfer,
  MainView,
  TeeSheetSettings,
  TeeSheetViewMode,
  TimeRowNote,
  TimeRowPrice,
  Transport,
} from '../types';

/**
 * Application state for the POS prototype.
 *
 * The original is a single-file app driven by ~40 module-level `let` bindings and
 * hand-called re-render functions. This models the same state as one reducer so
 * React can own rendering, and so the whole app is reproducible from a plain state
 * object — which is what makes the Storybook screen stories possible: each story
 * builds a state, renders, and gets a real screen with no side effects.
 *
 * Everything derived (totals, filtered bookings, player counts) is computed at
 * render time rather than stored, so there is no cache to invalidate.
 */

// ─── Modals ─────────────────────────────────────────────────────────────────

/**
 * Every overlay in the app, as a discriminated union.
 *
 * A single `modal` slot rather than a boolean per dialog: the prototype only ever
 * shows one at a time, and this makes that a type-level guarantee instead of a
 * convention. `returnTo` lets a dialog opened from another dialog return to it —
 * guest details opened from booking detail, for instance.
 */
export type Modal =
  | { kind: 'bookingDetail'; bookingId: string; tab?: number }
  | { kind: 'teePicker'; is18H?: boolean; pendingRate?: string }
  | { kind: 'reserveConfirm'; payMode: 'now' | 'later' }
  | { kind: 'memberLookup'; itemName: string; requiredType: string }
  | {
      kind: 'golferSearch';
      /**
       * Who the chosen golfer is for: the order, one seat on it, a court / bay booking, or a gift
       * card's recipient (both V1 → V2). The object targets are told apart by their one key.
       */
      target:
        | 'primary'
        | { itemIdx: number; playerIdx: number }
        | { resourceBookingId: string }
        | GiftCardRecipientTarget;
    }
  | { kind: 'guestDetail'; guestIndex: number; returnTo?: Modal }
  | { kind: 'newCustomer' }
  | { kind: 'walkIn' }
  | { kind: 'openItem' }
  | { kind: 'playerModifier'; itemIdx: number; playerIdx: number }
  | {
      kind: 'newBooking';
      courseId: string;
      timeMin: number;
      startSlot: number;
      /** Party size implied by which open cell was clicked — the Nth seats N. */
      players?: number;
      /** Slots in that opening; the party can't exceed it without overlapping a booking. */
      maxPlayers?: number;
    }
  | { kind: 'actionPanel'; action: 'checkin' | 'refund' | 'raincheck' }
  /** `times` (Alt): every time picked on the sheet, when the dialog is for several. */
  | { kind: 'blockTime'; timeMin: number; editing?: boolean; times?: number[] }
  | { kind: 'timeNote'; timeMin: number; times?: number[] }
  | { kind: 'timePrice'; timeMin: number; times?: number[] }
  /** Alt (Dec 28): every rate for one tee time, from the row menu's first item. */
  | { kind: 'timeRates'; timeMin: number }
  | { kind: 'league'; timeMin: number; editGroupId?: string }
  /** `bookingId` (Alt): opened from one reservation, so only its players are picked. */
  | { kind: 'movePlayers'; timeMin: number; bookingId?: string }
  | { kind: 'courseTimeSettings'; courseId: string }
  | { kind: 'courseRates'; courseId: string }
  /** `tip`: one already recalculated in, carried back from a tender that paid part (V1 → V2). */
  | { kind: 'checkout'; tip?: number }
  /** `tip` is what checkout recalculated in, so the reader charges the checkout total. */
  | { kind: 'paymentReader'; method: string; tip?: number }
  | { kind: 'confirm'; title: string; body: string; confirmLabel: string; onConfirm: string }
  | { kind: 'teeSheetSearch' }
  /** Handing a cart key to one player (Weston Edits, round 3). */
  | { kind: 'cartSignout'; bookingId: string; seat: number }
  /** Hold, held orders, cash payout, gift card (V1 → V2) — `state/register-extras.ts`. */
  | RegisterExtrasModal
  /** The restaurant's dialogs (V1 → V2, Wave 2) — `state/restaurant.ts`. */
  | RestaurantModal
  /** The back office's dialogs (V1 → V2, Wave 3) — `state/operations.ts`. */
  | OperationsModal
  /** Settings' dialogs (V1 → V2) — `state/settings.ts`. */
  | SettingsModal
  /** Checkout's credit tenders and order tools (Nov 26) — `state/checkout.ts`. */
  | CheckoutModal;

/** The reservation panel's tabs, in order. */
/**
 * The reservation's tabs.
 *
 * Four, not five. The Customer tab went in Weston's third round — "I don't think it needs to be
 * a tab on the reservation, I wonder if it's its own thing" — because a customer record is not
 * a property of a reservation. Tapping the player's name opens it (`customerModal`).
 */
export const RESERVATION_TABS = ['players', 'financial', 'notes', 'activity'] as const;
export type ReservationTab = (typeof RESERVATION_TABS)[number];

/**
 * The reservation slide-over (Weston Edits): which booking, which tab, and which player the
 * Customer tab is showing. Not a `Modal` — it sits beside the tee sheet rather than over it,
 * and a dialog (the roster search, a confirm) can open on top of it.
 */
export interface ReservationPanelState {
  bookingId: string;
  tab: ReservationTab;
  playerIndex: number;
  /**
   * `'modal'` renders the same content as a centred dialog — Storybook's comparison only,
   * since Weston "can be convinced either way". Not linkable; the prototype always slides.
   */
  presentation?: 'panel' | 'modal';
  /**
   * Overrides the edition's default width for this one panel — a story's switch, so a single
   * page can show the same booking at three sizes.
   */
  width?: PanelWidth;
  /**
   * What happens to the tee sheet while the panel is open.
   *
   *  - `scrim` — **the default, and what the prototype ships.** The sheet keeps its natural
   *    width and the terminal dims behind the panel at 70% black. The times, the slot columns
   *    and the front/back nine headers keep the widths they have when nothing is open, so the
   *    sheet reads the same whether the panel is there or not; it is simply in the background.
   *    The background is also `inert` (see `PosApp`), so it is frozen rather than merely dim.
   *  - `squeeze` — the old behaviour, now an explicit opt-in kept for one comparison story.
   *    The sheet narrows into the room left beside the panel; every column tightens, so nothing
   *    hides underneath, but at 820 that compressed the sheet to about one nine.
   *
   * Weston settled this on the fourth call — "I like the 820… seems like we're always doing
   * something to this screen, so the more real estate we can have, probably the better" — with
   * the sheet frozen rather than squeezed. Nothing but
   * **10 · Panel Size → Squeeze For Comparison** sets this now.
   */
  backdrop?: 'squeeze' | 'scrim';
  /**
   * Which seat's rate editor is open, if any.
   *
   * This lived in `PlayerRows`' own `useState` until QA needed to link to it. A reviewer
   * asked to hand someone a URL that lands *inside* the thing being reviewed rather than
   * three taps away from it, and component state cannot be addressed. It is panel state
   * rather than global state because closing the panel should close the editor with it.
   */
  expandedSeat?: number | null;
  /** The "+N more…" rate catalog dialog, open over the editor. Only meaningful with `expandedSeat`. */
  rateCatalogOpen?: boolean;
}

/**
 * How wide the slide-over runs.
 *
 * Weston's third round: "I wonder if it should take up more space… I don't know if we need to
 * collapse the tee sheet. I think it's more important to have this bigger than to show more of
 * the tee sheet." Three sizes rather than one, because he asked to feel the difference on the
 * tablet before committing.
 *
 *  - `standard` — 640. Wider than the 480 he was looking at; with the order rail collapsed the
 *    sheet still shows both nines.
 *  - `wide` — **820, the shipped default.** Room for the rate tiles beside a two-column player
 *    row. Weston picked it on the fourth call: "I like the 820. I just feel like… seems like
 *    we're always doing something to this screen, so the more real estate we can have, probably
 *    the better."
 *  - `cover` — the whole sheet. Maximum room, still one ✕ back to where you were.
 *
 * The sheet behind the panel no longer narrows at any of these — see `backdrop`.
 */
export type PanelWidth = 'standard' | 'wide' | 'cover';

export const PANEL_WIDTHS: Record<PanelWidth, number> = { standard: 640, wide: 820, cover: 0 };

/**
 * The customer record, open over everything.
 *
 * Not part of the reservation: it is opened *from* a seat but it is the person's record, and
 * closing it leaves the reservation exactly as it was. `seat` is carried so that linking or
 * creating a customer knows which chair it is filling — null when the record was opened from
 * somewhere else, like a booking's menu on the tee sheet.
 */
export interface CustomerModalState {
  customerId: string | null;
  bookingId?: string;
  seat?: number;
  /** Opened on an empty seat: the record starts in search-and-assign mode. */
  assigning?: boolean;
  /**
   * The ID.me document dialog, open over the record (3 · ID.me Badge).
   *
   * Lifted out of `CustomerModal`'s own `useState` so a QA link can land on the document
   * itself — it is two taps deep and the thing most likely to need a second opinion.
   */
  viewingId?: boolean;
}

/**
 * Story-level switches for the variants Weston asked to compare rather than choose.
 *
 * They live on state so a story can set one and every component below reads it, and so the
 * prototype can ship one default without a second code path. None of them are linkable — a
 * prototype URL never carries a variant.
 */
export interface WestonOptions {
  panelWidth: PanelWidth;
  /** `comfortable` gives the rate and transport names their own lines; `dense` is V1's one-liner. */
  rowDensity: 'comfortable' | 'dense';
  /** `toggle` keeps the walk/ride/push icons on the row; `named` prints the transport rate. */
  transportStyle: 'toggle' | 'named';
  /** `heavy` swaps in the 26-rate course, to exercise the grid's overflow. */
  rateCatalog: 'standard' | 'heavy';
}

export const DEFAULT_WESTON_OPTIONS: WestonOptions = {
  panelWidth: 'wide',
  rowDensity: 'comfortable',
  transportStyle: 'toggle',
  rateCatalog: 'standard',
};

/** A right-click / long-press menu anchored to a booking chip or a time label. */
export type ContextMenuState =
  | { kind: 'booking'; bookingId: string; x: number; y: number }
  | { kind: 'timeLabel'; timeMin: number; x: number; y: number }
  | null;

// ─── State ──────────────────────────────────────────────────────────────────

/** `RegisterExtrasState`: held orders, drawer events, issued gift cards (V1 → V2). */
export interface PosState
  extends RegisterExtrasState,
    RestaurantState,
    OperationsState,
    SettingsState,
    LeagueState,
    CreditLedgerState,
    CheckoutState {
  view: MainView;

  /**
   * Which club this is — three nines, one 18-hole course split into its nines, or a single
   * nine. The only thing that differs between the three published prototypes.
   *
   * It seeds `courses` and `bookings`; nothing reads it at render time except the register's
   * top bar, so changing it means rebuilding state rather than flipping a flag.
   */
  venueId: VenueId;

  /** Every booking across the 11-day demo window. */
  bookings: Booking[];
  /**
   * Dates (`YYYY-MM-DD`) that have had a generated demo day added (`fillDemoDay`, Weston
   * Edits). A date here is never generated again, so clearing every booking on it leaves it
   * empty for the session rather than refilling it on the next visit.
   */
  generatedDates: string[];
  /** V1 → V2 (100226): the order charges each seat the transport price its row shows. Set by the shell. */
  transportFromRow: boolean;
  /** Alt: the row's price is what its unpaid players pay. Set by the shell, like `transportFromRow`. */
  rowPriceWins: boolean;
  /** Mutable copy of `COURSES` — visibility, locks, and notes are edited at runtime. */
  courses: Course[];
  settings: TeeSheetSettings;

  /** Current order. */
  cart: CartItem[];
  /** Set when a round was rung up for a walk-in golfer rather than a reservation. */
  selectedGolfer: Golfer | null;
  /** Set when the order was loaded from a tee-sheet booking. */
  selectedBookingId: string | null;
  flowMode: FlowMode;
  /** Additional named golfers attached before a round is on the cart. */
  additionalGolfers: Golfer[];
  /**
   * The customer picked for a tee time being booked on the phone.
   *
   * Deliberately not `selectedGolfer`: that is the open order's customer, and booking a tee
   * time for someone else must not replace the golfer on an order in progress.
   */
  bookingGolfer: Golfer | null;
  /**
   * Customers created this session. The roster itself (`ALL_GOLFERS`) is fixed demo data;
   * read `golferRoster(state)` to get both.
   */
  addedGolfers: Golfer[];
  /**
   * Which named scenario seeded the cart, if any.
   *
   * Carts are far too large for a URL, so a deep link names a scenario instead of
   * serializing line items. This records the name so the link can be regenerated. It is
   * only ever a claim about where the order *started* — once the operator edits the cart,
   * the link restores the scenario's opening state, not their edits.
   */
  orderScenario: OrderScenario | null;

  /** POS: which category's items are showing. */
  currentCategory: string | null;
  /** POS: collapsed on the tee sheet to give the grid full width. */
  leftPanelCollapsed: boolean;

  /** Tee sheet. */
  currentDate: Date;
  teeSheetMode: TeeSheetViewMode;
  shift: ShiftKey;
  sidebarOpen: boolean;
  sidebarCourse: string | null;
  multiSelectIds: string[];
  multiSelectActive: boolean;
  /** Alt: tee times picked on the sheet to block, note or price together. `null` when not picking. */
  timeSelect: number[] | null;
  /** Alt: a reservation copied or cut, waiting for an open spot on any day. */
  sheetClip: { bookingId: string; mode: 'copy' | 'cut' } | null;
  /** Alt: how to take back the last move or paste, and what to say about it. */
  sheetUndo: { label: string; restore: Booking[]; remove: string[] } | null;

  /**
   * The full-screen navigation (Weston Edits).
   *
   * Weston on the fifth call: "we still need a main nav… I actually don't hate this to be the
   * main nav. But it can't expand the nav and do the cart." The order rail's hamburger used to
   * expand the rail, which left one control owning two jobs. It now opens this instead, and the
   * rail is expanded by tapping the strip itself — see `RailStrip`.
   */
  navOpen: boolean;
  /**
   * The reservation to offer a way back to, after its order number was tapped.
   *
   * Tapping the number loads the paid order into the register, which is what Weston asked for
   * — but it closes the panel, and without this the way back is a fresh hunt through the tee
   * sheet for a tee time you were just looking at. Set only on that route, so the register does
   * not grow a stray back button for orders reached any other way.
   */
  returnToBooking: string | null;

  /**
   * Courts and bays (V1 → V2). One list for both sheets, because they are one model — see
   * `data/resources.ts`. Seeded a day at a time as the sheets are visited, and recorded in
   * `resourceSeeded` so a day is filled once and edits to it survive navigating away.
   */
  resourceBookings: ResourceBooking[];
  resourceSeeded: string[];
  /** The court or bay booking open in its slide-over, if any. */
  resourcePanel: { bookingId: string } | null;
  /**
   * Courts and bays switched **off** on their sheet (resource ids, both kinds in one list).
   *
   * Off rather than on, so the default — nothing here — is every column, and a club that adds a
   * bay sees it without anyone having to switch it on. It hides a column; it never touches the
   * bookings on it, and the filter row says how many bookings the hidden ones carry, so a busy bay
   * can't be switched off and forgotten. Held here rather than in the sheet so it survives a trip
   * to the register and back, and so a deep link can carry it (`?hide=`).
   */
  hiddenResources: string[];
  /**
   * Tee sheet settings, lifted out of `TeeSheetView`'s local state.
   *
   * It only ever had one way in — the toolbar cog — so local state was enough. The nav's
   * **Settings** tile is a second, and a panel two different controls open cannot own its own
   * flag.
   */
  teeSheetSettingsOpen: boolean;

  /** Operator annotations, keyed `YYYY-M-D_minutesFromMidnight`. */
  timeNotes: Record<string, TimeRowNote>;
  timePrices: Record<string, TimeRowPrice>;

  /** List view filters. */
  listFilters: ListFilters;

  modal: Modal | null;
  /** The reservation slide-over (Weston Edits), when open. */
  reservationPanel: ReservationPanelState | null;
  /** The customer record, layered over everything (Weston Edits, round 3). */
  customerModal: CustomerModalState | null;
  /**
   * Which seats of `selectedBookingId` are on the order.
   *
   * Weston's third round put an **Add to cart** on each player row, so a foursome splitting the
   * bill rings up two seats now and two later. Empty means the whole booking — which is what
   * Check in & pay loads, and what every surface did before per-seat existed.
   */
  orderSeats: number[] | null;
  /** Variant switches for the comparisons Weston asked to see. Story-driven. */
  weston: WestonOptions;
  /**
   * Edits made to customer records this session, keyed by customer id.
   *
   * An overlay over the committed roster rather than a mutation of it, so a demo always starts
   * from the same place. Read through `liveCustomer` / `liveRoster` — an edit the record shows
   * but the player row does not is the same class of bug as a discount the row shows and the
   * register does not charge.
   */
  customerEdits: CustomerEdits;
  contextMenu: ContextMenuState;
  toast: string | null;
  /** Set after a successful checkout so the Pay button can show the paid state. */
  lastPayment: { method: string; amount: number; time: string } | null;
}

export interface ListFilters {
  status: string;
  guest: string;
  membership: string;
  courses: string[];
  holes: string;
  players: string[];
  special: string[];
  sort: 'time' | 'status' | 'course';
  search: string;
}

export const emptyListFilters: ListFilters = {
  status: 'all',
  guest: 'all',
  membership: 'all',
  courses: [],
  holes: 'all',
  players: [],
  special: [],
  sort: 'time',
  search: '',
};

/**
 * Fresh state with the demo data loaded.
 *
 * `venueId` decides the course layout and which bookings come with it. An explicit
 * `courses` or `bookings` override still wins — that is how a story pins an unusual layout
 * (a hidden course, a locked one) without inventing a venue for it.
 */
export function createInitialState(overrides: Partial<PosState> = {}): PosState {
  const venueId = overrides.venueId ?? buildVenue();
  const config = venue(venueId);

  return {
    view: 'pos',
    venueId,
    bookings: venueBookings(venueId),
    generatedDates: [],
    transportFromRow: false,
    rowPriceWins: false,
    courses: config.courses.map((c) => ({ ...c })),
    settings: { ...DEFAULT_TEE_SHEET_SETTINGS },
    cart: [],
    selectedGolfer: null,
    selectedBookingId: null,
    flowMode: '',
    additionalGolfers: [],
    bookingGolfer: null,
    addedGolfers: [],
    orderScenario: null,
    currentCategory: null,
    leftPanelCollapsed: false,
    currentDate: DEMO_TODAY(),
    teeSheetMode: 'cal',
    shift: 'full',
    sidebarOpen: false,
    sidebarCourse: null,
    multiSelectIds: [],
    multiSelectActive: false,
    timeSelect: null,
    sheetClip: null,
    sheetUndo: null,
    navOpen: false,
    teeSheetSettingsOpen: false,
    returnToBooking: null,
    resourceBookings: [],
    resourceSeeded: [],
    resourcePanel: null,
    hiddenResources: [],
    timeNotes: {},
    timePrices: {},
    listFilters: { ...emptyListFilters },
    modal: null,
    reservationPanel: null,
    customerModal: null,
    orderSeats: null,
    weston: { ...DEFAULT_WESTON_OPTIONS },
    customerEdits: {},
    contextMenu: null,
    toast: null,
    lastPayment: null,
    ...registerExtrasDefaults(),
    ...restaurantDefaults(),
    ...operationsDefaults(),
    ...settingsDefaults(),
    ...leagueDefaults(),
    ...creditLedgerDefaults(),
    ...checkoutDefaults(),
    ...overrides,
  };
}

// ─── Actions ────────────────────────────────────────────────────────────────

export type Action =
  | { type: 'setView'; view: MainView }
  | {
      type: 'openCustomerModal';
      customerId: string | null;
      bookingId?: string;
      seat?: number;
      assigning?: boolean;
    }
  | { type: 'closeCustomerModal' }
  /** Open one seat's rate editor, or close whichever is open (`seat: null`). */
  | { type: 'expandSeat'; seat: number | null }
  /** The rate catalog dialog over the editor. */
  | { type: 'setRateCatalogOpen'; open: boolean }
  /** The ID.me document dialog over the customer record. */
  | { type: 'setViewingId'; open: boolean }
  | { type: 'addSeatToOrder'; bookingId: string; seat: number }
  /** V1 → V2, 100226: take one seat back off the order (the row's ⋯ → Take off the order). */
  | { type: 'removeSeatFromOrder'; bookingId: string; seat: number }
  /**
   * V1 → V2, 100226: the panel's **Pay** — check the seats on the order in and go straight to
   * checkout with exactly those seats, rather than topping the order up to the whole booking.
   */
  | { type: 'payOrderSeats'; bookingId: string }
  | { type: 'rebuildOrderSeats'; bookingId: string }
  | { type: 'stepReservation'; delta: 1 | -1 }
  | { type: 'setWestonOption'; patch: Partial<WestonOptions> }
  | { type: 'patchCustomer'; customerId: string; patch: Partial<Customer> }
  | { type: 'setCategory'; category: string | null }
  | { type: 'toggleLeftPanel'; collapsed?: boolean }
  // Cart
  | { type: 'addItem'; name: string; price: number }
  | { type: 'addRawItem'; item: CartItem }
  | { type: 'changeQty'; index: number; delta: number }
  | { type: 'removeItem'; index: number }
  | { type: 'addPlayer'; itemIndex: number }
  | { type: 'removePlayer'; itemIndex: number }
  | { type: 'updatePlayer'; itemIndex: number; playerIndex: number; patch: Partial<CartPlayer> }
  | { type: 'togglePlayerModifier'; itemIndex: number; playerIndex: number; modName: string }
  | { type: 'attachTeeTime'; teeTime: CartTeeTime; back9?: CartTeeTime }
  | { type: 'clearOrder' }
  | { type: 'setFlowMode'; mode: FlowMode }
  | { type: 'loadBooking'; bookingId: string }
  | { type: 'selectGolfer'; golfer: Golfer | null }
  | { type: 'addAdditionalGolfer'; golfer: Golfer }
  | { type: 'removeAdditionalGolfer'; index: number }
  | { type: 'setBookingGolfer'; golfer: Golfer | null }
  | { type: 'addGolfer'; golfer: Golfer }
  /** `amount` includes `tip`; the tip is kept apart so Orders & Tips can adjust it afterwards. */
  | {
      type: 'recordPayment';
      method: string;
      amount: number;
      tip?: number;
      /** Buck's Credit Card Surcharge on a card payment (V1 → V2, Nov 26); included in `amount`, like the tip. */
      surcharge?: number;
      /** What the tender drew on — a customer's account or card, a gift card, an event (Wave 3). */
      ref?: PaymentRef;
    }
  // Tee sheet
  | { type: 'setDate'; date: Date }
  | { type: 'shiftDate'; days: number }
  | { type: 'setTeeSheetMode'; mode: TeeSheetViewMode }
  | { type: 'setShift'; shift: ShiftKey }
  | { type: 'patchSettings'; patch: Partial<TeeSheetSettings> }
  | { type: 'resetSettings' }
  | { type: 'patchCourse'; courseId: string; patch: Partial<Course> }
  | { type: 'showAllCourses' }
  | { type: 'focusCourse'; courseId: string }
  | { type: 'openSidebar'; courseId?: string | null }
  | { type: 'closeSidebar' }
  | { type: 'setNavOpen'; open: boolean }
  | { type: 'setTransportFromRow'; on: boolean }
  /** V1 → V2 (Nov 26): price by Buck — per-line tax, service charges, discounts. Set by the shell. */
  | { type: 'setBuckCheckout'; on: boolean }
  | { type: 'openPaidOrder'; bookingId: string }
  // Courts and bays (V1 → V2)
  | { type: 'seedResourceDay'; kind: ResourceKind; date: string }
  | { type: 'createResourceBooking'; booking: ResourceBooking }
  | { type: 'patchResourceBooking'; id: string; patch: Partial<ResourceBooking> }
  | { type: 'removeResourceBooking'; id: string }
  | { type: 'openResourceBooking'; bookingId: string }
  | { type: 'closeResourcePanel' }
  /** Switch one court or bay's column on or off on its sheet. */
  | { type: 'setResourceShown'; resourceId: string; shown: boolean }
  /** Every court or bay of a kind back on. */
  | { type: 'showAllResources'; kind: ResourceKind }
  | { type: 'checkInResource'; id: string }
  | { type: 'clearReturnToBooking' }
  | { type: 'setTeeSheetSettings'; open: boolean }
  // Bookings
  | { type: 'addBookings'; bookings: Booking[] }
  /**
   * A generated demo day (Weston Edits): adds its bookings and records the date in
   * `generatedDates` in one step, so the day is filled at most once.
   */
  | { type: 'fillDemoDay'; date: string; bookings: Booking[] }
  | { type: 'patchBooking'; bookingId: string; patch: Partial<Booking> }
  | { type: 'patchBookings'; bookingIds: string[]; patch: Partial<Booking> }
  | { type: 'deleteBookings'; bookingIds: string[] }
  | { type: 'deleteWhere'; predicate: (b: Booking) => boolean }
  // Multi-select
  | { type: 'enterMultiSelect'; seedId?: string }
  | { type: 'exitMultiSelect' }
  | { type: 'toggleMultiSelect'; bookingId: string }
  | { type: 'setMultiSelect'; ids: string[] }
  /** Alt: pick tee times (`null` stops picking), and add or drop one. */
  | { type: 'setTimeSelect'; times: number[] | null }
  | { type: 'toggleTimeSelect'; timeMin: number }
  /** Alt: copy or cut a reservation, or put it back down. */
  | { type: 'setSheetClip'; clip: PosState['sheetClip'] }
  /** Alt: write a move or a paste. `bookings` replace their own ids; new ids are added. */
  | { type: 'moveBookings'; bookings: Booking[]; label: string }
  | { type: 'undoMove' }
  | { type: 'dismissUndo' }
  /** Alt: turn on dynamic prices and the row-price rule for this edition. */
  | { type: 'setRowPriceWins'; on: boolean }
  // Annotations
  | { type: 'setTimeNote'; key: string; note: TimeRowNote | null }
  | { type: 'setTimePrice'; key: string; price: TimeRowPrice | null }
  // List filters
  | { type: 'patchListFilters'; patch: Partial<ListFilters> }
  | { type: 'clearListFilters' }
  // Chrome
  | { type: 'openModal'; modal: Modal }
  | { type: 'closeModal' }
  // Reservation panel (Weston Edits)
  | { type: 'openReservation'; bookingId: string; tab?: ReservationTab; playerIndex?: number }
  /**
   * Weston Edits: a walk-in as a reservation. Adds the booking `planWalkIn` built, shows
   * today's tee sheet and opens it in the reservation panel, where the party is set up.
   */
  | { type: 'startWalkIn'; booking: Booking }
  | { type: 'setReservationTab'; tab: ReservationTab; playerIndex?: number }
  | { type: 'selectReservationPlayer'; playerIndex: number }
  | { type: 'closeReservation' }
  | { type: 'openContextMenu'; menu: ContextMenuState }
  | { type: 'closeContextMenu' }
  | { type: 'toast'; message: string | null }
  // Deep linking: merge a state patch parsed from the URL (initial load, or back/forward).
  | { type: 'applyUrl'; patch: Partial<PosState> }
  // Register extras (V1 → V2): combos, hold, cash payout, gift cards — `state/register-extras.ts`.
  | RegisterExtrasAction
  // The restaurant (V1 → V2, Wave 2): tabs, dishes, the kitchen, the floor, reservations, tips.
  | RestaurantAction
  // The back office (V1 → V2, Wave 3): accounts, orders and refunds, events, stock, the drawer, the clock.
  | OperationsAction
  // Settings (V1 → V2): the terminal, checkout and receipts, staff and PINs.
  | SettingsAction
  // The League view (V1 → V2, 100226): a league's tee times, check-in and placement — `state/league.ts`.
  | LeagueAction
  // Checkout that's right (Nov 26): discounts, price overrides, splits, service charges — `state/checkout.ts`.
  | CheckoutAction;

/** The cart's check-in line index, or -1. */
const checkInIndex = (cart: CartItem[]) => cart.findIndex((i) => i.isCheckIn);

/**
 * The number a payment is recorded under (V1 → V2). A tee time's order keeps the number its
 * reservation shows (Weston Edits round 5); anything else — a tab, a counter order, a sleeve of
 * balls — takes the next in the ledger's own sequence.
 */
function paidOrderNumber(state: PosState): string {
  // A split tender already fixed the number when its first part was paid (Wave 3).
  if (state.splitTender) return state.splitTender.orderNumber;
  if (state.selectedBookingId) return orderNumberFromId(state.selectedBookingId);
  return `#A-${30000 + state.restaurantSeq.payment + 1}`;
}

/**
 * Actions that put a line on the register's order. After a payment the rail still shows the paid
 * order — Paid, the method, **New order** — and a tile tapped then used to add to that paid order,
 * where nothing could pay for it. Tapping an item after a payment starts the next order instead,
 * which is what the operator is doing.
 */
const ADDS_TO_ORDER = new Set(['addItem', 'addRawItem', 'addCombo', 'addGiftCardLine', 'payAccount', 'billEvent', 'addLesson']);

/** Paid seats in rows that have just been given a price keep what they were booked at (Alt). */
function freezePaid(state: PosState): PosState {
  const now = rateContext(state);
  const was = { ...now, rowPriceWins: false };
  return {
    ...state,
    bookings: state.bookings.map((b) => (state.timePrices[bookingRowKey(b)] ? keepPaidFees(b, b, was, now) : b)),
  };
}

/** Rebuild the golf on the order when the reservation behind it moved or was repriced (Alt). */
function withOrderRepriced(state: PosState, touched: (b: Booking) => boolean): PosState {
  const b = state.bookings.find((x) => x.id === state.selectedBookingId);
  if (!b || !touched(b) || !state.cart.some((i) => i.isCheckIn)) return state;
  const extras = state.cart.filter((i) => !i.isCheckIn && !i.isTax && i.name !== 'Taxes');
  return { ...state, cart: [...cartLogic.buildTeeTimeCart(b, state.courses, rateContext(state), state.orderSeats ?? undefined), ...extras] };
}

/**
 * The reducer, plus one rule: the undo for a move only holds until those bookings change again.
 * It puts back whole reservations, so a check-in or a payment taken since would be lost with it.
 */
export function reducer(state: PosState, action: Action): PosState {
  const next = reduce(state, action);
  return next.sheetUndo && next.sheetUndo === state.sheetUndo && next.bookings !== state.bookings
    ? { ...next, sheetUndo: null }
    : next;
}

function reduce(state: PosState, action: Action): PosState {
  const addsToRegister =
    ADDS_TO_ORDER.has(action.type) || (action.type === 'addDish' && action.target === 'cart');
  if (state.lastPayment && addsToRegister) {
    // Keep the screen the operator is on; only the finished order goes.
    const next = reducer(state, { type: 'clearOrder' });
    return reducer({ ...next, currentCategory: state.currentCategory, view: state.view }, action);
  }
  switch (action.type) {
    // ─── Chrome ───────────────────────────────────────────────────────────
    case 'setView':
      return {
        ...state,
        view: action.view,
        // The left panel auto-expands on return to the POS, matching the original.
        leftPanelCollapsed: action.view === 'pos' ? false : state.leftPanelCollapsed,
        teeSheetMode: action.view === 'tee' ? 'cal' : state.teeSheetMode,
      };
    case 'setCategory':
      return { ...state, currentCategory: action.category };
    case 'openCustomerModal':
      return {
        ...state,
        customerModal: {
          customerId: action.customerId,
          bookingId: action.bookingId,
          seat: action.seat,
          assigning: action.assigning,
        },
      };
    case 'closeCustomerModal':
      return { ...state, customerModal: null };
    case 'expandSeat':
      return state.reservationPanel
        ? {
            ...state,
            reservationPanel: {
              ...state.reservationPanel,
              expandedSeat: action.seat,
              // Collapsing the row takes the catalog with it — a dialog belonging to an
              // editor that is no longer on screen would have nothing to return to.
              ...(action.seat == null && { rateCatalogOpen: false }),
            },
          }
        : state;
    case 'setRateCatalogOpen':
      return state.reservationPanel
        ? { ...state, reservationPanel: { ...state.reservationPanel, rateCatalogOpen: action.open } }
        : state;
    case 'setViewingId':
      return state.customerModal
        ? { ...state, customerModal: { ...state.customerModal, viewingId: action.open } }
        : state;
    case 'setWestonOption':
      return { ...state, weston: { ...state.weston, ...action.patch } };
    case 'patchCustomer':
      return {
        ...state,
        customerEdits: {
          ...state.customerEdits,
          [action.customerId]: { ...state.customerEdits[action.customerId], ...action.patch },
        },
      };
    case 'toggleLeftPanel':
      return { ...state, leftPanelCollapsed: action.collapsed ?? !state.leftPanelCollapsed };
    case 'openModal':
      return { ...state, modal: action.modal, contextMenu: null };
    case 'closeModal':
      return { ...state, modal: null };
    case 'openReservation': {
      // Clicking another booking switches the panel; the same booking keeps its tab.
      const same = state.reservationPanel?.bookingId === action.bookingId;
      return {
        ...state,
        contextMenu: null,
        reservationPanel: {
          bookingId: action.bookingId,
          tab: action.tab ?? (same ? state.reservationPanel!.tab : 'players'),
          playerIndex: action.playerIndex ?? (same ? state.reservationPanel!.playerIndex : 0),
          ...(state.reservationPanel?.presentation && { presentation: state.reservationPanel.presentation }),
        },
      };
    }
    case 'startWalkIn':
      return {
        ...state,
        bookings: [...state.bookings, action.booking],
        view: 'tee',
        currentDate: DEMO_TODAY(),
        flowMode: '',
        currentCategory: null,
        modal: null,
        contextMenu: null,
        reservationPanel: {
          bookingId: action.booking.id,
          tab: 'players',
          playerIndex: 0,
          ...(state.reservationPanel?.presentation && { presentation: state.reservationPanel.presentation }),
        },
      };
    case 'setReservationTab':
      return state.reservationPanel
        ? {
            ...state,
            reservationPanel: {
              ...state.reservationPanel,
              tab: action.tab,
              playerIndex: action.playerIndex ?? state.reservationPanel.playerIndex,
            },
          }
        : state;
    case 'selectReservationPlayer':
      return state.reservationPanel
        ? { ...state, reservationPanel: { ...state.reservationPanel, playerIndex: action.playerIndex } }
        : state;
    case 'closeReservation':
      return { ...state, reservationPanel: null };
    case 'openContextMenu':
      return { ...state, contextMenu: action.menu };
    case 'closeContextMenu':
      return { ...state, contextMenu: null };
    case 'toast':
      return { ...state, toast: action.message };
    case 'applyUrl': {
      // A URL never describes the whole app — only what a link can say. Fields the patch
      // omits (chiefly `modal`, which is absent from a link with no dialog) are reset to
      // their neutral value so pressing Back actually closes a dialog rather than leaving
      // it open.
      //
      // The sheet is session data, not navigation: on the same club, Back / Forward keeps
      // `bookings` (moves, check-ins, new tee times, generated days), `generatedDates`,
      // the course layout, and everything else the patch doesn't name — `addedGolfers`,
      // `timeNotes`, `timePrices`, the cart. `hashToState(hash, session)` already leaves the
      // sheet out; this holds the line for any patch that still carries one. Only a patch
      // for a *different* club re-homes: its bookings and courses replace the session's,
      // and `generatedDates` resets with them — a day filled on the old club would
      // otherwise read as generated and stay empty on the new one.
      const { bookings, courses, generatedDates, ...rest } = action.patch;
      const rehome = action.patch.venueId !== undefined && action.patch.venueId !== state.venueId;
      const applied: PosState = {
        ...state,
        modal: null,
        reservationPanel: null,
        // Reset for the same reason as `modal`: a link with no `cust=` means the record is
        // closed, so Back out of one has to close it rather than leave it floating over the
        // sheet it no longer belongs to.
        customerModal: null,
        contextMenu: null,
        sidebarOpen: false,
        sidebarCourse: null,
        // Same reason again: a link with no `nav=`, `sheet-settings=` or `from-res=` means
        // those are closed. Without the reset the navigation stayed open across every
        // subsequent link and its flag accumulated in the URL.
        navOpen: false,
        teeSheetSettingsOpen: false,
        returnToBooking: null,
        // The League view's way back from the register, likewise (V1 → V2, 100226).
        returnToLeague: null,
        // The panel, not the bookings: courts and bays are session data like the tee sheet's,
        // and must survive Back / Forward. Only what a link describes is reset.
        resourcePanel: null,
        // Likewise the restaurant: the open tab is navigation, the tabs themselves are the day.
        activeTabId: null,
        // A link that names no room means the first one, as the encoder omits it only then.
        floorRoomId: state.floor[0]?.id ?? state.floorRoomId,
        floorTableId: null,
        // Wave 3: what each back-office screen has open is navigation; the records are the day.
        selectedOrderNumber: null,
        selectedEventId: null,
        selectedCustomerId: null,
        activeCountId: null,
        multiSelectActive: false,
        multiSelectIds: [],
        timeSelect: null,
        ...rest,
        ...(rehome && {
          bookings: bookings ?? venueBookings(action.patch.venueId!),
          courses: courses ?? venue(action.patch.venueId!).courses.map((c) => ({ ...c })),
          generatedDates: generatedDates ?? [],
        }),
      };
      return rehome && state.rowPriceWins ? freezePaid(applied) : applied;
    }

    // ─── Cart ─────────────────────────────────────────────────────────────
    case 'addItem': {
      const golferName = state.selectedGolfer?.name;
      const cart = cartLogic.addItem(state.cart, action.name, action.price, golferName);
      // Ringing a round with no active flow implicitly starts a walk-in.
      const flowMode =
        !state.flowMode && cartLogic.isCheckInItem(action.name) ? 'walkin' : state.flowMode;
      return { ...state, cart, flowMode };
    }
    case 'addRawItem':
      return { ...state, cart: [...state.cart, action.item] };
    case 'changeQty':
      return detachEmptyOrder(state, cartLogic.changeQty(state.cart, action.index, action.delta));
    case 'removeItem':
      return detachEmptyOrder(state, cartLogic.removeItem(state.cart, action.index));
    case 'addPlayer':
      return { ...state, cart: cartLogic.addPlayer(state.cart, action.itemIndex) };
    case 'removePlayer':
      return { ...state, cart: cartLogic.removePlayer(state.cart, action.itemIndex) };
    case 'updatePlayer':
      return {
        ...state,
        cart: cartLogic.updatePlayer(
          state.cart,
          action.itemIndex,
          action.playerIndex,
          action.patch,
        ),
      };
    case 'togglePlayerModifier':
      return {
        ...state,
        cart: cartLogic.togglePlayerModifier(
          state.cart,
          action.itemIndex,
          action.playerIndex,
          action.modName,
        ),
      };
    case 'attachTeeTime': {
      const idx = checkInIndex(state.cart);
      if (idx === -1) return state;
      const cart = state.cart.map((item, i) =>
        i === idx
          ? { ...item, teeTime: action.teeTime, is18HFront: Boolean(action.back9) }
          : item,
      );
      // An 18-hole reservation carries a second line for the back nine, priced the
      // same, so the crossover slot is visible on the order and the receipt.
      if (action.back9) {
        const front = cart[idx];
        cart.push({
          ...front,
          teeTime: action.back9,
          is18HFront: false,
          is18HBack: true,
        });
      }
      return { ...state, cart };
    }
    case 'clearOrder': {
      // A split tender that will not be finished is unwound first: the gift card gets its money back
      // and the ledger shows it refunded, rather than money taken for an order that never completed.
      const base = unwindSplitTender(state);
      // Seats go with the order they were on.
      return {
        ...base,
        payingAccountId: null,
        payingEventId: null,
        // A tab loaded to be paid and then cleared is not paid: it stays open, untouched.
        payingTabId: null,
        cart: [],
        orderSeats: null,
        selectedGolfer: null,
        selectedBookingId: null,
        flowMode: '',
        additionalGolfers: [],
        currentCategory: null,
        orderScenario: null,
        lastPayment: null,
        modal: null,
      };
    }
    case 'setFlowMode':
      return { ...state, flowMode: action.mode };
    case 'stepReservation': {
      // "Next in line" — Weston liked the idea of moving booking to booking without closing
      // the panel: "if you're just moving fast, you're boom, boom, boom, going through."
      // Ordered by tee time across the courses in view, empty slots skipped, stopping at the
      // ends rather than wrapping — a silent jump back to the morning is disorienting.
      const panel = state.reservationPanel;
      if (!panel) return state;
      // Visible courses only, matching the arrows that dispatch this — stepping to a tee time
      // on a hidden course moves the panel to something the sheet behind it cannot show.
      const onScreen = new Set(state.courses.filter((c) => c.visible).map((c) => c.id));
      const day = dayBookings(state)
        .filter((x) => x.pay !== 'block' && x.pay !== 'event' && onScreen.has(x.course))
        .sort((x, y) => x.timeMin - y.timeMin || x.course.localeCompare(y.course) || x.slot - y.slot);
      const at = day.findIndex((x) => x.id === panel.bookingId);
      const next = day[at + action.delta];
      if (at < 0 || !next) return state;
      return { ...state, reservationPanel: { ...panel, bookingId: next.id, tab: 'players', playerIndex: 0 } };
    }
    case 'rebuildOrderSeats': {
      // Reprice the seats the order already holds, after the reservation changed under it.
      // Deliberately not `loadBooking`: that rebuilds the whole booking, which would quietly
      // undo a split bill.
      const b = state.bookings.find((x) => x.id === action.bookingId);
      if (!b || !state.orderSeats) return state;
      const extras = state.cart.filter((i) => !i.isCheckIn && !i.isTax && i.name !== 'Taxes');
      return {
        ...state,
        cart: [
          ...cartLogic.buildTeeTimeCart(b, state.courses, rateContext(state), state.orderSeats),
          ...extras,
        ],
      };
    }
    case 'addSeatToOrder': {
      const b = state.bookings.find((x) => x.id === action.bookingId);
      if (!b) return state;
      // Adding a seat to a different booking's order starts a fresh one; adding to the same
      // booking tops it up and keeps the retail and F&B lines alone.
      const same = state.selectedBookingId === b.id;
      const seats = [...new Set([...(same ? (state.orderSeats ?? []) : []), action.seat])];
      const extras = same ? state.cart.filter((i) => !i.isCheckIn && !i.isTax && i.name !== 'Taxes') : [];
      return {
        ...state,
        // The rail comes back the moment something lands in the order: an order you cannot see
        // is one nobody checks before charging it.
        leftPanelCollapsed: false,
        selectedBookingId: b.id,
        orderSeats: seats,
        cart: [...cartLogic.buildTeeTimeCart(b, state.courses, rateContext(state), seats), ...extras],
        orderScenario: same ? state.orderScenario : null,
        lastPayment: same ? state.lastPayment : null,
      };
    }
    case 'removeSeatFromOrder': {
      const b = state.bookings.find((x) => x.id === action.bookingId);
      if (!b || state.selectedBookingId !== b.id) return state;
      // A whole-booking order (`null`) is every seat; taking one off leaves the rest.
      const held = state.orderSeats ?? b.playerStates.map((_, i) => i);
      const seats = held.filter((s) => s !== action.seat);
      const extras = state.cart.filter((i) => !i.isCheckIn && !i.isTax && i.name !== 'Taxes');
      if (seats.length) {
        return { ...state, orderSeats: seats, cart: [...cartLogic.buildTeeTimeCart(b, state.courses, rateContext(state), seats), ...extras] };
      }
      // The last seat off: the golf leaves the order, and any retail stays as a plain order.
      return { ...state, orderSeats: null, selectedBookingId: extras.length ? state.selectedBookingId : null, cart: extras };
    }
    case 'payOrderSeats': {
      const b = state.bookings.find((x) => x.id === action.bookingId);
      if (!b || state.selectedBookingId !== b.id) return state;
      const seats = state.orderSeats ?? b.playerStates.map((_, i) => i);
      const bookings = state.bookings.map((x) =>
        x.id === b.id ? { ...x, playerStates: x.playerStates.map((p, i) => (seats.includes(i) && !p.noShow ? checkInPlayer(p) : p)) } : x,
      );
      return { ...state, bookings, view: 'pos', leftPanelCollapsed: false, reservationPanel: null, modal: { kind: 'checkout' } };
    }
    case 'loadBooking': {
      const b = state.bookings.find((x) => x.id === action.bookingId);
      if (!b) return state;
      // Loading the booking that is already on the order again — "Check in & pay" after
      // "Edit reservation" — rebuilds only its golf: the retail and F&B lines stay.
      const same = state.selectedBookingId === b.id;
      const extras = same ? state.cart.filter((i) => !i.isCheckIn && !i.isTax && i.name !== 'Taxes') : [];
      return {
        ...state,
        view: 'pos',
        leftPanelCollapsed: false,
        selectedBookingId: b.id,
        selectedGolfer: null,
        flowMode: '',
        // Check in & pay tops the order up to the whole booking rather than rebuilding it, so
        // seats added one at a time keep whatever was done to them.
        orderSeats: null,
        cart: [...cartLogic.buildTeeTimeCart(b, state.courses, rateContext(state)), ...extras],
        orderScenario: same ? state.orderScenario : null,
        lastPayment: same ? state.lastPayment : null,
        reservationPanel: null,
      };
    }
    case 'selectGolfer':
      return { ...state, selectedGolfer: action.golfer };
    case 'addAdditionalGolfer':
      return { ...state, additionalGolfers: [...state.additionalGolfers, action.golfer] };
    case 'removeAdditionalGolfer':
      return {
        ...state,
        additionalGolfers: state.additionalGolfers.filter((_, i) => i !== action.index),
      };
    case 'setBookingGolfer':
      return { ...state, bookingGolfer: action.golfer };
    case 'addGolfer':
      return { ...state, addedGolfers: [...state.addedGolfers, action.golfer] };
    case 'recordPayment': {
      // A split check (Nov 26): a payment that settles one part but not the order is that part — the
      // order stays open for the next. Every tender pays `dueNow`, so this is where a part is told apart.
      if (state.checkSplit) {
        const share = Math.round((action.amount - (action.tip ?? 0) - (action.surcharge ?? 0)) * 100) / 100;
        if (share < amountDue(state) - 0.005) {
          return reducer(state, { type: 'payPart', method: action.method, amount: share, ref: action.ref, tip: action.tip, surcharge: action.surcharge });
        }
      }
      // Three slices react to a payment, and two of them touch customer records. Each runs on the
      // one before's result — never beside it — so none can silently undo another (V1 → V2, Wave 3).
      const orderNumber = paidOrderNumber(state);
      const core: PosState = {
        ...state,
        // The booking behind the order is now paid: every seat that was charged is marked,
        // so reopening it doesn't ask for the same money twice.
        bookings: state.selectedBookingId
          ? state.bookings.map((b) => (b.id === state.selectedBookingId ? markChargedPaid(b, state.cart) : b))
          : state.bookings,
        // Courts and bays paid on this order, found by the id their line carries.
        resourceBookings: (() => {
          const paid = new Set(state.cart.map((i) => i.resourceBookingId).filter(Boolean));
          return paid.size
            ? state.resourceBookings.map((b) => (paid.has(b.id) ? { ...b, paid: true } : b))
            : state.resourceBookings;
        })(),
        lastPayment: {
          method: action.method,
          amount: action.amount,
          time: demoNow().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        },
      };
      // Gift cards on the order exist from this moment, not before (Wave 1).
      const gifted: PosState = { ...core, ...issueGiftCardsOnPayment(core) };
      // The payment ledger, and a tab being paid is closed — its table is free (Wave 2).
      const ledgered: PosState = {
        ...gifted,
        ...recordRestaurantPayment(gifted, { method: action.method, amount: action.amount, tip: action.tip, surcharge: action.surcharge, orderNumber, ref: action.ref }),
      };
      // The order kept whole, stock taken off the shelf, and what the tender drew on (Wave 3).
      return recordOperationsPayment(ledgered, {
        method: action.method,
        amount: action.amount,
        tip: action.tip,
        surcharge: action.surcharge,
        ref: action.ref,
        paymentId: ledgered.payments.at(-1)!.id,
        orderNumber,
      });
    }

    // ─── Tee sheet ────────────────────────────────────────────────────────
    case 'setDate':
      return { ...state, currentDate: action.date };
    case 'shiftDate': {
      const d = new Date(state.currentDate);
      d.setDate(d.getDate() + action.days);
      return { ...state, currentDate: d };
    }
    case 'setTeeSheetMode':
      return { ...state, teeSheetMode: action.mode };
    case 'setShift':
      return { ...state, shift: action.shift };
    case 'patchSettings':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'resetSettings':
      return { ...state, settings: { ...DEFAULT_TEE_SHEET_SETTINGS } };
    case 'patchCourse':
      return {
        ...state,
        courses: state.courses.map((c) =>
          c.id === action.courseId ? { ...c, ...action.patch } : c,
        ),
      };
    case 'showAllCourses':
      return { ...state, courses: state.courses.map((c) => ({ ...c, visible: true })) };
    case 'focusCourse':
      return {
        ...state,
        courses: state.courses.map((c) => ({ ...c, visible: c.id === action.courseId })),
      };
    case 'openSidebar':
      return { ...state, sidebarOpen: true, sidebarCourse: action.courseId ?? null };
    case 'closeSidebar':
      return { ...state, sidebarOpen: false, sidebarCourse: null };
    case 'setNavOpen':
      return { ...state, navOpen: action.open };
    case 'setTransportFromRow':
      return state.transportFromRow === action.on ? state : { ...state, transportFromRow: action.on };
    case 'setBuckCheckout':
      return state.buckCheckout === action.on ? state : { ...state, buckCheckout: action.on };
    case 'openPaidOrder':
      // Same handoff as "Open in register", plus a breadcrumb back to the reservation.
      return { ...reducer(state, { type: 'loadBooking', bookingId: action.bookingId }), returnToBooking: action.bookingId };
    case 'clearReturnToBooking':
      return { ...state, returnToBooking: null };

    // ─── Courts and bays (V1 → V2) ─────────────────────────────────────────
    case 'seedResourceDay': {
      const key = `${action.kind}|${action.date}`;
      if (state.resourceSeeded.includes(key)) return state;
      // "Now" only means something on the demo's own day; any other day is all future or all
      // past, and the seed treats both as not-yet-started.
      const now = demoNow();
      const nowMin = action.date === toDateStr(DEMO_TODAY()) ? now.getHours() * 60 + now.getMinutes() : null;
      return {
        ...state,
        resourceBookings: [...state.resourceBookings, ...seedResourceDay(action.kind, action.date, nowMin)],
        resourceSeeded: [...state.resourceSeeded, key],
      };
    }
    case 'createResourceBooking':
      return {
        ...state,
        resourceBookings: [...state.resourceBookings, action.booking],
        resourcePanel: { bookingId: action.booking.id },
      };
    case 'patchResourceBooking':
      return {
        ...state,
        resourceBookings: state.resourceBookings.map((b) => (b.id === action.id ? { ...b, ...action.patch } : b)),
      };
    case 'removeResourceBooking':
      return {
        ...state,
        resourceBookings: state.resourceBookings.filter((b) => b.id !== action.id),
        resourcePanel: state.resourcePanel?.bookingId === action.id ? null : state.resourcePanel,
        // A booking that is gone cannot still be on the order — the live one, or one parked
        // on hold. Scrubbing only the live cart would let resuming a held order revive a
        // charge for a court that was cancelled while it waited.
        cart: state.cart.filter((i) => i.resourceBookingId !== action.id),
        heldOrders: state.heldOrders.map((h) =>
          h.order.cart.some((i) => i.resourceBookingId === action.id)
            ? { ...h, order: { ...h.order, cart: h.order.cart.filter((i) => i.resourceBookingId !== action.id) } }
            : h,
        ),
      };
    case 'openResourceBooking':
      return { ...state, resourcePanel: { bookingId: action.bookingId }, contextMenu: null };
    case 'closeResourcePanel':
      return { ...state, resourcePanel: null };
    case 'setResourceShown': {
      const others = state.hiddenResources.filter((id) => id !== action.resourceId);
      return { ...state, hiddenResources: action.shown ? others : [...others, action.resourceId] };
    }
    case 'showAllResources': {
      const ofKind = new Set(resourcesOf(action.kind).map((r) => r.id));
      return { ...state, hiddenResources: state.hiddenResources.filter((id) => !ofKind.has(id)) };
    }
    case 'checkInResource': {
      // The tee time's Check in & pay, for a court or a bay: check the party in, put the
      // booking on the order, and hand over to the register. Already on the order means the
      // line is refreshed rather than added twice — a duration changed after the first tap
      // should change the charge, not add a second one.
      const b = state.resourceBookings.find((x) => x.id === action.id);
      if (!b) return state;
      const line = resourceCartLine(b);
      const onOrder = state.cart.some((i) => i.resourceBookingId === b.id);
      return {
        ...state,
        resourceBookings: state.resourceBookings.map((x) => (x.id === b.id ? { ...x, checkedIn: true } : x)),
        cart: onOrder
          ? state.cart.map((i) => (i.resourceBookingId === b.id ? line : i))
          : [...state.cart, line],
        resourcePanel: null,
        view: 'pos',
        leftPanelCollapsed: false,
      };
    }
    case 'setTeeSheetSettings':
      // Opening settings from the nav has to close the nav, or the panel opens behind it.
      return { ...state, teeSheetSettingsOpen: action.open, navOpen: false };

    // ─── Bookings ─────────────────────────────────────────────────────────
    case 'addBookings':
      return { ...state, bookings: [...state.bookings, ...action.bookings] };
    case 'fillDemoDay':
      if (state.generatedDates.includes(action.date)) return state;
      return {
        ...state,
        bookings: [...state.bookings, ...action.bookings],
        generatedDates: [...state.generatedDates, action.date],
      };
    case 'patchBooking': {
      const bookings = state.bookings.map((b) =>
        b.id === action.bookingId ? { ...b, ...action.patch } : b,
      );
      const next = { ...state, bookings };
      // A split order follows the reservation it was built from.
      //
      // Seats added one at a time were priced when they were added and never again, so
      // comping a seat already on the order left the rail charging the old amount until
      // Check in & pay rebuilt everything. The phone had a re-sync for this on its order
      // screen; the terminal had none, and a fix that only works on one device is half a fix.
      // Repricing here covers both, because both edit through this action.
      if (!state.orderSeats || state.selectedBookingId !== action.bookingId) return next;
      const b = bookings.find((x) => x.id === action.bookingId);
      if (!b) return next;
      const extras = state.cart.filter((i) => !i.isCheckIn && !i.isTax && i.name !== 'Taxes');
      return {
        ...next,
        cart: [...cartLogic.buildTeeTimeCart(b, state.courses, rateContext(next), state.orderSeats), ...extras],
      };
    }
    case 'patchBookings': {
      const ids = new Set(action.bookingIds);
      return {
        ...state,
        bookings: state.bookings.map((b) => (ids.has(b.id) ? { ...b, ...action.patch } : b)),
      };
    }
    case 'deleteBookings': {
      const ids = new Set(action.bookingIds);
      return {
        ...state,
        bookings: state.bookings.filter((b) => !ids.has(b.id)),
        multiSelectIds: state.multiSelectIds.filter((id) => !ids.has(id)),
        selectedBookingId: ids.has(state.selectedBookingId ?? '')
          ? null
          : state.selectedBookingId,
        reservationPanel: ids.has(state.reservationPanel?.bookingId ?? '')
          ? null
          : state.reservationPanel,
      };
    }
    case 'deleteWhere':
      return { ...state, bookings: state.bookings.filter((b) => !action.predicate(b)) };

    // ─── Multi-select ─────────────────────────────────────────────────────
    case 'enterMultiSelect':
      return {
        ...state,
        multiSelectActive: true,
        multiSelectIds: action.seedId ? [action.seedId] : [],
        contextMenu: null,
      };
    case 'exitMultiSelect':
      return { ...state, multiSelectActive: false, multiSelectIds: [] };
    case 'toggleMultiSelect': {
      const has = state.multiSelectIds.includes(action.bookingId);
      return {
        ...state,
        multiSelectIds: has
          ? state.multiSelectIds.filter((id) => id !== action.bookingId)
          : [...state.multiSelectIds, action.bookingId],
      };
    }
    case 'setMultiSelect':
      return { ...state, multiSelectIds: action.ids };

    // ─── Alt: picking times, and moving reservations (Dec 23 call) ────────
    case 'setTimeSelect':
      return { ...state, timeSelect: action.times, contextMenu: null, ...(action.times && { sheetClip: null, multiSelectActive: false, multiSelectIds: [] }) };
    case 'toggleTimeSelect': {
      const picked = state.timeSelect ?? [];
      const times = picked.includes(action.timeMin) ? picked.filter((t) => t !== action.timeMin) : [...picked, action.timeMin].sort((a, b) => a - b);
      return { ...state, timeSelect: times };
    }
    case 'setSheetClip':
      // An open spot is what a copied reservation needs next, so the calendar comes up.
      return { ...state, sheetClip: action.clip, sheetUndo: null, ...(action.clip && { teeSheetMode: 'cal', timeSelect: null, reservationPanel: null }) };
    case 'moveBookings': {
      const rates = rateContext(state);
      const before = new Map(state.bookings.map((b) => [b.id, b]));
      // Players split off a reservation carry their seat state with them, which is how the new
      // reservation finds the one they paid on. A copy starts with fresh, unpaid seats.
      const origin = (b: Booking) => state.bookings.find((x) => x.playerStates.some((p) => b.playerStates.includes(p)));
      const written = new Map(
        action.bookings.map((b) => {
          const from = origin(b);
          return [b.id, from ? keepPaidFees(from, b, rates, rates) : b];
        }),
      );
      const restore = action.bookings.flatMap((b) => before.get(b.id) ?? []);
      const remove = action.bookings.filter((b) => !before.has(b.id)).map((b) => b.id);
      return withOrderRepriced({
        ...state,
        bookings: [...state.bookings.map((b) => written.get(b.id) ?? b), ...remove.map((id) => written.get(id)!)],
        sheetClip: null,
        sheetUndo: { label: action.label, restore, remove },
      }, (b) => written.has(b.id));
    }
    case 'undoMove': {
      if (!state.sheetUndo) return state;
      const back = new Map(state.sheetUndo.restore.map((b) => [b.id, b]));
      const gone = new Set(state.sheetUndo.remove);
      return withOrderRepriced({
        ...state,
        bookings: state.bookings.filter((b) => !gone.has(b.id)).map((b) => back.get(b.id) ?? b),
        reservationPanel: gone.has(state.reservationPanel?.bookingId ?? '') ? null : state.reservationPanel,
        sheetUndo: null,
      }, (b) => back.has(b.id));
    }
    case 'dismissUndo':
      return { ...state, sheetUndo: null };
    case 'setRowPriceWins':
      if (state.rowPriceWins === action.on) return state;
      if (!action.on) return { ...state, rowPriceWins: false };
      return withOrderRepriced(freezePaid({ ...state, rowPriceWins: true, timePrices: { ...dynamicPrices(), ...state.timePrices } }), (b) => Boolean(dynamicPrices()[bookingRowKey(b)]));

    // ─── Annotations ──────────────────────────────────────────────────────
    case 'setTimeNote': {
      const timeNotes = { ...state.timeNotes };
      if (action.note) timeNotes[action.key] = action.note;
      else delete timeNotes[action.key];
      return { ...state, timeNotes };
    }
    case 'setTimePrice': {
      const timePrices = { ...state.timePrices };
      // Alt: taking a staff price off brings the partner's price back.
      const price = action.price ?? (state.rowPriceWins ? dynamicPrices()[action.key] : undefined);
      if (price) timePrices[action.key] = price;
      else delete timePrices[action.key];
      if (!state.rowPriceWins) return { ...state, timePrices };
      const was = rateContext(state);
      const now = { ...was, timePrices };
      return withOrderRepriced({
        ...state,
        timePrices,
        bookings: state.bookings.map((b) => (bookingRowKey(b) === action.key ? keepPaidFees(b, b, was, now) : b)),
      }, (b) => bookingRowKey(b) === action.key);
    }

    // ─── List filters ─────────────────────────────────────────────────────
    case 'patchListFilters':
      return { ...state, listFilters: { ...state.listFilters, ...action.patch } };
    case 'clearListFilters':
      return { ...state, listFilters: { ...emptyListFilters } };

    default:
      if (isRestaurantAction(action)) return restaurantReducer(state, action);
      if (isOperationsAction(action)) return operationsReducer(state, action);
      if (isLeagueAction(action)) return leagueReducer(state, action, reducer);
      if (isCheckoutAction(action)) return checkoutReducer(state, action);
      if (isSettingsAction(action))
        return settingsReducer(state, action, demoNow().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }));
      return isRegisterExtrasAction(action)
        ? registerExtrasReducer(state, action, (s) => reducer(s, { type: 'clearOrder' }))
        : state;
  }
}

/**
 * After a line edit: if no round is left on the order, it no longer belongs to the booking
 * it was loaded from. Without this the order kept `selectedBookingId` (and its tax row) after
 * the round was removed, so the tee sheet still showed the booking attached and the Pay
 * button still charged its tax.
 */
function detachEmptyOrder(state: PosState, cart: CartItem[]): PosState {
  if (cart.some((i) => i.isCheckIn) || !state.selectedBookingId) return { ...state, cart };
  return { ...state, cart: cartLogic.dropOrphanTax(cart), selectedBookingId: null };
}

/** Mark the seats a payment covered as paid; the booking is paid once nobody owes. */
function markChargedPaid(b: Booking, cart: CartItem[]): Booking {
  const round = cart.find((i) => i.isCheckIn);
  if (!round?.players) return b;
  const playerStates = b.playerStates.map((p, i) =>
    round.players![i] && !round.players![i].noShow && !p.noShow ? { ...p, paid: true } : p,
  );
  const settled = playerStates.every((p) => p.paid || p.noShow);
  return { ...b, playerStates, pay: settled ? 'paid' : b.pay };
}

// ─── Selectors ──────────────────────────────────────────────────────────────

// `golferRoster` and `rateContext` live in `./rate-context`, so the slices can price a booking
// without importing the store. Re-exported: every caller still finds them here.
export { golferRoster, rateContext } from './rate-context';
import { rateContext } from './rate-context';

/** The booking backing the current order, if it came from the tee sheet. */
export const selectedBooking = (s: PosState): Booking | null =>
  s.bookings.find((b) => b.id === s.selectedBookingId) ?? null;

/** Bookings on the currently-viewed date. */
export const dayBookings = (s: PosState): Booking[] => {
  const dateStr = toDateStr(s.currentDate);
  return s.bookings.filter((b) => b.date === dateStr);
};

/** Visible courses, in configured order. */
export const visibleCourses = (s: PosState): Course[] => s.courses.filter((c) => c.visible);

/** Total golfers booked today, excluding blocks and league events. */
export const dayGolferCount = (s: PosState): number =>
  dayBookings(s).reduce(
    (sum, b) => (b.pay === 'block' || b.pay === 'event' ? sum : sum + b.players),
    0,
  );

/** Key for the time-note and time-price maps. Lives in `logic/rates`, which prices by it. */
export { timeRowKey };

/** How many players a booking has that are not marked no-show. */
export const activePlayers = (b: Booking): number =>
  b.players - (b.playerStates ?? []).filter((p) => p.noShow).length;

/** Transport mode chosen by the majority of a cart line's players. */
export function dominantTransport(players: CartPlayer[] | undefined): Transport {
  if (!players?.length) return 'walking';
  const counts = players.reduce<Record<string, number>>((acc, p) => {
    acc[p.transport] = (acc[p.transport] ?? 0) + 1;
    return acc;
  }, {});
  if (counts.cart) return 'cart';
  if (counts.push) return 'push';
  return 'walking';
}
