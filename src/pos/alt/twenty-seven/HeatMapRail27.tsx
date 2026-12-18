import { useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { md3 } from '../../../theme/tokens';
import { Stack } from '../../components/Stack';
import { KEY, seatColor, type Palette, type SeatState } from '../../../showcase/reviews/dec-15/tee-sheet-at-a-glance/glance-data';
import { DAY_END, NINE_ABBR, NINE_IDS, NINE_NAME, NOW, fmt, fmtSpan, phaseAt, phaseLabel, type Day27, type NineId, type Row27 } from './day27';
import { NOW_RED, accent } from './look';

/**
 * **At a glance**, option A from the Dec 15 review (the heat map Weston liked), carried into Alt for
 * the 27-hole sheet. Copied from `HeatMapRail.tsx` and changed where Dec 17 asked:
 *
 * - **Each nine on its own tee times.** A cell is as tall as that nine's interval, on one clock, so
 *   Valley's 10-minute cells sit beside Ponds' 8-minute ones.
 * - **The rotation, not just a tint.** A lane beside each nine shows what it is doing all day: the
 *   color of the nine its 18s turn to, the color of the nine its crossovers come from, gray for
 *   9 holes only. Crossovers are solid in the source nine's color; held seats are hatched in it.
 *   The cards on top name each rotation and light up the one in force where the sheet is.
 * - Three nines only (no short course), and the map takes the rail's full height.
 *
 * Tap a cell to jump the sheet there; drag the time column to scroll it.
 */

const SEAT = 11;
const GAP = 1;
const GROUP = SEAT * 4 + GAP * 3;
const LANE = 5;
const LANE_GAP = 2;
const BLOCK = LANE + LANE_GAP + GROUP;
const GROUP_GAP = 10;
const AXIS = 34;
const groupX = (i: number) => AXIS + i * (BLOCK + GROUP_GAP) + LANE + LANE_GAP;
const laneX = (i: number) => AXIS + i * (BLOCK + GROUP_GAP);
const SVG_W = AXIS + 3 * BLOCK + 2 * GROUP_GAP + 2;

export interface Rail27Api {
  day: Day27;
  start: number;
  window: { from: number; to: number };
  focus: { nine: NineId; time: number } | null;
  jump: (nine: NineId, time: number) => void;
  scrubTo: (time: number) => void;
  scrollBy: (minutes: number) => void;
}

export function HeatMapRail27({ api, mapHeight, defaultPalette = 'birdie' }: { api: Rail27Api; mapHeight: number; defaultPalette?: Palette }) {
  const [palette, setPalette] = useState<Palette>(defaultPalette);
  const [hover, setHover] = useState<{ nine: NineId; time: number } | null>(null);
  const [showKey, setShowKey] = useState(true);
  const drag = useRef<{ startY: number; startT: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const { day, window: win, focus, start } = api;
  const H = Math.max(260, mapHeight);
  const ppm = H / (DAY_END - start);
  const yOf = (t: number) => (t - start) * ppm;
  const tOf = (y: number) => start + y / ppm;

  const localY = (e: ReactPointerEvent) => {
    const r = svgRef.current?.getBoundingClientRect();
    return r ? ((e.clientY - r.top) * (H + 20)) / r.height - 20 : 0;
  };
  const onAxisDown = (e: ReactPointerEvent<SVGRectElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const y = localY(e);
    const inThumb = y >= yOf(win.from) && y <= yOf(win.to);
    const startT = inThumb ? win.from : tOf(y) - (win.to - win.from) / 2;
    if (!inThumb) api.scrubTo(startT);
    drag.current = { startY: y, startT };
  };
  const onAxisMove = (e: ReactPointerEvent<SVGRectElement>) => {
    if (drag.current) api.scrubTo(drag.current.startT + (localY(e) - drag.current.startY) / ppm);
  };
  const onAxisUp = () => {
    drag.current = null;
  };

  const shown = hover ?? focus;
  const shownRow = shown ? day.rowsByNine[shown.nine].find((r) => r.time === shown.time) : undefined;
  const hours: number[] = [];
  for (let t = Math.ceil(start / 60) * 60; t <= DAY_END; t += 60) hours.push(t);
  const fill = (s: SeatState, row: Row27) => (s === 'hold' ? `url(#${uid}-hold-${row.band})` : seatColor(s, palette, row.band ? accent(row.band) : undefined));

  return (
    <Stack sx={{ flex: 1, minHeight: 0, px: 1.25, pt: 1, gap: 0.75 }} data-heat-map data-palette={palette}>
      <Stack gap={0.5}>
        {day.windows.map((w) => {
          const on = win.from >= w.sendFirst && win.from < w.recvLast + day.setup[w.to].interval;
          return (
            <ButtonBase key={w.from} data-rail-rotation={`${w.from}-${w.to}`} data-on={on ? 'true' : 'false'} onClick={() => api.jump(w.from, w.sendFirst)} sx={{ justifyContent: 'flex-start', gap: 0.5, px: 0.75, py: 0.375, borderRadius: 1, fontSize: 10.5, fontWeight: 800, bgcolor: '#fff', border: on ? `2px solid ${accent(w.to)}` : `1px solid ${md3.outlineVariant}`, m: on ? 0 : '1px', textAlign: 'left' }}>
              <Box component="span" sx={{ color: accent(w.from) }}>{NINE_ABBR[w.from]}</Box>→<Box component="span" sx={{ color: accent(w.to) }}>{NINE_ABBR[w.to]}</Box>
              <Box component="span" sx={{ color: md3.onSurfaceVariant, fontWeight: 600 }}>
                {fmtSpan(w.sendFirst, w.sendLast)}
              </Box>
            </ButtonBase>
          );
        })}
      </Stack>

      <Box onWheel={(e) => api.scrollBy(e.deltaY * 0.6)} onPointerLeave={() => setHover(null)} sx={{ position: 'relative', alignSelf: 'center', touchAction: 'none', userSelect: 'none' }}>
        <svg ref={svgRef} width={SVG_W} height={H + 20} viewBox={`0 -20 ${SVG_W} ${H + 20}`} style={{ display: 'block' }}>
          <defs>
            {NINE_IDS.map((n) => (
              <pattern key={n} id={`${uid}-hold-${n}`} width={4} height={4} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width={4} height={4} fill="#fff" />
                <rect width={1.6} height={4} fill={accent(n)} />
              </pattern>
            ))}
          </defs>
          {NINE_IDS.map((n, i) => (
            <g key={n}>
              <text x={groupX(i) + GROUP / 2} y={-8} textAnchor="middle" fontSize={9.5} fontWeight={800} fill={accent(n)} letterSpacing=".04em">
                {NINE_ABBR[n]} · {day.setup[n].interval}′
              </text>
              <rect x={laneX(i)} y={-3} width={BLOCK} height={2} fill={accent(n)} />
              <rect x={groupX(i) - 1} y={yOf(day.setup[n].first) - 1} width={GROUP + 2} height={yOf(DAY_END) - yOf(day.setup[n].first) + 1} fill={md3.surfaceHighest} rx={2} />
              {/* What this nine is doing all day. */}
              {day.phases[n].map((p) =>
                p.kind === 'open' ? null : (
                  <rect key={p.start} data-rail-phase={`${n}-${p.kind}`} x={laneX(i)} y={yOf(p.start)} width={LANE} height={Math.max(1, yOf(p.end) - yOf(p.start))} rx={1.5} fill={p.kind === 'nineOnly' ? md3.outline : accent(p.other!)} />
                ),
              )}
            </g>
          ))}

          {hours.map((t) => (
            <g key={t}>
              <line x1={AXIS - 3} x2={SVG_W} y1={yOf(t)} y2={yOf(t)} stroke={md3.onSurface} strokeOpacity={0.07} />
              {t < DAY_END && (
                <text x={AXIS - 6} y={yOf(t) + 3.5} textAnchor="end" fontSize={8.5} fontWeight={700} fill={md3.onSurfaceVariant}>
                  {fmt(t).replace(':00', '')}
                </text>
              )}
            </g>
          ))}

          {NINE_IDS.map((n, i) =>
            day.rowsByNine[n].map((r) => {
              const y = yOf(r.time) + 0.4;
              const h = Math.max(1.5, day.setup[n].interval * ppm - 0.8);
              return r.seats.map((s, k) => (
                <g key={`${n}-${r.time}-${k}`}>
                  <rect x={groupX(i) + k * (SEAT + GAP)} y={y} width={SEAT} height={h} fill={fill(s.state, r)} rx={1} />
                  {s.state === 'noshow' && <circle cx={groupX(i) + k * (SEAT + GAP) + SEAT / 2} cy={y + h / 2} r={Math.min(2.2, h / 2.4)} fill={NOW_RED} />}
                </g>
              ));
            }),
          )}

          {/* Crossover windows: a dark line where each starts and ends on the nine that takes them. */}
          {day.windows.map((w) => {
            const i = NINE_IDS.indexOf(w.to);
            return [w.recvFirst, w.recvLast + day.setup[w.to].interval].map((t) => <line key={`${w.to}-${t}`} x1={groupX(i) - 2} x2={groupX(i) + GROUP + 2} y1={yOf(t)} y2={yOf(t)} stroke={md3.onSurface} strokeWidth={1.6} />);
          })}

          <line x1={AXIS - 3} x2={SVG_W} y1={yOf(NOW)} y2={yOf(NOW)} stroke={NOW_RED} strokeWidth={1.4} />
          <circle cx={AXIS - 3} cy={yOf(NOW)} r={2.6} fill={NOW_RED} />

          <rect data-glance-window x={laneX(0) - 3} y={yOf(win.from)} width={SVG_W - laneX(0) + 1} height={Math.max(6, yOf(win.to) - yOf(win.from))} fill="rgba(25,29,25,.06)" stroke={md3.onSurface} strokeWidth={1.5} rx={3} pointerEvents="none" />

          {NINE_IDS.map((n, i) =>
            day.rowsByNine[n].map((r) => (
              <rect
                key={`hit-${n}-${r.time}`}
                data-heat-row={`${n}-${r.time}`}
                x={laneX(i) - GROUP_GAP / 2}
                y={yOf(r.time)}
                width={BLOCK + GROUP_GAP}
                height={day.setup[n].interval * ppm}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onPointerEnter={() => setHover({ nine: n, time: r.time })}
                onClick={() => api.jump(n, r.time)}
              />
            )),
          )}

          {focus && (() => {
            const i = NINE_IDS.indexOf(focus.nine);
            return <rect data-heat-focus x={groupX(i) - 3} y={yOf(focus.time) - 2} width={GROUP + 6} height={day.setup[focus.nine].interval * ppm + 4} fill="none" stroke={md3.onSurface} strokeWidth={2} rx={2} pointerEvents="none" />;
          })()}

          <rect x={2} y={yOf(win.from)} width={5} height={Math.max(10, yOf(win.to) - yOf(win.from))} rx={2.5} fill={md3.onSurface} pointerEvents="none" />
          <rect data-glance-axis x={0} y={0} width={AXIS - 4} height={H} fill="transparent" style={{ cursor: 'ns-resize' }} onPointerDown={onAxisDown} onPointerMove={onAxisMove} onPointerUp={onAxisUp} onPointerCancel={onAxisUp} />
        </svg>
      </Box>

      <Box data-heat-readout sx={{ minHeight: 34, px: 1, py: 0.5, borderRadius: 1.5, bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}`, fontSize: 11.5, lineHeight: '15px' }}>
        {shown && shownRow ? (
          <>
            <b>
              {NINE_NAME[shown.nine]} · {fmt(shown.time)}
            </b>
            <Box component="span" sx={{ color: md3.onSurfaceVariant }}>
              {' — '}
              {describe(shownRow)}
            </Box>
            <Box sx={{ color: md3.onSurfaceVariant, fontSize: 10.5 }}>{phaseLabel(phaseAt(day.phases[shown.nine], shown.time).current)}</Box>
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
          {KEY.filter((k) => k.state !== 'league').map((k) => (
            <Stack key={k.state} direction="row" alignItems="center" gap={0.5} sx={{ fontSize: 10, color: md3.onSurfaceVariant, minWidth: 0 }}>
              <svg width={10} height={10} style={{ flexShrink: 0 }}>
                <rect x={0} y={0} width={10} height={10} rx={1} fill={k.state === 'hold' ? `url(#${uid}-hold-ponds)` : seatColor(k.state, palette, accent('ponds'))} stroke={k.state === 'open' || k.state === 'hold' ? md3.outlineVariant : undefined} />
                {k.state === 'noshow' && <circle cx={5} cy={5} r={2.2} fill={NOW_RED} />}
              </svg>
              <Typography noWrap sx={{ fontSize: 10 }}>{k.label}</Typography>
            </Stack>
          ))}
        </Box>
      )}
    </Stack>
  );
}

function describe(row: Row27) {
  const states = row.seats.map((s) => s.state);
  if (row.block) return row.block.kind === 'league' ? 'league' : 'blocked';
  const n = (s: SeatState) => states.filter((x) => x === s).length;
  const parts: string[] = [];
  if (n('open')) parts.push(`${n('open')} open`);
  if (n('hold')) parts.push(`${n('hold')} held for crossovers`);
  if (n('crossover')) parts.push(`${n('crossover')} turning in`);
  const taken = n('booked') + n('in9') + n('in18');
  if (taken) parts.push(`${taken} booked`);
  if (n('noshow')) parts.push(`${n('noshow')} no-show`);
  return parts.join(' · ') || 'full';
}
