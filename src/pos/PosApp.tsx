import { Suspense, lazy, useLayoutEffect } from 'react';
import { Box, Snackbar } from '@mui/material';
import { elevation, md3, radius } from '../theme/tokens';
import { useDevice, useTabletFrame } from './device-context';
import { ContextMenus } from './components/ContextMenus';
import { LeftPanel } from './components/LeftPanel';
import { railBesidePanel } from './state/order-seats';
import type { MainView } from './types';
import { NavOverlay } from './components/NavOverlay';
import { ResourcePanel } from './components/ResourcePanel';
import { ResourceSheetView } from './components/ResourceSheetView';
import { OrdersTipsView } from './components/restaurant/OrdersTipsView';
import { QuickOrderView } from './components/restaurant/QuickOrderView';
import { ReservationsView } from './components/restaurant/ReservationsView';
import { TableChartView } from './components/restaurant/TableChartView';
import { TablesView } from './components/restaurant/TablesView';
import { TabsView } from './components/restaurant/TabsView';
import { CustomersView } from './components/operations/CustomersView';
import { EventsView } from './components/operations/EventsView';
import { GiftCardsView } from './components/operations/GiftCardsView';
import { InventoryView } from './components/operations/InventoryView';
import { OrderLookupView } from './components/operations/OrderLookupView';
import { SettingsView } from './components/operations/SettingsView';
import { ShiftView } from './components/operations/ShiftView';
import { SignInScreen } from './components/operations/SignInScreen';
import { TimeClockView } from './components/operations/TimeClockView';
import { LeagueView } from './components/league/LeagueView';
import { useEventBookings } from './state/use-event-bookings';
import { useEmptyRail } from './state/use-empty-rail';
import { TeeSheetSidebar } from './components/TeeSheetSidebar';
import { TeeSheetView } from './components/TeeSheetView';
// Alt, Dec 17: the 27-hole sheet (per-nine tee times, rotations spelled out) at the three nines.
import { TwentySevenTeeSheet } from './alt/twenty-seven/TwentySevenTeeSheet';
import { ModalHost } from './modals/ModalHost';

/**
 * The register, split out of the first load.
 *
 * The terminal opens on the tee sheet — the register is a place you go, not the place you
 * land, and in Weston's edition you now reach it through the reservation rather than by
 * clicking a tee time. It brings the item catalog, the modifier tables and the product imagery
 * with it, none of which the tee sheet touches. A story or a deep link that opens straight on
 * the register pays one fetch for it instead of every load paying for it up front.
 */
const PosView = lazy(() => import('./components/PosView').then((m) => ({ default: m.PosView })));
import { ReservationPanel } from './components/ReservationPanel';
import { CustomerModal } from './components/CustomerModal';
import { CartSignoutModal } from './components/CartSignout';
import type { PosState } from './state/pos-store';
import { PosProvider, usePos } from './state/PosProvider';
import { useUrlSync } from './state/useUrlSync';
import { useDemoDayFill } from './state/use-demo-day-fill';
import { EditionProvider, useAlt, useV1V2, useWestonEdits } from './edition';
import type { Edition } from './edition';

/**
 * The Birdie POS prototype.
 *
 * Two views inside one fixed device frame: the register (left panel + catalog) and the
 * tee sheet (left panel + grid or list). The left panel is shared and persistent —
 * that's the whole interaction model, because an operator moves between "who's on the
 * sheet" and "what are they buying" constantly, and losing the order in between would
 * be the single most costly thing this design could do.
 *
 * The frame is fixed at 1366×840 rather than responsive. This is a counter terminal
 * with known hardware, and the prototype it's ported from assumes those dimensions
 * throughout — a fluid layout would be a different design, not the same one scaled.
 */

/**
 * The device frame. Exported so Storybook screen stories can reuse it.
 *
 * `position: relative` with `overflow: hidden` is what lets a slide-over be clipped to the
 * terminal: the reservation panel and the day summary both position themselves against this
 * box, so they stop at the rounded corners instead of running to the edges of the browser
 * window. That matters the moment the window is bigger than 1366×840 and the terminal becomes
 * a letterboxed card on black.
 *
 * Dialogs are a different matter and deliberately still portal to `document.body`. Scoping
 * them in here was tried and reverted: MUI marks the container's ancestors `aria-hidden` while
 * a modal is open, so a dialog portalled *into* the app ends up inside an `aria-hidden`
 * subtree — invisible to a screen reader, and to any query that respects it.
 */
/** V1 → V2's screens that fill the stage, by view: the restaurant (Wave 2) and operations (Wave 3). */
const RESTAURANT_VIEWS: Partial<Record<MainView, () => React.ReactNode>> = {
  quickorder: () => <QuickOrderView />,
  tabs: () => <TabsView />,
  tables: () => <TablesView />,
  reservations: () => <ReservationsView />,
  orderstips: () => <OrdersTipsView />,
  tablechart: () => <TableChartView />,
  // Operations (V1 → V2, Wave 3).
  customers: () => <CustomersView />,
  orderlookup: () => <OrderLookupView />,
  timeclock: () => <TimeClockView />,
  giftcards: () => <GiftCardsView />,
  events: () => <EventsView />,
  inventory: () => <InventoryView />,
  shift: () => <ShiftView />,
  // Settings (V1 → V2).
  settings: () => <SettingsView />,
};

export function PosShell({ children }: { children: React.ReactNode }) {
  // The frame is the chosen device's viewport, or the 1366×840 design canvas with no device
  // (see `device-context.tsx`). With a device it never squeezes to the window: a device is a
  // fixed size, and the stage around it scales it down whole instead (`DeviceStage`).
  const frame = useTabletFrame();
  const onDevice = Boolean(useDevice());
  return (
    <Box
      data-pos-shell
      data-frame={`${frame.width}x${frame.height}`}
      sx={{
        width: frame.width,
        height: frame.height,
        maxWidth: onDevice ? undefined : '100%',
        flexShrink: onDevice ? 0 : undefined,
        bgcolor: md3.surface,
        borderRadius: `${radius.lg}px`,
        display: 'flex',
        overflow: 'hidden',
        boxShadow: '0 8px 32px rgba(0,0,0,.4)',
        position: 'relative',
        color: md3.onSurface,
      }}
    >
      {children}
    </Box>
  );
}

/**
 * Mounts the URL sync. A component rather than a call in `PosAppBody` because hooks can't
 * be conditional, and only the hosted prototype wants this — Storybook owns its own URL,
 * and a story rewriting the hash would fight the addressbar it already uses to track which
 * story is open.
 */
function UrlSync() {
  const { state, dispatch } = usePos();
  useUrlSync(state, dispatch);
  return null;
}

/** Everything inside the frame — assumes a `PosProvider` above it. */
export function PosAppBody({ syncUrl }: { syncUrl?: boolean } = {}) {
  const { state, dispatch } = usePos();
  // Weston Edits: any date within a year of today gets a generated tee sheet. Here rather
  // than in the tee sheet so everything that reads the viewed day — grid, list, the day
  // summary, the register's tee-time picker — sees the same filled day.
  // V1 → V2, Wave 3: an event's outing on the tee sheet — only in the edition that has events.
  // Before the day fill: both are layout effects in one commit, and the outing has to claim its
  // day first, or a link straight to May 30 generates an ordinary Saturday over it.
  const v1v2 = useV1V2();
  const alt = useAlt();
  useEventBookings(v1v2);
  // V1 → V2, 100226: an empty order keeps the rail tucked away; the first line opens it.
  useEmptyRail(v1v2);
  // V1 → V2, 100226: what a row shows is what the order charges.
  useLayoutEffect(() => {
    dispatch({ type: 'setTransportFromRow', on: v1v2 });
    // V1 → V2, Nov 26: checkout prices by Buck — per-line tax, service charges, discounts.
    dispatch({ type: 'setBuckCheckout', on: v1v2 });
  }, [v1v2, dispatch]);
  useDemoDayFill(useWestonEdits());
  // V1 → V2's screens exist only in V1 → V2. The nav already dims their tiles elsewhere, but a
  // route resolves in any edition — so `#/courts` used to draw the court sheet inside Weston
  // Edits and the base prototypes. A view this edition does not have falls back to the tee sheet.
  const v1v2View =
    state.view === 'courts' || state.view === 'bays' || state.view === 'league' || Boolean(RESTAURANT_VIEWS[state.view]);
  const view = v1v2View && !v1v2 ? 'tee' : state.view;

  // A scrimmed reservation panel is modal: nothing behind it is usable until an action on the
  // panel itself dismisses it. The scrim alone only stops the mouse — Tab still walks straight
  // into the tee sheet behind it — so the background is marked `inert`, which takes it out of
  // the tab order, out of the accessibility tree and out of pointer events together.
  const panel = state.reservationPanel;
  // The court / bay panel always dims the sheet, so it makes the background inert the same way.
  // V1 → V2, 100226: the League view covers the terminal the same way.
  const leagueOpen = view === 'league';
  const panelIsModal =
    (Boolean(panel) && panel?.presentation !== 'modal' && panel?.backdrop !== 'squeeze') ||
    Boolean(state.resourcePanel) ||
    leagueOpen;
  const railLive = railBesidePanel(state, v1v2);

  return (
    <PosShell>
      {syncUrl && <UrlSync />}
      {/* `display: contents` so marking the background inert costs it no layout. */}
      {/* V1 → V2: the rail holding this reservation's order stays live beside the panel. */}
      <Box component="div" inert={(panelIsModal && !railLive) || undefined} sx={{ display: 'contents' }}>
        <LeftPanel />
      </Box>
      <Box component="div" inert={panelIsModal || undefined} sx={{ display: 'contents' }}>
        {view === 'pos' ? (
          // The fallback is a plain surface, not a spinner: the register's chunk resolves in a
          // frame or two off a warm cache, and a spinner that flashes reads worse than nothing.
          <Suspense fallback={<Box sx={{ flex: 1, bgcolor: md3.surface }} />}>
            <PosView />
          </Suspense>
        ) : view === 'courts' || view === 'bays' ? (
          // V1 → V2: one scheduler, configured per sheet — see `data/resources.ts`.
          <ResourceSheetView kind={view === 'courts' ? 'court' : 'bay'} />
        ) : leagueOpen ? (
          // V1 → V2, 100226: the League view covers the stage (below); nothing needs drawing under it.
          <Box sx={{ flex: 1, bgcolor: md3.surface }} />
        ) : RESTAURANT_VIEWS[view] ? (
          // V1 → V2, Wave 2: the restaurant.
          RESTAURANT_VIEWS[view]!()
        ) : alt && view === 'tee' && state.venueId === 'three-nines' ? (
          // Alt, Dec 17: all three nines on their own tee times, with the rotation spelled out.
          <TwentySevenTeeSheet syncUrl={syncUrl} />
        ) : (
          <TeeSheetView />
        )}
        <TeeSheetSidebar />
      </Box>

      <ReservationPanel />
      <ResourcePanel />
      {/* V1 → V2, 100226: a league's tee times, over the whole terminal. */}
      {leagueOpen && <LeagueView />}
      {/* The customer record layers over everything, including the reservation. */}
      <CustomerModal />
      {/* Above both: navigating away is the one action that outranks whatever is open. */}
      <NavOverlay />
      <CartSignoutModal />
      <ModalHost />
      <ContextMenus />
      {/* V1 → V2, Wave 3: nobody signed in covers everything, dialogs included. */}
      {v1v2 && <SignInScreen />}

      <Snackbar
        open={Boolean(state.toast)}
        message={state.toast ?? ''}
        onClose={() => dispatch({ type: 'toast', message: null })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{
          position: 'absolute',
          '& .MuiSnackbarContent-root': {
            bgcolor: md3.scrim,
            color: '#fff',
            fontSize: 13,
            fontWeight: 600,
            borderRadius: `${radius.sm}px`,
            boxShadow: elevation.e3,
            minWidth: 'auto',
          },
        }}
      />
    </PosShell>
  );
}

/**
 * The prototype, provider included.
 *
 * `initialState` lets a story or a deep link open the app in a specific condition — a
 * loaded booking, the tee sheet on a busy Saturday, a dialog already open.
 *
 * `syncUrl` mirrors state into the address bar and honours Back/Forward. The hosted
 * prototype turns it on; stories leave it off.
 */
export function PosApp({
  initialState,
  syncUrl,
  edition,
}: {
  initialState?: Partial<PosState>;
  syncUrl?: boolean;
  /** Which edition renders — see `edition.tsx`. Defaults to the build's own. */
  edition?: Edition;
}) {
  return (
    <EditionProvider edition={edition}>
      <PosProvider initialState={initialState}>
        <PosAppBody syncUrl={syncUrl} />
      </PosProvider>
    </EditionProvider>
  );
}

export default PosApp;
