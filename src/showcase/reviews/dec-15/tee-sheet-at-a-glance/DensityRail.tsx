import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { md3 } from '../../../../theme/tokens';
import { Stack } from '../../../../pos/components/Stack';
import { COURSES, NOW, WEEK, bookedShare, buildDay, fmtHour, openSeats, type CourseId, type Day, type Row } from './glance-data';
import type { RailApi } from './GlanceTeeSheet';

/**
 * Proposal B · **Busy by hour.** The manager's version of the zoomed-out view: instead of a cell per
 * seat, one block per hour per course, shaded by how full it is, with the number written in. It
 * answers "where are the bookings?" in one look and stays readable on a small screen.
 *
 * - **The week strip** on top is the client's day header (% booked for each day); tap a day to load it.
 * - **% booked / Open seats** switches what the blocks say: how full, or how many seats are left.
 * - **Tap a block** and the sheet jumps to the first open time in that hour on that course.
 * - **The outlined box** is the slice of the day the sheet is showing; drag the hour column or wheel
 *   over the grid to move it.
 * - Seats held for crossovers are left out of both numbers: they can't be sold online or over the phone.
 */

const HOURS = Array.from({ length: 13 }, (_, k) => 6 * 60 + k * 60);
const ROW = 38;
const LABEL = 50;

type Mode = 'share' | 'open';

interface HourCell {
  course: CourseId;
  hour: number;
  share: number;
  open: number;
  rows: Row[];
  blocked: boolean;
}

function hourCells(day: Day): HourCell[] {
  const out: HourCell[] = [];
  for (const c of COURSES)
    for (const h of HOURS) {
      const rows = day.rowsByCourse[c.id].filter((r) => r.time >= h && r.time < h + 60);
      out.push({ course: c.id, hour: h, share: bookedShare(rows), open: rows.reduce((n, r) => n + openSeats(r), 0), rows, blocked: rows.length > 0 && rows.every((r) => r.seats[0].state === 'block' || r.seats[0].state === 'league') });
    }
  return out;
}

/** White to Birdie green; the text flips to white past the middle. */
function shade(share: number) {
  const stops = ['#ffffff', '#dff3e6', '#b6e2c4', '#7cc795', '#3aa465', '#17843f', '#0b5a2a'];
  return stops[Math.min(stops.length - 1, Math.round(share * (stops.length - 1)))];
}

export function DensityRail({ api, defaultMode = 'share' }: { api: RailApi; defaultMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(defaultMode);
  const { day, window: win, view, seed } = api;
  const cells = useMemo(() => hourCells(day), [day]);
  const week = useMemo(() => WEEK.map((w) => ({ ...w, share: bookedShare(buildDay(w.seed).rows) })), []);
  const drag = useRef<{ startY: number; startT: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const nines = cells.filter((c) => c.course !== 'short');
  const busiest = nines.reduce((a, b) => (b.share > a.share ? b : a));
  const later = nines.filter((c) => c.hour + 60 > NOW && !c.blocked);
  const roomiest = later.length ? later.reduce((a, b) => (b.open > a.open ? b : a)) : undefined;
  const golfers = day.bookings.filter((b) => b.state !== 'noshow').reduce((n, b) => n + b.players, 0);

  const colW = (300 - 20 - LABEL) / COURSES.length;
  const yOf = (t: number) => ((t - HOURS[0]) / 60) * ROW;
  const tOf = (y: number) => HOURS[0] + (y / ROW) * 60;
  const viewIdx = (view === 'short' ? ['short'] : ['ponds', 'valley', 'rolling']).map((id) => COURSES.findIndex((c) => c.id === id));
  // In layout pixels, so it still works when the page scales the sheet down to fit.
  const localY = (e: ReactPointerEvent) => {
    const el = gridRef.current;
    const r = el?.getBoundingClientRect();
    return el && r ? ((e.clientY - r.top) * el.offsetHeight) / r.height : 0;
  };

  const jumpInto = (cell: HourCell) => {
    const firstOpen = cell.rows.find((r) => openSeats(r) > 0 && r.time >= Math.min(NOW, cell.hour + 59)) ?? cell.rows.find((r) => openSeats(r) > 0) ?? cell.rows[0];
    if (firstOpen) api.jump(cell.course, firstOpen.time);
  };

  return (
    <Stack sx={{ flex: 1, minHeight: 0, px: 1.25, pt: 1, gap: 1 }} data-density data-density-mode={mode}>
      <Stack direction="row" gap={0.375}>
        {week.map((w) => (
          <ButtonBase
            key={w.seed}
            data-week-day={w.label}
            aria-pressed={w.seed === seed}
            onClick={() => api.setSeed(w.seed)}
            sx={{ flex: 1, flexDirection: 'column', py: 0.5, borderRadius: 1.5, border: `1.5px solid ${w.seed === seed ? md3.onSurface : 'transparent'}`, bgcolor: w.seed === seed ? '#fff' : md3.surfaceContainer }}
          >
            <Typography sx={{ fontSize: 10, fontWeight: 800, color: md3.onSurfaceVariant }}>{w.label}</Typography>
            <Typography sx={{ fontSize: 12.5, fontWeight: 900 }}>{Math.round(w.share * 100)}%</Typography>
          </ButtonBase>
        ))}
      </Stack>

      <Stack direction="row" gap={0.75}>
        <Stat label="Booked" value={`${Math.round(bookedShare(day.rows) * 100)}%`} />
        <Stat label="Golfers" value={String(golfers)} />
        <Stat label="Busiest" value={`${fmtHour(busiest.hour)} ${abbr(busiest.course)}`} />
      </Stack>
      {roomiest && (
        <ButtonBase data-roomiest onClick={() => jumpInto(roomiest)} sx={{ justifyContent: 'flex-start', textAlign: 'left', px: 1, py: 0.625, borderRadius: 1.5, bgcolor: md3.primaryContainer, fontSize: 11.5, fontWeight: 700, lineHeight: '15px' }}>
          Most room left: {COURSES.find((c) => c.id === roomiest.course)!.name}, {fmtHour(roomiest.hour)}, {roomiest.open} seats open →
        </ButtonBase>
      )}

      <Stack direction="row" alignItems="center">
        <Typography sx={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.05em', color: md3.onSurfaceVariant, flex: 1 }}>BY HOUR</Typography>
        <Stack direction="row" sx={{ p: 0.25, borderRadius: 99, bgcolor: md3.surfaceContainer }}>
          {(['share', 'open'] as const).map((m) => (
            <ButtonBase key={m} data-density-option={m} aria-pressed={mode === m} onClick={() => setMode(m)} sx={{ height: 24, px: 1, borderRadius: 99, fontSize: 11, fontWeight: 700, ...(mode === m && { bgcolor: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.14)' }) }}>
              {m === 'share' ? '% booked' : 'Open seats'}
            </ButtonBase>
          ))}
        </Stack>
      </Stack>

      <Box onWheel={(e) => api.scrollBy(e.deltaY * 0.6)} sx={{ userSelect: 'none' }}>
        <Stack direction="row" sx={{ pl: `${LABEL}px`, mb: 0.375 }}>
          {COURSES.map((c) => (
            <Typography key={c.id} sx={{ width: colW, textAlign: 'center', fontSize: 9.5, fontWeight: 800, color: c.accent, borderBottom: `2px solid ${c.accent}`, mx: '1px' }}>
              {c.abbr}
            </Typography>
          ))}
        </Stack>
        <Box ref={gridRef} sx={{ position: 'relative', height: HOURS.length * ROW }}>
          <Box
            data-glance-axis
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              const y = localY(e);
              const inBox = y >= yOf(win.from) && y <= yOf(win.to + 8);
              const startT = inBox ? win.from : tOf(y) - (win.to - win.from) / 2;
              if (!inBox) api.scrubTo(startT);
              drag.current = { startY: y, startT };
            }}
            onPointerMove={(e) => drag.current && api.scrubTo(drag.current.startT + ((localY(e) - drag.current.startY) / ROW) * 60)}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            sx={{ position: 'absolute', left: 0, top: 0, width: LABEL - 4, bottom: 0, cursor: 'ns-resize', touchAction: 'none', zIndex: 2 }}
          />
          {HOURS.map((h, i) => (
            <Stack key={h} direction="row" sx={{ position: 'absolute', top: i * ROW, left: 0, right: 0, height: ROW }}>
              <Typography sx={{ width: LABEL, fontSize: 10.5, fontWeight: 700, color: md3.onSurfaceVariant, pt: 0.5, pl: 1.25 }}>{fmtHour(h)}</Typography>
              {COURSES.map((c) => {
                const cell = cells.find((x) => x.course === c.id && x.hour === h)!;
                const empty = cell.rows.length === 0;
                const bg = cell.blocked ? 'repeating-linear-gradient(135deg,#94a3b8 0 5px,#cbd5e1 5px 10px)' : empty ? 'transparent' : shade(cell.share);
                const dark = !cell.blocked && cell.share > 0.55;
                return (
                  <ButtonBase
                    key={c.id}
                    data-density-cell={`${c.id}-${h / 60}`}
                    disabled={empty}
                    onClick={() => jumpInto(cell)}
                    sx={{ width: colW - 2, m: '1px', borderRadius: 1, background: bg, border: empty ? `1px dashed ${md3.outlineVariant}` : `1px solid rgba(0,0,0,.06)`, color: dark ? '#fff' : md3.onSurface, fontSize: 12, fontWeight: 800, opacity: h + 60 <= NOW ? 0.55 : 1 }}
                  >
                    {empty ? '' : cell.blocked ? <Box component="span" sx={{ fontSize: 9.5, color: '#1e293b' }}>BLOCK</Box> : mode === 'share' ? `${Math.round(cell.share * 100)}%` : cell.open}
                  </ButtonBase>
                );
              })}
            </Stack>
          ))}
          <Box sx={{ position: 'absolute', left: LABEL - 4, right: 0, top: yOf(NOW), height: 2, bgcolor: '#dc2626', pointerEvents: 'none', zIndex: 3 }} />
          <Box
            data-glance-window
            sx={{
              position: 'absolute',
              pointerEvents: 'none',
              zIndex: 3,
              top: yOf(win.from),
              height: Math.max(8, yOf(win.to + 8) - yOf(win.from)),
              left: LABEL + Math.min(...viewIdx) * colW - 2,
              width: (Math.max(...viewIdx) - Math.min(...viewIdx) + 1) * colW + 4,
              border: `2px solid ${md3.onSurface}`,
              borderRadius: 1.5,
              boxShadow: '0 0 0 999px rgba(255,255,255,0)',
            }}
          />
          <Box sx={{ position: 'absolute', left: 2, width: 5, borderRadius: 99, bgcolor: md3.onSurface, top: yOf(win.from), height: Math.max(10, yOf(win.to + 8) - yOf(win.from)), pointerEvents: 'none' }} />
        </Box>
      </Box>
      <Typography sx={{ fontSize: 10.5, color: md3.onSurfaceVariant, lineHeight: '14px', pb: 1 }}>
        Tap a block to jump to its first open time. Seats held for crossovers aren’t counted. Faded hours are past.
      </Typography>
    </Stack>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ flex: 1, minWidth: 0, px: 1, py: 0.5, borderRadius: 1.5, bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}` }}>
      <Typography sx={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '.05em', color: md3.onSurfaceVariant }}>{label.toUpperCase()}</Typography>
      <Typography noWrap sx={{ fontSize: 14, fontWeight: 900 }}>
        {value}
      </Typography>
    </Box>
  );
}

const abbr = (id: CourseId) => COURSES.find((c) => c.id === id)!.abbr;
