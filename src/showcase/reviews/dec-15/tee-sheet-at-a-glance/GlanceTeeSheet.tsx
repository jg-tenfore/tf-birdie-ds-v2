import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import { md3, radius } from '../../../../theme/tokens';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { NINES, NOW, ROTATIONS, TODAY_SEED, TURN, WEEK, buildDay, courseById, fmtTime, timesFor, type CourseId, type Day, type Row } from './glance-data';

/**
 * Reviews › Dec 15 › Tee sheet at a glance: the tee sheet the three rail proposals sit beside.
 *
 * A review mockup, not the app: the same sizes as the real sheet (Clover Mini 1280 × 800, 56 px nav
 * strip, 44 px rows, four seats a course) drawn from the invented 27-hole day in `glance-data`.
 * The right rail is the proposal. The toolbar's **At a glance** button opens and closes it, and
 * the sheet narrows to make room rather than sitting under it.
 *
 * Every rail gets the same `RailApi`: the day, the slice of the day the grid is showing (so the rail
 * can draw where you are), `jump` (scroll the grid to a course and time and flash that row), and
 * `scrubTo` / `scrollBy` (move the grid without a flash, for dragging and wheeling over the rail).
 */

export type SheetView = 'nines' | 'short';

export interface GlanceFocus {
  course: CourseId;
  time: number;
}

export interface RailApi {
  day: Day;
  seed: number;
  setSeed: (s: number) => void;
  view: SheetView;
  /** First and last tee time the grid is showing. */
  window: { from: number; to: number };
  focus: GlanceFocus | null;
  jump: (course: CourseId, time: number) => void;
  scrubTo: (time: number) => void;
  scrollBy: (minutes: number) => void;
}

export interface GlanceTeeSheetProps {
  rail: (api: RailApi) => ReactNode;
  railTitle: string;
  railIcon: string;
  railWidth?: number;
  defaultOpen?: boolean;
  /** Opens with the grid scrolled to this time. Defaults to just before now. */
  startAt?: number;
}

const W = 1280;
const H = 800;
const NAV = 56;
const BAR = 56;
const HEAD = 64;
const GUTTER = 64;
export const ROW_H = 44;

export function GlanceTeeSheet({ rail, railTitle, railIcon, railWidth = 260, defaultOpen = true, startAt = NOW - 40 }: GlanceTeeSheetProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [seed, setSeed] = useState(TODAY_SEED);
  const [view, setView] = useState<SheetView>('nines');
  const [focus, setFocus] = useState<GlanceFocus | null>(null);
  const [win, setWin] = useState({ from: startAt, to: startAt + 90 });
  const scrollRef = useRef<HTMLDivElement>(null);
  const pending = useRef<{ time: number; smooth: boolean } | null>({ time: startAt, smooth: false });
  const flashTimer = useRef<number | undefined>(undefined);
  const day = useMemo(() => buildDay(seed), [seed]);
  const times = useMemo(() => timesFor(view === 'short' ? courseById('short') : NINES[0]), [view]);
  const interval = view === 'short' ? 10 : 8;

  const indexOf = useCallback(
    (time: number) => {
      let i = 0;
      while (i < times.length - 1 && times[i + 1] <= time) i++;
      return i;
    },
    [times],
  );

  const measure = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const first = Math.min(times.length - 1, Math.floor(el.scrollTop / ROW_H));
    const last = Math.min(times.length - 1, Math.floor((el.scrollTop + el.clientHeight - 1) / ROW_H));
    setWin((w) => (w.from === times[first] && w.to === times[last] ? w : { from: times[first], to: times[last] }));
  }, [times]);

  const scrollToTime = useCallback(
    (time: number, smooth: boolean, lead = 2) => {
      const el = scrollRef.current;
      if (!el) return;
      const top = Math.max(0, (indexOf(time) - lead) * ROW_H);
      if (smooth && typeof el.scrollTo === 'function') el.scrollTo({ top, behavior: 'smooth' });
      else el.scrollTop = top;
      measure();
    },
    [indexOf, measure],
  );

  // A jump into the other view waits for that view's rows to render.
  useLayoutEffect(() => {
    if (!pending.current) return;
    const { time, smooth } = pending.current;
    pending.current = null;
    scrollToTime(time, smooth, smooth ? 2 : 0);
  }, [view, scrollToTime]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  const jump = useCallback(
    (course: CourseId, time: number) => {
      const target = course === 'short' ? 'short' : 'nines';
      const row = day.rowsByCourse[course].reduce((best, r) => (r.time <= time ? r : best), day.rowsByCourse[course][0]);
      setFocus({ course, time: row.time });
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFocus(null), 2600);
      if (target !== view) {
        pending.current = { time: row.time, smooth: false };
        setView(target);
      } else scrollToTime(row.time, true);
    },
    [day, view, scrollToTime],
  );

  const api: RailApi = {
    day,
    seed,
    setSeed,
    view,
    window: win,
    focus,
    jump,
    scrubTo: (time) => scrollToTime(time, false, 0),
    scrollBy: (minutes) => {
      const el = scrollRef.current;
      if (!el) return;
      el.scrollTop += (minutes / interval) * ROW_H;
      measure();
    },
  };

  const railW = open ? railWidth : 0;
  const mainW = W - NAV - railW;
  const courses = view === 'short' ? [courseById('short')] : NINES;
  const slotW = view === 'short' ? Math.min(170, Math.floor((mainW - GUTTER - 2) / 4)) : Math.floor((mainW - GUTTER - 2) / 12);
  const golfers = day.bookings.filter((b) => b.state !== 'noshow').reduce((n, b) => n + b.players, 0);
  const weekday = WEEK.find((w) => w.seed === seed)!;

  return (
    <Box
      data-glance-sheet
      data-glance-open={open ? 'true' : 'false'}
      data-glance-view={view}
      data-focus={focus ? `${focus.course}-${focus.time}` : ''}
      data-window={`${win.from}-${win.to}`}
      sx={{ width: W, height: H, display: 'flex', overflow: 'hidden', bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}`, borderRadius: `${radius.lg}px`, boxShadow: '0 12px 40px rgba(0,0,0,.12)', position: 'relative' }}
    >
      <Stack alignItems="center" justifyContent="space-between" sx={{ width: NAV, py: 2, borderRight: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
        <Icon name="menu" size={22} color={md3.onSurfaceVariant} />
        <Icon name="shopping_cart" size={20} color={md3.onSurfaceVariant} />
      </Stack>

      <Stack sx={{ width: mainW, minWidth: 0, transition: 'width .18s ease' }}>
        <Stack direction="row" alignItems="center" gap={1} sx={{ height: BAR, px: 1.5, borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
          <RoundBtn icon="chevron_left" label="Previous day" onClick={() => setSeed((s) => Math.max(WEEK[0].seed, s - 1))} />
          <Typography noWrap sx={{ fontSize: 17, fontWeight: 800, minWidth: 150 }}>
            {weekday.label}, {weekday.date}, 2026
          </Typography>
          <RoundBtn icon="chevron_right" label="Next day" onClick={() => setSeed((s) => Math.min(WEEK[6].seed, s + 1))} />
          <Stack direction="row" sx={{ ml: 1, p: 0.375, borderRadius: 99, bgcolor: md3.surfaceContainer }}>
            {(['nines', 'short'] as const).map((v) => (
              <ButtonBase
                key={v}
                data-sheet-view={v}
                aria-pressed={view === v}
                onClick={() => {
                  pending.current = { time: win.from, smooth: false };
                  setView(v);
                }}
                sx={{ height: 32, px: 1.5, borderRadius: 99, fontSize: 13, fontWeight: 700, color: md3.onSurface, ...(view === v && { bgcolor: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.14)' }) }}
              >
                {v === 'nines' ? '27 holes' : 'Short course'}
              </ButtonBase>
            ))}
          </Stack>
          <Box sx={{ flex: 1 }} />
          {!open && (
            <Typography noWrap sx={{ fontSize: 13, fontWeight: 700, color: md3.onSurfaceVariant, px: 1 }}>
              {golfers} golfers
            </Typography>
          )}
          <ButtonBase
            data-glance-toggle
            aria-pressed={open}
            aria-label={open ? `Hide ${railTitle}` : `Show ${railTitle}`}
            onClick={() => {
              setOpen((o) => !o);
              requestAnimationFrame(measure);
            }}
            sx={{
              height: 38,
              px: 1.5,
              gap: 0.75,
              borderRadius: 99,
              fontSize: 13,
              fontWeight: 800,
              border: `1.5px solid ${open ? md3.primary : md3.outlineVariant}`,
              bgcolor: open ? md3.primaryContainer : '#fff',
              color: md3.onSurface,
            }}
          >
            <Icon name={railIcon} size={18} color={open ? '#0f6b33' : md3.onSurfaceVariant} />
            At a glance
          </ButtonBase>
          <Box sx={{ height: 38, px: 1.75, display: 'flex', alignItems: 'center', gap: 0.75, borderRadius: 99, bgcolor: md3.onSurface, color: '#fff', fontSize: 13, fontWeight: 800 }}>
            <Icon name="point_of_sale" size={17} color="#fff" /> Register
          </Box>
        </Stack>

        <Stack direction="row" sx={{ height: HEAD, borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
          <Box sx={{ width: GUTTER, flexShrink: 0, borderRight: `1px solid ${md3.outlineVariant}` }} />
          {courses.map((c) => (
            <CourseHead key={c.id} course={c.id} width={slotW * 4} slotW={slotW} />
          ))}
        </Stack>

        <Box
          ref={scrollRef}
          data-glance-grid-scroll
          onScroll={measure}
          sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', position: 'relative', scrollbarWidth: 'thin' }}
        >
          <GridBody day={day} view={view} times={times} slotW={slotW} focus={focus} />
        </Box>
      </Stack>

      {open && (
        <Stack data-glance-rail sx={{ width: railWidth, flexShrink: 0, borderLeft: `1px solid ${md3.outlineVariant}`, bgcolor: '#fbfcfb', minHeight: 0 }}>
          <Stack direction="row" alignItems="center" gap={1} sx={{ height: BAR, px: 1.5, borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
            <Icon name={railIcon} size={18} color={md3.onSurfaceVariant} />
            <Typography sx={{ fontSize: 14, fontWeight: 800, flex: 1 }}>{railTitle}</Typography>
            <IconButton data-glance-close aria-label={`Close ${railTitle}`} size="small" onClick={() => setOpen(false)}>
              <Icon name="close" size={18} />
            </IconButton>
          </Stack>
          <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{rail(api)}</Box>
        </Stack>
      )}
    </Box>
  );
}

function RoundBtn({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <IconButton aria-label={label} onClick={onClick} sx={{ width: 34, height: 34, border: `1px solid ${md3.outlineVariant}` }}>
      <Icon name={icon} size={18} />
    </IconButton>
  );
}

/** The course header: name, the rotation it starts or takes, and the four seat labels. */
function CourseHead({ course, width, slotW }: { course: CourseId; width: number; slotW: number }) {
  const c = courseById(course);
  const from = ROTATIONS.find((r) => r.from === course);
  const to = ROTATIONS.find((r) => r.to === course);
  const note = from ? `→ ${courseById(from.to).name.toUpperCase()} TILL ${fmtTime(from.end)}` : to ? `CROSSOVERS ${fmtTime(to.start + TURN)}–${fmtTime(to.end + TURN)}` : c.holes;
  return (
    <Stack data-course-head={course} sx={{ width, borderRight: `1px solid ${md3.outlineVariant}`, borderTop: `3px solid ${c.accent}`, minWidth: 0 }}>
      <Stack direction="row" alignItems="baseline" gap={0.75} sx={{ px: 1, pt: 0.5, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: 14, fontWeight: 800 }}>
          {c.name}
        </Typography>
        <Typography noWrap sx={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '.05em', color: from || to ? c.accent : md3.onSurfaceVariant }}>
          {note}
        </Typography>
      </Stack>
      <Box sx={{ flex: 1 }} />
      <Stack direction="row">
        {[1, 2, 3, 4].map((s) => (
          <Typography key={s} sx={{ width: slotW, textAlign: 'center', fontSize: 9.5, fontWeight: 700, letterSpacing: '.06em', color: md3.onSurfaceVariant, pb: 0.5 }}>
            SLOT {s}
          </Typography>
        ))}
      </Stack>
    </Stack>
  );
}

const GridBody = memo(function GridBody({ day, view, times, slotW, focus }: { day: Day; view: SheetView; times: number[]; slotW: number; focus: GlanceFocus | null }) {
  const courses = view === 'short' ? [courseById('short')] : NINES;
  const nowIdx = times.findIndex((t) => t > NOW);
  return (
    <Box sx={{ position: 'relative' }}>
      {times.map((t) => (
        <Stack key={t} direction="row" data-row-time={t} sx={{ height: ROW_H, borderBottom: `1px solid ${md3.surfaceContainer}` }}>
          <Stack
            justifyContent="center"
            alignItems="center"
            sx={{
              width: GUTTER,
              flexShrink: 0,
              fontSize: 11,
              fontWeight: focus?.time === t ? 900 : 700,
              color: t < NOW ? md3.onSurfaceVariant : md3.onSurface,
              borderRight: `1px solid ${md3.outlineVariant}`,
              bgcolor: focus?.time === t ? md3.primaryContainer : undefined,
            }}
          >
            {fmtTime(t)}
          </Stack>
          {courses.map((c) => {
            const row = day.rowsByCourse[c.id].find((r) => r.time === t);
            const focused = focus?.course === c.id && focus.time === t;
            return (
              <Box
                key={c.id}
                data-cell={`${c.id}-${t}`}
                data-focused={focused ? 'true' : undefined}
                sx={{
                  width: slotW * 4,
                  position: 'relative',
                  borderRight: `1px solid ${md3.outlineVariant}`,
                  bgcolor: row?.band ? `${courseById(row.band).accent}0f` : t < NOW ? '#f6f8f6' : '#fff',
                  ...(focused && { outline: `3px solid ${md3.onSurface}`, outlineOffset: -3, zIndex: 3, animation: 'glanceFlash 1.2s ease 2' }),
                  '@keyframes glanceFlash': { '0%,100%': { boxShadow: 'inset 0 0 0 0 transparent' }, '50%': { boxShadow: `inset 0 0 0 999px ${md3.primaryContainer}` } },
                }}
              >
                {row && <RowChips row={row} slotW={slotW} day={day} />}
              </Box>
            );
          })}
        </Stack>
      ))}
      {nowIdx > 0 && <Box data-now-line sx={{ position: 'absolute', left: GUTTER - 4, right: 0, top: nowIdx * ROW_H - 1, height: 2, bgcolor: '#dc2626', zIndex: 4, '&::before': { content: '""', position: 'absolute', left: 0, top: -3, width: 8, height: 8, borderRadius: 99, bgcolor: '#dc2626' } }} />}
    </Box>
  );
});

const chipBase = { position: 'absolute' as const, top: 3, bottom: 3, borderRadius: radius.sm, padding: '2px 7px', display: 'flex', flexDirection: 'column' as const, justifyContent: 'center', overflow: 'hidden', whiteSpace: 'nowrap' as const, fontSize: 11, fontWeight: 800, lineHeight: '14px' };
const meta = { fontSize: 9.5, fontWeight: 700, letterSpacing: '.03em', opacity: 0.82 };

/** One course's four seats on one tee time, drawn the way the real sheet draws them. */
function RowChips({ row, slotW, day }: { row: Row; slotW: number; day: Day }) {
  const first = row.seats[0];
  if (first.state === 'block' || first.state === 'league') {
    const league = first.state === 'league';
    return (
      <div style={{ ...chipBase, left: 3, right: 3, color: '#fff', background: league ? '#7c3aed' : 'repeating-linear-gradient(135deg,#475569 0 8px,#334155 8px 16px)' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{(first.label ?? '').toUpperCase()}</span>
        <span style={meta}>{league ? 'LEAGUE' : 'BLOCKED'}</span>
      </div>
    );
  }
  const chips: ReactNode[] = [];
  if (row.band) {
    const src = courseById(row.band);
    for (const x of day.crossovers.filter((x) => x.course === row.course && x.time === row.time))
      chips.push(
        <div key={`x${x.slot}`} style={{ ...chipBase, left: x.slot * slotW + 2, width: x.players * slotW - 4, color: '#fff', background: `repeating-linear-gradient(135deg,${src.accent} 0 8px,${src.accent}d9 8px 16px)` }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name.toUpperCase()}</span>
          <span style={meta}>↪ FROM {src.name.toUpperCase()}</span>
        </div>,
      );
    row.seats.forEach((s, i) => {
      if (s.state === 'hold')
        chips.push(
          <div key={`h${i}`} title="Crossover hold: staff only" style={{ position: 'absolute', top: 3, bottom: 3, left: i * slotW + 2, width: slotW - 4, borderRadius: radius.sm, border: `1px dashed ${src.accent}80`, display: 'grid', placeItems: 'center', color: src.accent, fontSize: 9, fontWeight: 800, letterSpacing: '.04em' }}>
            HOLD
          </div>,
        );
    });
    return <>{chips}</>;
  }
  for (const b of day.bookings.filter((b) => b.course === row.course && b.time === row.time)) {
    const checked = b.state === 'in18' || b.state === 'in9';
    const noshow = b.state === 'noshow';
    chips.push(
      <div
        key={b.id}
        style={{
          ...chipBase,
          left: b.slot * slotW + 2,
          width: b.players * slotW - 4,
          color: checked ? '#fff' : noshow ? '#888' : md3.onSurface,
          background: checked ? md3.primary : noshow ? 'repeating-linear-gradient(45deg,#e8ece8 0 5px,#d0d4d0 5px 10px)' : '#fff',
          border: `1.5px solid ${checked ? md3.primary : noshow ? '#b0b8b0' : md3.primary}`,
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.name.toUpperCase()}</span>
        <span style={meta}>{noshow ? 'NO SHOW' : `${b.players}P · ${b.holes}H${b.turnsTo ? ` → ${courseById(b.turnsTo).abbr}` : ''}`}</span>
      </div>,
    );
  }
  row.seats.forEach((s, i) => {
    if (s.state === 'open' && slotW >= 40)
      chips.push(
        <div key={`o${i}`} style={{ position: 'absolute', top: 0, bottom: 0, left: i * slotW, width: slotW, display: 'grid', placeItems: 'center' }}>
          <span style={{ width: 16, height: 16, borderRadius: 99, background: '#c9d0ca', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 900, lineHeight: 1 }}>+</span>
        </div>,
      );
  });
  return <>{chips}</>;
}
