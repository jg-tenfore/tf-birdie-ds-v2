import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, Tooltip, Typography } from '@mui/material';
import { grid as gridTokens, md3, noteColors, radius, shifts } from '../../theme/tokens';
import { DEMO_TODAY, demoNow, minutesOfDay } from '../data/bookings';
import { TIMES, formatTimeLabel, toDateStr } from '../data/courses';
import { moneyShort } from '../logic/cart';
import { openRuns } from '../logic/openings';
import { dayBookings, timeRowKey, visibleCourses } from '../state/pos-store';
import { usePos } from '../state/PosProvider';
import type { Booking, Course, TimeSlot } from '../types';
import { useAlt, useV1V2 } from '../edition';
import { playerName } from '../logic/reservation';
import { SheetDragLayer } from './SheetDragLayer';
import { clipBooking, useSheetMoves } from './use-sheet-moves';
import { CourseInfoCallout } from './CourseInfoCallout';
import { Icon, MemberDot } from './primitives';
import { Stack } from './Stack';
import { useOpenBooking } from './use-open-booking';
import { usePanelSqueeze, useScrollBookingIntoView } from './use-scroll-booking-into-view';

/**
 * The tee-sheet calendar grid.
 *
 * Structure is a time gutter plus one column *group* per visible course, each
 * `course.slots` cells wide. A booking occupies `players` consecutive cells
 * starting at `slot`, so a foursome renders as one wide chip and a single renders
 * narrow — the row reads as capacity at a glance without any numbers.
 *
 * Chip colour encodes payment state, not booking type: solid green is paid, white
 * with a green outline is unpaid, hatched grey is a no-show or rain check, orange
 * is refunded, hatched slate is a block, violet is a league event. That ordering
 * is deliberate — an operator working the counter needs "who still owes money"
 * before anything else.
 */
export function TeeSheetGrid() {
  const { state, dispatch } = usePos();
  const alt = useAlt();
  const courses = visibleCourses(state);
  const bookings = dayBookings(state);
  const scrollRef = useRef<HTMLDivElement>(null);
  /** The row holding the current time — the anchor the opening scroll measures from. */
  const nowRowRef = useRef<HTMLDivElement>(null);

  const shift = shifts[state.shift] ?? shifts.full;
  const shiftStart = shift.startH * 60 + shift.startM;
  const shiftEnd = shift.endH * 60 + shift.endM;
  const rowH = state.settings.compactMode ? gridTokens.rowHCompact : gridTokens.rowH;
  const isToday = DEMO_TODAY().toDateString() === state.currentDate.toDateString();

  const times = useMemo(
    () => TIMES.filter((t) => t.totalMin >= shiftStart && t.totalMin < shiftEnd),
    [shiftStart, shiftEnd],
  );

  // Index bookings by course + time so each cell is an O(1) lookup rather than a
  // scan — at 91 rows × 3 courses × 4 slots that difference is visible.
  const byCell = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      const key = `${b.course}:${b.timeMin}`;
      const list = map.get(key);
      if (list) list.push(b);
      else map.set(key, [b]);
    }
    return map;
  }, [bookings]);

  /**
   * The rows actually drawn.
   *
   * `hideEmpty` removes rows, and the full-day view inserts band separators between them,
   * so the sheet's pixel height is not `rows × rowH`. Anything positioned against the grid
   * has to be measured from this list rather than computed from the start hour.
   */
  const visibleTimes = useMemo(() => {
    if (!state.settings.hideEmpty) return times;
    return times.filter((t) => courses.some((c) => byCell.has(`${c.id}:${t.totalMin}`)));
  }, [times, state.settings.hideEmpty, courses, byCell]);

  /**
   * Which drawn row holds the current time, and how far down it.
   *
   * `null` when now falls outside the rows on screen — an early-morning band read in the
   * afternoon has no "now" on it, and neither the rule nor the opening scroll should
   * pretend otherwise.
   */
  const nowAnchor = useMemo(() => {
    if (!isToday) return null;
    // The demo's fixed clock, not the machine's — the same "now" walk-ins book after, so the
    // rule, the past/upcoming split and the opening scroll are identical in every screenshot.
    const nowMin = minutesOfDay(demoNow());
    const iv = state.settings.intervalMins;
    for (const t of visibleTimes) {
      // Before the first row still to come: sit at its top edge, so everything above the
      // rule is past and everything below is bookable.
      if (nowMin < t.totalMin) return { totalMin: t.totalMin, fraction: 0 };
      if (nowMin < t.totalMin + iv)
        return { totalMin: t.totalMin, fraction: (nowMin - t.totalMin) / iv };
    }
    return null;
  }, [isToday, visibleTimes, state.settings.intervalMins]);

  // Open where work is happening rather than at 6am. Measured from the row element, not
  // from the start hour: the old arithmetic ignored the band filter, so choosing a morning
  // band in the afternoon scrolled past every row and opened on a blank sheet.
  useEffect(() => {
    if (!scrollRef.current) return;
    const el = nowRowRef.current;
    scrollRef.current.scrollTop =
      state.settings.autoScrollNow && el ? Math.max(0, el.offsetTop - 180) : 0;
  }, [state.settings.autoScrollNow, nowAnchor?.totalMin, rowH, visibleTimes.length]);

  // Weston Edits: while the reservation panel is open the sheet narrows to the room left of
  // it (`usePanelSqueeze`) — every column tightens, nothing sits under the panel and there
  // is nothing to scroll sideways to — and opening a booking scrolls it into view,
  // smoothly, and only if it isn't already visible.
  const squeeze = usePanelSqueeze();
  useScrollBookingIntoView(scrollRef, state.reservationPanel?.bookingId);

  /**
   * Row tint. On the full-day view each band gets its own wash so the shape of the
   * day is legible while scrolling; a single-band view uses that band's tint.
   */
  const rowBg = (h: number): string | undefined => {
    if (state.shift === 'full') {
      if (h < 10) return 'rgba(245,158,11,.04)';
      if (h < 14) return 'rgba(22,163,74,.04)';
      return 'rgba(124,58,237,.04)';
    }
    return shift.bandBg ?? undefined;
  };

  /** Band separator rows, shown only on the full-day view at each band boundary. */
  const bandLabel = (h: number) => {
    if (state.shift !== 'full') return null;
    if (h === state.settings.gridStartHour && h < 10)
      return { label: 'Early Morning', icon: 'wb_twilight', color: '#f59e0b', sub: '6:00 AM – 10:00 AM' };
    if (h === 10)
      return { label: 'Peak Hours', icon: 'wb_sunny', color: '#16a34a', sub: '10:00 AM – 2:00 PM' };
    if (h === 14)
      return { label: 'Twilight', icon: 'nightlight', color: '#7c3aed', sub: '2:00 PM – 6:00 PM' };
    return null;
  };


  return (
    <Box
      ref={scrollRef}
      data-tee-sheet-scroller
      data-panel-squeeze
      // Columns shrink to fit (every cell is `minWidth: 0`), so the sheet never scrolls
      // sideways — not even for the few pixels a hovered chip's scale-up pokes past the edge.
      sx={{ flex: 1, minWidth: 0, overflowY: 'auto', overflowX: 'hidden', position: 'relative', ...squeeze }}
    >
      <Box sx={{ position: 'relative', width: '100%' }}>
        {/* ── Sticky course headers ── */}
        <Stack
          data-sticky-header
          direction="row"
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 15,
            bgcolor: '#fff',
            width: '100%',
            borderBottom: `1.5px solid ${md3.outlineVariant}`,
            boxShadow: '0 2px 4px rgba(0,0,0,.06)',
          }}
        >
          <Box
            sx={{
              width: gridTokens.timeGutterW,
              flexShrink: 0,
              borderRight: `1px solid ${md3.outlineVariant}`,
            }}
          />
          {courses.map((course, i) => (
            <CourseHeader
              key={course.id}
              course={course}
              bookings={bookings.filter((b) => b.course === course.id)}
              isLast={i === courses.length - 1}
            />
          ))}
        </Stack>

        {/* ── Time rows ── */}
        {visibleTimes.map((t) => {
          const band = bandLabel(t.h);
          const noteKey = timeRowKey(state.currentDate, t.totalMin);
          const note = state.timeNotes[noteKey];
          const priceOverride = state.timePrices[noteKey];
          // Alt: a dynamic price is on many rows, so it keeps the "$" and leaves out the banner. A
          // price set over several times has one banner, on the first.
          const banner = priceOverride && !(alt && (priceOverride.dynamic || priceOverride.inRange));
          const picking = alt && state.timeSelect !== null;
          const picked = picking && state.timeSelect!.includes(t.totalMin);

          return (
            <Box key={t.totalMin}>
              {band && t.m === 0 && (
                <Stack
                  direction="row"
                  sx={{ height: 28, borderBottom: `1px solid ${md3.outlineVariant}`, width: '100%' }}
                >
                  <Box
                    sx={{
                      width: gridTokens.timeGutterW,
                      flexShrink: 0,
                      borderRight: `1px solid ${md3.outlineVariant}`,
                      bgcolor: '#fff',
                    }}
                  />
                  <Stack
                    direction="row"
                    alignItems="center"
                    gap={1}
                    sx={{
                      flex: 1,
                      px: 1.75,
                      bgcolor: rowBg(t.h),
                      borderTop: `2px solid ${band.color}22`,
                    }}
                  >
                    <Icon name={band.icon} size={14} color={band.color} />
                    <Typography
                      sx={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: band.color,
                        letterSpacing: '.4px',
                        textTransform: 'uppercase',
                      }}
                    >
                      {band.label}
                    </Typography>
                    <Typography sx={{ fontSize: 10, color: md3.outline, fontWeight: 500 }}>
                      {band.sub}
                    </Typography>
                  </Stack>
                </Stack>
              )}

              {banner && <PriceOverrideBanner timeMin={t.totalMin} />}

              <Stack
                ref={nowAnchor?.totalMin === t.totalMin ? nowRowRef : undefined}
                direction="row"
                data-sheet-row={t.totalMin}
                // While picking times the whole row is the target, not only the narrow time column.
                {...(picking && {
                  onClickCapture: (e: React.MouseEvent) => {
                    e.stopPropagation();
                    dispatch({ type: 'toggleTimeSelect', timeMin: t.totalMin });
                  },
                })}
                sx={{
                  height: rowH,
                  borderBottom: `1px solid ${md3.outlineVariant}`,
                  width: '100%',
                  bgcolor: picked ? md3.primaryContainer : rowBg(t.h),
                  position: 'relative',
                  ...(picking && { cursor: 'pointer' }),
                }}
              >
                {nowAnchor?.totalMin === t.totalMin && <NowLine fraction={nowAnchor.fraction} />}
                <TimeLabel time={t} hasOverride={Boolean(priceOverride)} picked={picking ? picked : undefined} />
                {courses.map((course, ci) => (
                  <CourseGroup
                    key={course.id}
                    course={course}
                    timeMin={t.totalMin}
                    cellBookings={byCell.get(`${course.id}:${t.totalMin}`) ?? []}
                    isLast={ci === courses.length - 1}
                  />
                ))}
              </Stack>

              {note && <NoteBanner timeMin={t.totalMin} />}
            </Box>
          );
        })}
      </Box>

      {alt && <SheetDragLayer scrollRef={scrollRef} />}

      {/* Read so the grid re-renders when the operator changes an unrelated setting. */}
      <Box sx={{ display: 'none' }}>{String(state.settings.colorblindMode)}</Box>
      <Box sx={{ display: 'none' }}>{String(dispatch.length)}</Box>
    </Box>
  );
}

// ─── Course header ──────────────────────────────────────────────────────────

/**
 * Course name, hole count, the day's load, and slot labels.
 *
 * The three stats are golfers / carts / walkers. Carts halve and round up because
 * a riding cart seats two — four riders is two carts, three riders is still two.
 */
function CourseHeader({
  course,
  bookings,
  isLast,
}: {
  course: Course;
  bookings: Booking[];
  isLast: boolean;
}) {
  const { dispatch } = usePos();
  const v1v2 = useV1V2();
  const real = bookings.filter((b) => b.pay !== 'block' && b.pay !== 'event');
  const total = real.reduce((s, b) => s + b.players, 0);
  const riders = real.filter((b) => b.cart === 'cart').reduce((s, b) => s + b.players, 0);
  const walkers = real.filter((b) => b.cart !== 'cart').reduce((s, b) => s + b.players, 0);

  return (
    <Stack
      sx={{
        flex: 1,
        minWidth: 0,
        borderRight: isLast ? 'none' : `2px solid ${md3.outlineVariant}`,
        opacity: course.locked ? 0.72 : 1,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ p: '7px 11px 3px', borderBottom: `1px solid ${md3.surfaceContainer}` }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" gap={0.5}>
            {course.locked && <Icon name="lock" size={12} color={md3.outline} />}
            <Typography sx={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>
              {course.name}
            </Typography>
          </Stack>
          <Typography
            sx={{ fontSize: 10, fontWeight: 600, color: md3.onSurfaceVariant, letterSpacing: '.4px' }}
          >
            {course.holes}
          </Typography>
        </Box>
        <Stack direction="row" gap={0.375} sx={{ flexShrink: 0 }}>
          {/* V1 → V2: the course at a glance, as a callout under ⓘ; elsewhere the rates dialog. */}
          {v1v2 ? (
            <CourseInfoCallout course={course} golfers={total} riders={riders} walkers={walkers} />
          ) : (
            <ButtonBase
              title="Tee time prices"
              onClick={() =>
                dispatch({ type: 'openModal', modal: { kind: 'courseRates', courseId: course.id } })
              }
              sx={{ p: 0.375, borderRadius: '50%', color: md3.onSurfaceVariant, '&:hover': { bgcolor: md3.surfaceContainer } }}
            >
              <Icon name="info" size={17} />
            </ButtonBase>
          )}
          <CourseMenuButton course={course} />
        </Stack>
      </Stack>

      {course.note && (
        <Box
          sx={{
            px: 1.375,
            py: 0.375,
            fontSize: 10,
            bgcolor: '#fffbeb',
            borderBottom: '1px solid #fde68a',
            color: '#92400e',
          }}
        >
          📌 {course.note}
        </Box>
      )}

      <Stack direction="row" alignItems="center" gap={1.25} sx={{ p: '4px 11px 5px' }}>
        {[
          [total, 'person'],
          [Math.ceil(riders / 2) || 0, 'directions_car'],
          [walkers, 'directions_walk'],
        ].map(([n, icon]) => (
          <Stack key={icon as string} direction="row" alignItems="center" gap={0.375}>
            <Typography sx={{ fontSize: 12, fontWeight: 800 }}>{n as number}</Typography>
            <Icon name={icon as string} size={13} color={md3.onSurfaceVariant} />
          </Stack>
        ))}
      </Stack>

      <Stack direction="row">
        {Array.from({ length: course.slots }, (_, i) => (
          <Box
            key={i}
            sx={{
              flex: 1,
              height: gridTokens.slotHeaderH,
              borderRight: i === course.slots - 1 ? 'none' : `1px solid ${md3.surfaceContainer}`,
              fontSize: 9,
              fontWeight: 700,
              color: md3.outline,
              letterSpacing: '.3px',
              textTransform: 'uppercase',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            Slot {i + 1}
          </Box>
        ))}
      </Stack>
    </Stack>
  );
}

/** The per-course ⋮ menu: locking, notes, intervals, focus, hide. */
function CourseMenuButton({ course }: { course: Course }) {
  const { state, dispatch, toast } = usePos();
  const items = [
    { section: 'Course' },
    {
      icon: course.locked ? 'lock' : 'lock',
      label: course.locked ? 'Unlock course' : 'Lock course',
      sub: course.locked ? 'Allow new bookings' : 'Prevent new bookings',
      active: course.locked,
      run: () => {
        dispatch({ type: 'patchCourse', courseId: course.id, patch: { locked: !course.locked } });
        toast(course.locked ? `${course.name} unlocked` : `${course.name} locked`);
      },
    },
    {
      icon: 'sticky_note_2',
      label: 'Add note',
      sub: course.note || 'No note set',
      run: () => {
        const note = window.prompt(`Note for ${course.name}:`, course.note ?? '');
        if (note === null) return;
        dispatch({ type: 'patchCourse', courseId: course.id, patch: { note } });
        toast(note ? 'Note saved' : 'Note cleared');
      },
    },
    {
      icon: 'schedule',
      label: 'Time settings',
      sub: `${state.settings.intervalMins} min · ${formatTimeLabel(state.settings.gridStartHour * 60)}–${formatTimeLabel(state.settings.gridEndHour * 60)}`,
      run: () =>
        dispatch({ type: 'openModal', modal: { kind: 'courseTimeSettings', courseId: course.id } }),
    },
    {
      icon: 'sell',
      label: 'Tee time prices',
      sub: 'By time band & rate',
      run: () => dispatch({ type: 'openModal', modal: { kind: 'courseRates', courseId: course.id } }),
    },
    { section: 'View' },
    {
      icon: 'bar_chart',
      label: 'Course summary',
      sub: 'Stats & bookings panel',
      run: () => dispatch({ type: 'openSidebar', courseId: course.id }),
    },
    {
      icon: 'fullscreen',
      label: 'Focus this course',
      sub: 'Hide other courses',
      run: () => {
        dispatch({ type: 'focusCourse', courseId: course.id });
        toast(`Showing ${course.name} only`);
      },
    },
    {
      icon: 'view_column',
      label: 'Show all courses',
      sub: 'Reset to all visible',
      run: () => dispatch({ type: 'showAllCourses' }),
    },
    { section: 'Danger' },
    {
      icon: 'visibility_off',
      label: 'Hide course',
      sub: 'Remove from tee sheet',
      destructive: true,
      run: () => {
        if (state.courses.filter((c) => c.visible).length <= 1)
          return toast('At least one course must stay visible');
        dispatch({ type: 'patchCourse', courseId: course.id, patch: { visible: false } });
        toast(`${course.name} hidden`);
      },
    },
  ];

  return <MenuPopover items={items} icon="more_vert" />;
}

/**
 * A lightweight popover menu with section headers and two-line items.
 *
 * MUI's `Menu` renders one line per item; the prototype's course and context
 * menus need a label plus a sub-label, so this keeps that shape.
 */
export function MenuPopover({
  items,
  icon,
  width = 224,
}: {
  items: Array<
    | { section: string }
    | { icon: string; label: string; sub?: string; destructive?: boolean; active?: boolean; run: () => void }
  >;
  icon: string;
  width?: number;
}) {
  const [open, setOpen] = useState(false);

  return (
    // The menu hangs off its own button. It used to anchor to the nearest positioned ancestor —
    // the whole sheet header — so every course's ⋮ opened at the far right, over the last
    // course's columns (Weston, Sep 30: "Well, that's a bug").
    <Box sx={{ position: 'relative', display: 'inline-flex' }} data-menu-popover>
      <ButtonBase
        onClick={() => setOpen(!open)}
        sx={{ p: 0.375, borderRadius: '50%', color: md3.onSurfaceVariant, '&:hover': { bgcolor: md3.surfaceContainer } }}
      >
        <Icon name={icon} size={17} />
      </ButtonBase>
      {open && (
        <>
          <Box
            onClick={() => setOpen(false)}
            sx={{ position: 'fixed', inset: 0, zIndex: 199 }}
          />
          <Box
            sx={{
              position: 'absolute',
              top: 'calc(100% + 4px)',
              right: 0,
              width,
              bgcolor: '#fff',
              border: `1.5px solid ${md3.outlineVariant}`,
              borderRadius: `${radius.md}px`,
              boxShadow: '0 4px 8px 3px rgba(0,0,0,.1),0 1px 3px rgba(0,0,0,.12)',
              zIndex: 200,
              overflow: 'hidden',
              textAlign: 'left',
            }}
          >
            {items.map((item, i) =>
              'section' in item ? (
                <Box
                  key={`s${i}`}
                  sx={{
                    p: '5px 14px 3px',
                    fontSize: 9,
                    fontWeight: 800,
                    letterSpacing: '.7px',
                    textTransform: 'uppercase',
                    color: md3.outline,
                    borderTop: i === 0 ? 'none' : `1px solid ${md3.surfaceContainer}`,
                  }}
                >
                  {item.section}
                </Box>
              ) : (
                <Stack
                  key={item.label}
                  direction="row"
                  alignItems="center"
                  gap={1.25}
                  onClick={() => {
                    setOpen(false);
                    item.run();
                  }}
                  sx={{
                    p: '11px 14px',
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: item.active ? 700 : 500,
                    color: item.destructive ? md3.error : item.active ? md3.primary : md3.onSurface,
                    borderBottom: `1px solid ${md3.surfaceContainer}`,
                    '&:last-of-type': { borderBottom: 'none' },
                    '&:hover': { bgcolor: item.destructive ? '#fff0ee' : md3.surfaceContainer },
                  }}
                >
                  <Icon
                    name={item.icon}
                    size={17}
                    color={item.destructive ? md3.error : item.active ? md3.primary : md3.outline}
                  />
                  <Box>
                    <Box>{item.label}</Box>
                    {item.sub && (
                      <Box sx={{ fontSize: 10, color: md3.outline, mt: '1px', fontWeight: 400 }}>
                        {item.sub}
                      </Box>
                    )}
                  </Box>
                </Stack>
              ),
            )}
          </Box>
        </>
      )}
    </Box>
  );
}

// ─── Time label ─────────────────────────────────────────────────────────────

/**
 * The time gutter cell. Clicking it opens the row menu — block the slot, note it,
 * price it, start a league, or move players out of it.
 */
function TimeLabel({ time, hasOverride, picked }: { time: TimeSlot; hasOverride: boolean; /** Alt: set while picking times. */ picked?: boolean }) {
  const { dispatch } = usePos();
  const alt = useAlt();
  const hold = useHoldToPick(time.totalMin, picked !== undefined);
  return (
    <ButtonBase
      {...(alt && { ...hold, 'aria-pressed': picked })}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        dispatch({
          type: 'openContextMenu',
          menu: { kind: 'timeLabel', timeMin: time.totalMin, x: r.right + 6, y: r.top },
        });
      }}
      sx={{
        width: gridTokens.timeGutterW,
        flexShrink: 0,
        flexDirection: 'column',
        gap: '1px',
        fontSize: 10,
        fontWeight: 700,
        color: md3.outline,
        borderRight: `1px solid ${md3.outlineVariant}`,
        bgcolor: '#fff',
        position: 'sticky',
        left: 0,
        zIndex: 5,
        userSelect: 'none',
        '&:hover': { bgcolor: md3.surfaceContainer, color: md3.primary },
      }}
    >
      {picked !== undefined && (
        <Icon name={picked ? 'check_box' : 'check_box_outline_blank'} size={18} color={picked ? md3.primary : md3.outline} />
      )}
      {time.label}
      {hasOverride && picked === undefined && (
        <Box
          component="span"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: 14,
            height: 14,
            px: '3px',
            borderRadius: '7px',
            bgcolor: '#16a34a',
            color: '#fff',
            fontSize: 9,
            fontWeight: 800,
            lineHeight: 1,
          }}
        >
          $
        </Box>
      )}
    </ButtonBase>
  );
}

/**
 * Hold a tee time, or right-click it, to start picking several — Alt, Dec 23 call. The two do the
 * same thing. A tap still opens the row's menu.
 */
function useHoldToPick(timeMin: number, picking: boolean) {
  const { dispatch } = usePos();
  const press = useRef<{ x: number; y: number; timer: number } | null>(null);
  const start = () => dispatch({ type: 'setTimeSelect', times: [timeMin] });
  const stop = () => {
    window.clearTimeout(press.current?.timer);
    press.current = null;
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (picking || e.button !== 0) return;
      const timer = window.setTimeout(() => {
        press.current = null;
        swallowNextClick();
        start();
      }, 450);
      press.current = { x: e.clientX, y: e.clientY, timer };
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 8) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      stop();
      if (!picking) start();
    },
  };
}

/** Letting go after a hold also clicks, which would tick the held time straight back off. */
function swallowNextClick() {
  const swallow = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  const done = () => window.setTimeout(() => window.removeEventListener('click', swallow, true), 60);
  window.addEventListener('pointerup', done, { once: true });
  window.addEventListener('pointercancel', done, { once: true });
}

// ─── Cells and chips ────────────────────────────────────────────────────────

/**
 * One course's slot cells for a single time row.
 *
 * Walks the slots left to right. A booking claims `players` cells, so the walk
 * skips ahead by its span; cells covered by an earlier booking are marked occupied
 * and never rendered as empty. Empty cells are add-affordances.
 */
function CourseGroup({
  course,
  timeMin,
  cellBookings,
  isLast,
}: {
  course: Course;
  timeMin: number;
  cellBookings: Booking[];
  isLast: boolean;
}) {
  const { state, dispatch } = usePos();
  const openBooking = useOpenBooking();
  const alt = useAlt();
  const { paste } = useSheetMoves();
  // Alt: a copied or cut reservation waiting for a spot.
  const clip = alt ? clipBooking(state) : null;

  const occupied = new Set<number>();
  for (const b of cellBookings) {
    for (let s = b.slot + 1; s < b.slot + b.players && s < course.slots; s++) occupied.add(s);
  }

  // Open slots grouped into contiguous runs — the rule that turns the cells into a
  // party-size picker. See `logic/openings.ts`; it lives there so it can be tested without
  // rendering, because the failure it prevents (a booking overlapping its neighbour) looks
  // perfectly fine on screen.
  const runs = openRuns(cellBookings, course.slots);

  const cells: React.ReactNode[] = [];
  let si = 0;
  while (si < course.slots) {
    if (occupied.has(si)) {
      si++;
      continue;
    }
    const booking = cellBookings.find((b) => b.slot === si);
    if (booking) {
      const span = Math.min(booking.players, course.slots - si);
      cells.push(
        <Box
          key={`b${si}`}
          // Story/test hook, not an accessibility affordance — the action stories compare
          // the set of bookings on two sheets, and chip text alone (uppercased, truncated,
          // mixed with the meta line) is not reliable to read back.
          data-booking-id={booking.id}
          data-booking={[
            booking.name,
            booking.players,
            booking.pay,
            booking.status,
            // Per-player state is where check-in and part-payment live. Without it a story
            // comparing two sheets cannot see "all checked in" happen at all.
            `ci:${(booking.playerStates ?? []).filter((p) => p.step >= 0).length}`,
            `paid:${(booking.playerStates ?? []).filter((p) => p.paid).length}`,
          ].join('|')}
          sx={{
            flex: span,
            position: 'relative',
            minWidth: 0,
            cursor: 'pointer',
            // Alt: holding a finger here lifts the reservation, so it must not select its text.
            ...(alt && { userSelect: 'none', WebkitTouchCallout: 'none' }),
            // The booking the reservation panel is showing (Weston Edits), so the sheet
            // beside the panel still says which tee time is being worked.
            ...(state.reservationPanel?.bookingId === booking.id && {
              outline: `2.5px solid ${md3.onSurface}`,
              outlineOffset: '-1px',
              borderRadius: '8px',
              zIndex: 2,
            }),
          }}
          onClick={() => {
            if (state.multiSelectActive)
              return dispatch({ type: 'toggleMultiSelect', bookingId: booking.id });
            openBooking(booking.id);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            dispatch({
              type: 'openContextMenu',
              menu: { kind: 'booking', bookingId: booking.id, x: e.clientX, y: e.clientY },
            });
          }}
        >
          <BookingChip booking={booking} compact={state.settings.compactMode} />
        </Box>,
      );
      si += span;
    } else {
      const locked = course.locked;
      // `si` is the loop's mutable cursor, so the handler has to close over a copy —
      // reading `si` on click gives whatever the loop finished at, which silently made
      // every cell in the row book the full opening.
      const slotIndex = si;
      const run = runs.get(slotIndex);
      const canPaste = Boolean(clip && run && run.size >= clip.players);
      cells.push(
        <ButtonBase
          key={`e${slotIndex}`}
          disabled={locked}
          // The icon is decorative, so without this the cell is an unnamed button. The
          // name also carries the party size the click implies, which is the one thing
          // about this control that isn't visible.
          aria-label={
            locked
              ? `${course.name} ${formatTimeLabel(timeMin)} — course locked`
              : canPaste
                ? `Paste ${clip!.name} on ${course.name} at ${formatTimeLabel(timeMin)}`
                : `Book ${run?.nth ?? 1} player${(run?.nth ?? 1) === 1 ? '' : 's'} on ${course.name} at ${formatTimeLabel(timeMin)}`
          }
          {...(alt && {
            // The empty part of a row opens the row's menu too, by right-click or a hold.
            onContextMenu: (e: React.MouseEvent) => {
              e.preventDefault();
              dispatch({ type: 'openContextMenu', menu: { kind: 'timeLabel', timeMin, x: e.clientX, y: e.clientY } });
            },
          })}
          onClick={() => {
            if (clip) return void paste({ date: toDateStr(state.currentDate), course: course.id, timeMin }, slotIndex);
            dispatch({
              type: 'openModal',
              modal: {
                kind: 'newBooking',
                courseId: course.id,
                timeMin,
                // Always the run's first slot, so an N-player booking occupies N
                // adjacent cells rather than starting where the pointer happened to land.
                startSlot: run?.start ?? slotIndex,
                players: run?.nth,
                maxPlayers: run?.size,
              },
            });
          }}
          sx={{
            flex: 1,
            minWidth: 0,
            height: '100%',
            borderRight: `1px solid ${md3.surfaceContainer}`,
            '&:hover': { bgcolor: 'rgba(23,163,74,.05)', '& svg': { transform: 'scale(1.12)', color: md3.primary } },
          }}
        >
          {!locked && (
            <Icon
              name={canPaste ? 'content_paste' : 'add_circle'}
              size={20}
              color={canPaste ? md3.primary : md3.outlineVariant}
              sx={{ transition: 'all .1s', ...(clip && !canPaste && { opacity: 0.35 }) }}
            />
          )}
        </ButtonBase>,
      );
      si++;
    }
  }

  return (
    <Stack
      direction="row"
      data-sheet-course={course.id}
      data-sheet-time={timeMin}
      sx={{
        flex: 1,
        minWidth: 0,
        borderRight: isLast ? 'none' : `2px solid ${md3.outlineVariant}`,
      }}
    >
      {cells}
    </Stack>
  );
}

/** Payment-state-derived chip styling. Exported so list view can reuse it. */
export function chipStyle(booking: Booking) {
  const allPaid = booking.playerStates?.length
    ? booking.playerStates.every((p) => p.paid)
    : booking.pay === 'paid';

  if (booking.pay === 'block')
    return {
      bg: 'repeating-linear-gradient(135deg,#475569 0px,#475569 8px,#334155 8px,#334155 16px)',
      border: '#334155',
      name: '#fff',
      meta: 'rgba(255,255,255,.8)',
      status: 'BLOCKED',
    };
  if (booking.pay === 'event')
    return { bg: '#7c3aed', border: '#6d28d9', name: '#fff', meta: 'rgba(255,255,255,.85)', status: 'EVENT' };
  if (booking.pay === 'no_show' || booking.pay === 'rain_chk')
    return {
      bg: 'repeating-linear-gradient(45deg,#e8ece8 0px,#e8ece8 5px,#d0d4d0 5px,#d0d4d0 10px)',
      border: '#b0b8b0',
      name: '#888',
      meta: '#aaa',
      status: booking.pay === 'no_show' ? 'NO SHOW' : 'RAIN CHK',
    };
  if (booking.pay === 'refund')
    return { bg: '#ea580c', border: '#c2410c', name: '#fff', meta: 'rgba(255,255,255,.75)', status: 'REFUNDED' };
  if (allPaid || booking.pay === 'paid')
    return { bg: md3.primary, border: md3.primary, name: '#fff', meta: 'rgba(255,255,255,.75)', status: '' };
  return { bg: '#fff', border: md3.primary, name: md3.onSurface, meta: md3.onSurfaceVariant, status: '' };
}

/**
 * The booking chip. Name on top, then either a status word or the load summary
 * (players · transport · holes). Compact mode drops the meta line and keeps the
 * name, which is what fits in a 30px row.
 */
function BookingChip({ booking, compact }: { booking: Booking; compact: boolean }) {
  const { state } = usePos();
  const s = chipStyle(booking);
  const isSelected = state.selectedBookingId === booking.id;
  const isMultiSelected = state.multiSelectIds.includes(booking.id);
  const isBlock = booking.pay === 'block';
  const isEvent = booking.pay === 'event';
  // Alt, Dec 17: "Every player" in the sheet settings (or `?names=all`) names the whole group.
  const everyName = useAlt() && state.settings.sheetNames === 'all' && !isBlock && !isEvent && booking.players > 1;

  return (
    <Box
      sx={{
        position: 'absolute',
        inset: '2px',
        borderRadius: `${radius.sm}px`,
        p: '3px 7px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '1px',
        overflow: 'hidden',
        zIndex: 2,
        background: s.bg,
        border: `1.5px solid ${s.border}`,
        transition: 'filter .1s, transform .1s',
        ...(isSelected && { outline: `2.5px solid ${md3.onSurface}`, outlineOffset: '1px' }),
        ...(isMultiSelected && {
          outline: '3px solid #2563eb',
          outlineOffset: '2px',
          boxShadow: '0 0 0 5px rgba(37,99,235,.18)',
        }),
        ...(state.multiSelectActive && !isMultiSelected && { opacity: 0.82 }),
        ...(state.sheetClip?.mode === 'cut' && state.sheetClip.bookingId === booking.id && { opacity: 0.45, borderStyle: 'dashed' }),
        '&:hover': { filter: 'brightness(.92)', transform: 'scale(1.03)' },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        gap="2px"
        sx={{
          fontSize: 9,
          fontWeight: 800,
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          lineHeight: 1.2,
          color: s.name,
        }}
      >
        {!isBlock && !isEvent && <MemberDot phone={booking.phone} size={6} />}
        {isBlock && <Icon name="block" size={11} />}
        {isEvent && <Icon name="emoji_events" size={11} />}
        {everyName ? (
          <EveryPlayerNames booking={booking} />
        ) : (
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {booking.name}
          </Box>
        )}
      </Stack>

      {!compact && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ fontSize: 9, fontWeight: 600, color: s.meta }}
        >
          <Stack direction="row" alignItems="center" gap="3px">
            {s.status ? (
              <Box component="span" sx={{ fontSize: 7.5, fontWeight: 800, letterSpacing: '.3px' }}>
                {s.status}
              </Box>
            ) : (
              <>
                <span>{booking.players}P</span>
                <Icon name={booking.cart === 'cart' ? 'directions_car' : 'directions_walk'} size={11} />
                {booking.holes && (
                  <Box component="span" sx={{ fontSize: 8, fontWeight: 800, opacity: 0.85 }}>
                    {booking.holes}
                  </Box>
                )}
              </>
            )}
          </Stack>
          {!s.status && booking.note && (
            <Tooltip title={booking.note}>
              <Icon name="sticky_note_2" size={11} sx={{ opacity: 0.8 }} />
            </Tooltip>
          )}
        </Stack>
      )}
    </Box>
  );
}

/**
 * Every player's name across a booking block (Alt, Dec 17) — one column per player, matching the
 * slots the block spans, the booker first. Each name gives way with "…" on its own, so a long one
 * never pushes the others off; on the large display's wider slots most fit whole.
 */
function EveryPlayerNames({ booking: b }: { booking: Booking }) {
  return (
    <Box data-every-player-names sx={{ flex: 1, minWidth: 0, display: 'flex' }}>
      {Array.from({ length: b.players }, (_, i) => (
        <Box
          key={i}
          component="span"
          title={playerName(b, i)}
          sx={{
            flex: 1,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            ...(i > 0 && { pl: '5px', ml: '4px', borderLeft: '1px solid currentColor', borderLeftColor: 'color-mix(in srgb, currentColor 35%, transparent)' }),
          }}
        >
          {playerName(b, i)}
        </Box>
      ))}
    </Box>
  );
}

// ─── Row banners ────────────────────────────────────────────────────────────

/** The operator note pinned under a time row. */
function NoteBanner({ timeMin }: { timeMin: number }) {
  const { state, dispatch } = usePos();
  const key = timeRowKey(state.currentDate, timeMin);
  const note = state.timeNotes[key];
  if (!note) return null;
  const c = noteColors[note.color] ?? noteColors.yellow;

  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={1}
      onClick={() => dispatch({ type: 'openModal', modal: { kind: 'timeNote', timeMin } })}
      sx={{
        px: 1.75,
        py: 0.625,
        bgcolor: c.bg,
        borderBottom: `1px solid ${c.border}`,
        cursor: 'pointer',
        fontSize: 11,
        color: c.text,
      }}
    >
      <Icon name="sticky_note_2" size={13} color={c.dot} />
      <Box component="span" sx={{ fontWeight: 800 }}>
        {formatTimeLabel(timeMin).replace(/\s+/g, '')}
      </Box>
      <Box component="span" sx={{ flex: 1 }}>
        {note.text}
      </Box>
      <Icon name="edit" size={12} />
    </Stack>
  );
}

/** The price-override banner shown above its anchor row. */
function PriceOverrideBanner({ timeMin }: { timeMin: number }) {
  const { state, dispatch } = usePos();
  const key = timeRowKey(state.currentDate, timeMin);
  const entry = state.timePrices[key];
  if (!entry) return null;

  const start = formatTimeLabel(timeMin).replace(/\s+/g, '');
  const end = entry.rangeEnd ? formatTimeLabel(entry.rangeEnd).replace(/\s+/g, '') : null;
  const range = end && entry.rangeEnd !== timeMin ? `${start}–${end}` : start;

  const parts = [
    entry.fee != null && `Fee ${moneyShort(entry.fee)}`,
    entry.fee9 != null && `9 holes ${moneyShort(entry.fee9)}`,
    entry.walking != null && `Walk ${moneyShort(entry.walking)}`,
    entry.cart != null && `Cart ${moneyShort(entry.cart)}`,
    entry.walkingCart != null && `W+C ${moneyShort(entry.walkingCart)}`,
  ].filter(Boolean);

  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={1}
      onClick={() => dispatch({ type: 'openModal', modal: { kind: 'timePrice', timeMin } })}
      sx={{
        px: 1.75,
        py: 0.625,
        bgcolor: '#f0fdf4',
        borderBottom: '1px solid #bbf7d0',
        cursor: 'pointer',
        fontSize: 11,
        color: '#166534',
      }}
    >
      <Icon name="sell" size={13} color="#16a34a" />
      <Box component="span" sx={{ fontWeight: 800 }}>
        {range}
      </Box>
      {entry.label && <Box component="span" sx={{ fontWeight: 700 }}>{entry.label}</Box>}
      <Box component="span" sx={{ flex: 1, opacity: 0.85 }}>
        {parts.join(' · ')}
      </Box>
      <Icon name="edit" size={12} />
    </Stack>
  );
}

/**
 * The red "now" rule.
 *
 * Drawn inside the row that holds the current time and offset by `fraction` of that row,
 * so it needs no knowledge of the grid above it. Positioning it against the whole sheet
 * instead meant recomputing a height that band separators, hidden rows and price banners
 * all change — and getting it wrong put the rule past the end of the content.
 */
function NowLine({ fraction }: { fraction: number }) {
  return (
    <Box
      sx={{
        position: 'absolute',
        left: gridTokens.timeGutterW,
        right: 0,
        top: `${fraction * 100}%`,
        height: 2,
        bgcolor: '#dc2626',
        zIndex: 10,
        pointerEvents: 'none',
        '&::before': {
          content: '""',
          position: 'absolute',
          left: -4,
          top: -3,
          width: 8,
          height: 8,
          borderRadius: '50%',
          bgcolor: '#dc2626',
        },
      }}
    />
  );
}
