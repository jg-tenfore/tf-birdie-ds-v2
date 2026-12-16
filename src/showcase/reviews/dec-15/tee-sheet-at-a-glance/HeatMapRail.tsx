import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { md3 } from '../../../../theme/tokens';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { COURSES, DAY_END, DAY_START, KEY, NOW, ROTATIONS, TURN, courseById, fmtHour, fmtTime, openSeats, heldSeats, seatColor, type CourseId, type Palette, type SeatState } from './glance-data';
import type { RailApi } from './GlanceTeeSheet';

/**
 * Proposal A · **Heat map rail.** The closest to what the client uses today: the whole day in one
 * column per nine plus the short course, one cell per seat, colored by where that seat is in its
 * day (open, booked, checked in for 9 or 18, crossover, blocked). Nothing scrolls: 6 AM to 7 PM fits.
 *
 * - **Tap a cell** and the sheet jumps to that course and time and flashes the row. (Their software
 *   uses a double-click because a single click selects; on a touch screen one tap is the gesture.)
 * - **The time column is a scrollbar.** The dark thumb is the slice of the day the sheet is showing;
 *   drag it, or tap the column, to move the sheet. A wheel or trackpad over the map scrolls the sheet.
 * - **Crossover bands** sit between two black lines on the nine that receives them, tinted with the
 *   color of the nine the groups come from, the way the client reads their rotations today.
 * - **Colors**: Birdie's single green ramp, or the client's familiar key, so a switching club keeps
 *   the habit while staff learn the new sheet.
 */

const SEAT = 10;
const GAP = 1;
const GROUP = SEAT * 4 + GAP * 3;
const GROUP_GAP = 7;
const AXIS = 36;
const MAP_H = 500;
const PPM = MAP_H / (DAY_END - DAY_START);
const yOf = (t: number) => (t - DAY_START) * PPM;
const tOf = (y: number) => DAY_START + y / PPM;
const groupX = (i: number) => AXIS + i * (GROUP + GROUP_GAP);
const SVG_W = groupX(COURSES.length) - GROUP_GAP + 2;

export function HeatMapRail({ api, defaultPalette = 'birdie' }: { api: RailApi; defaultPalette?: Palette }) {
  const [palette, setPalette] = useState<Palette>(defaultPalette);
  const [hover, setHover] = useState<{ course: CourseId; time: number } | null>(null);
  const [showKey, setShowKey] = useState(true);
  const drag = useRef<{ startY: number; startT: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { day, window: win, focus, view } = api;

  // In SVG units, so it still works when the page scales the sheet down to fit.
  const localY = (e: ReactPointerEvent) => {
    const r = svgRef.current?.getBoundingClientRect();
    return r ? ((e.clientY - r.top) * (MAP_H + 20)) / r.height - 20 : 0;
  };

  // The time axis behaves like a scrollbar: press anywhere on it to bring that time to the top, then drag.
  const onAxisDown = (e: ReactPointerEvent<SVGRectElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const y = localY(e);
    const inThumb = y >= yOf(win.from) && y <= yOf(win.to + 8);
    const startT = inThumb ? win.from : tOf(y) - (win.to - win.from) / 2;
    if (!inThumb) api.scrubTo(startT);
    drag.current = { startY: y, startT };
  };
  const onAxisMove = (e: ReactPointerEvent<SVGRectElement>) => {
    if (!drag.current) return;
    api.scrubTo(drag.current.startT + (localY(e) - drag.current.startY) / PPM);
  };
  const onAxisUp = () => {
    drag.current = null;
  };

  const shown = hover ?? focus;
  const shownRow = shown ? day.rowsByCourse[shown.course].find((r) => r.time === shown.time) : undefined;
  const viewCols = view === 'short' ? ['short'] : ['ponds', 'valley', 'rolling'];
  const viewIdx = viewCols.map((id) => COURSES.findIndex((c) => c.id === id));
  const winX0 = groupX(Math.min(...viewIdx)) - 3;
  const winX1 = groupX(Math.max(...viewIdx)) + GROUP + 3;

  return (
    <Stack sx={{ flex: 1, minHeight: 0, px: 1.25, pt: 1, gap: 0.75 }} data-heat-map data-palette={palette}>
      <Stack direction="row" gap={0.5} alignItems="center">
        <Icon name="call_split" size={15} color={md3.onSurfaceVariant} />
        {ROTATIONS.map((r) => (
          <Box key={r.from} data-rotation={`${r.from}-${r.to}`} sx={{ fontSize: 9.5, fontWeight: 800, px: 0.625, py: 0.25, borderRadius: 99, bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}`, whiteSpace: 'nowrap', letterSpacing: '.02em' }}>
            <Box component="span" sx={{ color: courseById(r.from).accent }}>{courseById(r.from).abbr}</Box> → <Box component="span" sx={{ color: courseById(r.to).accent }}>{courseById(r.to).abbr}</Box>
            <Box component="span" sx={{ color: md3.onSurfaceVariant, fontWeight: 600 }}> till {fmtTime(r.end).replace(' AM', '').replace(' PM', '')}</Box>
          </Box>
        ))}
      </Stack>

      <Box
        onWheel={(e) => api.scrollBy(e.deltaY * 0.6)}
        onPointerLeave={() => setHover(null)}
        sx={{ position: 'relative', alignSelf: 'center', touchAction: 'none', userSelect: 'none' }}
      >
        <svg ref={svgRef} width={SVG_W} height={MAP_H + 20} viewBox={`0 -20 ${SVG_W} ${MAP_H + 20}`} style={{ display: 'block' }}>
          {COURSES.map((c, i) => (
            <g key={c.id}>
              <text x={groupX(i) + GROUP / 2} y={-8} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={c.accent} letterSpacing=".04em">
                {c.abbr}
              </text>
              <rect x={groupX(i)} y={-3} width={GROUP} height={2} fill={c.accent} />
              <rect x={groupX(i) - 1} y={yOf(c.first) - 1} width={GROUP + 2} height={yOf(c.last + c.interval) - yOf(c.first) + 1} fill="#d9dfda" rx={2} />
            </g>
          ))}

          {/* Hour lines and labels. */}
          {Array.from({ length: 14 }, (_, k) => DAY_START + k * 60).map((t) => (
            <g key={t}>
              <line x1={AXIS - 3} x2={SVG_W} y1={yOf(t)} y2={yOf(t)} stroke="#000" strokeOpacity={0.06} />
              {t < DAY_END && (
                <text x={AXIS - 6} y={yOf(t) + 3.5} textAnchor="end" fontSize={8.5} fontWeight={700} fill={md3.onSurfaceVariant}>
                  {fmtHour(t)}
                </text>
              )}
            </g>
          ))}

          {/* Seats. */}
          {COURSES.map((c, i) =>
            day.rowsByCourse[c.id].map((r) => {
              const y = yOf(r.time) + 0.4;
              const h = Math.max(1.5, c.interval * PPM - 0.8);
              const from = r.band ? courseById(r.band).accent : undefined;
              return r.seats.map((s, k) => (
                <SeatRect key={`${c.id}-${r.time}-${k}`} x={groupX(i) + k * (SEAT + GAP)} y={y} h={h} state={s.state} palette={palette} from={from} />
              ));
            }),
          )}

          {/* Crossover bands: a black line where each starts and ends, like the client reads them today. */}
          {ROTATIONS.map((r) => {
            const i = COURSES.findIndex((c) => c.id === r.to);
            return [r.start + TURN, r.end + TURN + 8].map((t) => <line key={`${r.to}-${t}`} x1={groupX(i) - 2} x2={groupX(i) + GROUP + 2} y1={yOf(t)} y2={yOf(t)} stroke="#111" strokeWidth={1.6} />);
          })}

          {/* Now. */}
          <line x1={AXIS - 3} x2={SVG_W} y1={yOf(NOW)} y2={yOf(NOW)} stroke="#dc2626" strokeWidth={1.4} />
          <circle cx={AXIS - 3} cy={yOf(NOW)} r={2.6} fill="#dc2626" />

          {/* The slice of the day the sheet is showing, over the columns it is showing. */}
          <rect data-glance-window x={winX0} y={yOf(win.from)} width={winX1 - winX0} height={Math.max(6, yOf(win.to + 8) - yOf(win.from))} fill="rgba(25,29,25,.06)" stroke={md3.onSurface} strokeWidth={1.5} rx={3} pointerEvents="none" />

          {/* Tap targets: one per course per tee time. */}
          {COURSES.map((c, i) =>
            day.rowsByCourse[c.id].map((r) => (
              <rect
                key={`hit-${c.id}-${r.time}`}
                data-heat-row={`${c.id}-${r.time}`}
                x={groupX(i) - GROUP_GAP / 2}
                y={yOf(r.time)}
                width={GROUP + GROUP_GAP}
                height={c.interval * PPM}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onPointerEnter={() => setHover({ course: c.id, time: r.time })}
                onClick={() => api.jump(c.id, r.time)}
              />
            )),
          )}

          {focus && (() => {
            const i = COURSES.findIndex((c) => c.id === focus.course);
            const c = COURSES[i];
            return <rect data-heat-focus x={groupX(i) - 3} y={yOf(focus.time) - 2} width={GROUP + 6} height={c.interval * PPM + 4} fill="none" stroke={md3.onSurface} strokeWidth={2} rx={2} pointerEvents="none" />;
          })()}

          {/* The time axis as a scrollbar thumb. */}
          <rect x={2} y={yOf(win.from)} width={5} height={Math.max(10, yOf(win.to + 8) - yOf(win.from))} rx={2.5} fill={md3.onSurface} pointerEvents="none" />
          <rect data-glance-axis x={0} y={0} width={AXIS - 4} height={MAP_H} fill="transparent" style={{ cursor: 'ns-resize' }} onPointerDown={onAxisDown} onPointerMove={onAxisMove} onPointerUp={onAxisUp} onPointerCancel={onAxisUp} />
        </svg>
      </Box>

      <Box data-heat-readout sx={{ minHeight: 34, px: 1, py: 0.5, borderRadius: 1.5, bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}`, fontSize: 11.5, lineHeight: '15px' }}>
        {shown && shownRow ? (
          <>
            <b>
              {courseById(shown.course).name} · {fmtTime(shown.time)}
            </b>
            <Box component="span" sx={{ color: md3.onSurfaceVariant }}>
              {' — '}
              {describe(shownRow.seats.map((s) => s.state), openSeats(shownRow), heldSeats(shownRow))}
            </Box>
          </>
        ) : (
          <Box component="span" sx={{ color: md3.onSurfaceVariant }}>Tap a cell to jump the sheet there. Drag the time column to scroll.</Box>
        )}
      </Box>

      <Stack direction="row" alignItems="center" gap={0.75}>
        <ButtonBase onClick={() => setShowKey((k) => !k)} data-heat-key-toggle sx={{ fontSize: 11, fontWeight: 800, color: md3.onSurfaceVariant, letterSpacing: '.05em' }}>
          KEY {showKey ? '▾' : '▸'}
        </ButtonBase>
        <Box sx={{ flex: 1 }} />
        <Stack direction="row" sx={{ p: 0.25, borderRadius: 99, bgcolor: md3.surfaceContainer }}>
          {(['birdie', 'familiar'] as const).map((p) => (
            <ButtonBase key={p} data-palette-option={p} aria-pressed={palette === p} onClick={() => setPalette(p)} sx={{ height: 24, px: 1, borderRadius: 99, fontSize: 11, fontWeight: 700, ...(palette === p && { bgcolor: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.14)' }) }}>
              {p === 'birdie' ? 'Birdie colors' : 'Familiar colors'}
            </ButtonBase>
          ))}
        </Stack>
      </Stack>
      {showKey && (
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: 1, rowGap: 0.25, pb: 1 }}>
          {KEY.map((k) => (
            <Stack key={k.state} direction="row" alignItems="center" gap={0.5} sx={{ fontSize: 10, color: md3.onSurfaceVariant, minWidth: 0 }}>
              <svg width={10} height={10} style={{ flexShrink: 0 }}>
                <SeatRect x={0} y={0} h={10} state={k.state} palette={palette} from={courseById('ponds').accent} outline />
              </svg>
              <Typography noWrap sx={{ fontSize: 10 }}>{k.label}</Typography>
            </Stack>
          ))}
        </Box>
      )}
    </Stack>
  );
}

function SeatRect({ x, y, h, state, palette, from, outline }: { x: number; y: number; h: number; state: SeatState; palette: Palette; from?: string; outline?: boolean }) {
  const fill = seatColor(state, palette, from);
  return (
    <>
      <rect x={x} y={y} width={SEAT} height={h} fill={fill} rx={1} stroke={outline && state === 'open' ? md3.outlineVariant : undefined} />
      {state === 'noshow' && <circle cx={x + SEAT / 2} cy={y + h / 2} r={Math.min(2.2, h / 2.4)} fill="#dc2626" />}
    </>
  );
}

function describe(states: SeatState[], open: number, held: number) {
  if (states[0] === 'block') return 'blocked';
  if (states[0] === 'league') return 'league';
  const parts: string[] = [];
  if (open) parts.push(`${open} open`);
  if (held) parts.push(`${held} held for crossovers`);
  const x = states.filter((s) => s === 'crossover').length;
  if (x) parts.push(`${x} turning`);
  const taken = states.filter((s) => s === 'booked' || s === 'in9' || s === 'in18').length;
  if (taken) parts.push(`${taken} booked`);
  const ns = states.filter((s) => s === 'noshow').length;
  if (ns) parts.push(`${ns} no-show`);
  return parts.join(' · ') || 'full';
}
