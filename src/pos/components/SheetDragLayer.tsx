import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Box } from '@mui/material';
import { elevation, fontFamily, md3, radius } from '../../theme/tokens';
import { formatTimeLabel, toDateStr } from '../data/courses';
import { isMovable, placeParties } from '../logic/sheet-moves';
import { usePos } from '../state/PosProvider';
import { everySeat, useSheetMoves } from './use-sheet-moves';

/** How far a mouse moves with the button down before it is a drag and not a click. */
const DRAG_PX = 6;
/** How long a finger rests on a reservation before it lifts. Moving sooner scrolls the sheet. */
const HOLD_MS = 400;
/** The strip at the top and bottom of the sheet that scrolls it while dragging. */
const EDGE_PX = 56;

interface Drag {
  id: string;
  pointerId: number;
  touch: boolean;
  chip: HTMLElement;
  /** The chip's box at the start, and where in it the pointer went down. */
  w: number;
  h: number;
  dx: number;
  dy: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  lifted: boolean;
  moved: boolean;
  timer?: number;
}

interface View {
  name: string;
  left: number;
  top: number;
  w: number;
  h: number;
  /** Where it would land, in window coordinates. */
  target: { left: number; top: number; width: number; height: number; ok: boolean; time: string } | null;
}

/**
 * Drag a reservation to another tee time — Alt, from the Dec 23 call.
 *
 * A mouse drags straight away. A finger holds first, so scrolling still works; holding and letting
 * go without moving opens the reservation's menu, the same as a right-click. The ghost and the
 * target are drawn over the sheet, not in it, so the rows don't redraw on every pointer move.
 */
export function SheetDragLayer({ scrollRef }: { scrollRef: RefObject<HTMLDivElement | null> }) {
  const { state, dispatch } = usePos();
  const { move } = useSheetMoves();
  const [view, setView] = useState<View | null>(null);
  // The listeners are attached once; they read the current sheet through this.
  const live = useRef({ state, dispatch, move });
  useEffect(() => {
    live.current = { state, dispatch, move };
  });

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    let drag: Drag | null = null;
    let frame = 0;
    let swallow = false;

    /** The row and slot the chip is over, and whether it fits. */
    const spotUnder = (d: Drag) => {
      const cell = document.elementFromPoint(d.x, d.y)?.closest<HTMLElement>('[data-sheet-course]');
      if (!cell || !scroller.contains(cell)) return null;
      const s = live.current.state;
      const course = s.courses.find((c) => c.id === cell.dataset.sheetCourse);
      const b = s.bookings.find((x) => x.id === d.id);
      if (!course || !b) return null;
      const r = cell.getBoundingClientRect();
      const slotW = r.width / course.slots;
      const want = Math.max(0, Math.min(course.slots - b.players, Math.round((d.x - d.dx - r.left) / slotW)));
      const to = { date: toDateStr(s.currentDate), course: course.id, timeMin: Number(cell.dataset.sheetTime) };
      const slot = placeParties(s.bookings.filter((x) => x.id !== b.id), [b.players], course, to, want)?.[0];
      const at = slot ?? want;
      return {
        b,
        to,
        slot,
        same: to.course === b.course && to.timeMin === b.timeMin && to.date === b.date && slot === b.slot,
        rect: { left: r.left + at * slotW, top: r.top, width: slotW * b.players, height: r.height },
      };
    };

    const tick = () => {
      if (!drag?.lifted) return;
      const box = scroller.getBoundingClientRect();
      const head = scroller.querySelector('[data-sticky-header]')?.getBoundingClientRect().height ?? 0;
      if (drag.moved) {
        const up = box.top + head + EDGE_PX - drag.y;
        const down = drag.y - (box.bottom - EDGE_PX);
        if (up > 0) scroller.scrollTop -= Math.min(14, 2 + up / 5);
        else if (down > 0) scroller.scrollTop += Math.min(14, 2 + down / 5);
      }
      const under = drag.moved ? spotUnder(drag) : null;
      const b = live.current.state.bookings.find((x) => x.id === drag?.id);
      setView({
        name: b?.name ?? '',
        left: drag.x - drag.dx,
        top: drag.y - drag.dy,
        w: drag.w,
        h: drag.h,
        target: under && { ...under.rect, ok: under.slot !== undefined, time: formatTimeLabel(under.to.timeMin) },
      });
      frame = requestAnimationFrame(tick);
    };

    const lift = () => {
      if (!drag || drag.lifted) return;
      drag.lifted = true;
      drag.chip.style.opacity = '.35';
      document.body.style.cursor = 'grabbing';
      frame = requestAnimationFrame(tick);
    };

    const end = () => {
      if (!drag) return;
      window.clearTimeout(drag.timer);
      cancelAnimationFrame(frame);
      drag.chip.style.opacity = '';
      document.body.style.cursor = '';
      drag = null;
      setView(null);
    };

    /** The click a browser sends after a drag or a hold would open the reservation. */
    const swallowClick = () => {
      swallow = true;
      window.setTimeout(() => (swallow = false), 60);
    };

    const onDown = (e: PointerEvent) => {
      if (drag) return end();
      const s = live.current.state;
      if (e.button !== 0 || !e.isPrimary || s.multiSelectActive || s.timeSelect || s.sheetClip) return;
      const chip = (e.target as Element).closest<HTMLElement>('[data-booking-id]');
      const b = chip && s.bookings.find((x) => x.id === chip.dataset.bookingId);
      if (!chip || !b || !isMovable(b)) return;
      const r = chip.getBoundingClientRect();
      const touch = e.pointerType !== 'mouse';
      drag = {
        id: b.id, pointerId: e.pointerId, touch, chip,
        w: r.width, h: r.height, dx: e.clientX - r.left, dy: e.clientY - r.top,
        startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY,
        lifted: false, moved: false,
      };
      if (touch) drag.timer = window.setTimeout(lift, HOLD_MS);
    };

    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) <= DRAG_PX) return;
      // A finger that moves before the hold is up is scrolling.
      if (drag.touch && !drag.lifted) return end();
      drag.moved = true;
      lift();
    };

    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const d = drag;
      const under = d.lifted && d.moved ? spotUnder(d) : null;
      end();
      if (!d.lifted) return;
      swallowClick();
      if (!d.moved)
        live.current.dispatch({ type: 'openContextMenu', menu: { kind: 'booking', bookingId: d.id, x: d.x, y: d.y } });
      else if (under && !under.same) live.current.move([everySeat(under.b)], under.to, under.slot);
    };

    const onCancel = (e: PointerEvent) => {
      if (drag && e.pointerId === drag.pointerId) end();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !drag?.lifted) return;
      e.stopPropagation();
      swallowClick();
      end();
    };
    const onClick = (e: MouseEvent) => {
      if (!swallow) return;
      swallow = false;
      e.stopPropagation();
      e.preventDefault();
    };
    // Once lifted, the finger drags the reservation and not the page.
    const onTouchMove = (e: TouchEvent) => {
      if (drag?.lifted) e.preventDefault();
    };
    // Some touchscreens send a right-click after a long hold. The hold is already handled here.
    const onContext = (e: MouseEvent) => {
      if (!drag?.touch) return;
      e.preventDefault();
      e.stopPropagation();
    };

    scroller.addEventListener('pointerdown', onDown);
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    scroller.addEventListener('contextmenu', onContext);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('click', onClick, true);
    return () => {
      end();
      scroller.removeEventListener('pointerdown', onDown);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('contextmenu', onContext);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('click', onClick, true);
    };
  }, [scrollRef]);

  if (!view) return null;
  const t = view.target;
  const color = t?.ok ? md3.primary : md3.error;
  return createPortal(
    <Box sx={{ position: 'fixed', inset: 0, zIndex: 9500, pointerEvents: 'none', fontFamily }}>
      {t && (
        <Box
          data-drop-target={t.ok ? 'ok' : 'full'}
          style={{ left: t.left, top: t.top, width: t.width, height: t.height }}
          sx={{ position: 'absolute', border: `2px dashed ${color}`, borderRadius: `${radius.sm}px`, bgcolor: `color-mix(in srgb, ${color} 16%, transparent)` }}
        />
      )}
      <Box
        data-drag-ghost
        style={{ left: view.left, top: view.top, width: view.w, minHeight: view.h }}
        sx={{
          position: 'absolute',
          p: '3px 8px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          borderRadius: `${radius.sm}px`,
          bgcolor: '#fff',
          color: md3.onSurface,
          border: `2px solid ${t && !t.ok ? md3.error : md3.primary}`,
          boxShadow: elevation.e3,
          transform: 'scale(1.04)',
        }}
      >
        <Box sx={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {view.name}
        </Box>
        <Box sx={{ fontSize: 10, fontWeight: 700, color: t ? color : md3.onSurfaceVariant, whiteSpace: 'nowrap' }}>
          {t ? (t.ok ? t.time : `${t.time} · no room`) : 'Drag to a tee time'}
        </Box>
      </Box>
    </Box>,
    document.body,
  );
}
