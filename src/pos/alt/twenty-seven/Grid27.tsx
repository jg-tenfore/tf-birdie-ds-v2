import { memo, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { md3, radius } from '../../../theme/tokens';
import { DAY_END, NINE_ABBR, NINE_NAME, NOW, type Day27, type NineId, type Row27 } from './day27';
import { NOW_RED, PPM, accent, holdFill, pastBg, stripes } from './look';

/**
 * The 27-hole grid, **drawn to the clock**: a row is as tall as its nine's interval (8 minutes =
 * 44 px, 10 minutes = 55 px), so the same clock time sits at the same height on all three nines
 * even when their tee times don't line up. The left gutter is the clock (hours, half hours and
 * 10-minute ticks); each row carries its own tee time inside its nine's column.
 *
 * - **Turning groups** (18s on a rotation's first nine) carry a striped tab in the color of the nine
 *   they turn to, and say where and when: `→ VAL 8:10`. The rows of a rotation have a bar of that
 *   color down their left edge.
 * - **Crossover windows** on the receiving nine are tinted, barred and boxed between two dark lines
 *   in the color of the nine the groups come from. Crossovers are solid stripes that say
 *   `FROM PONDS 6:00`; empty seats held for them are hatched and say HOLD.
 */

export const GUTTER = 58;
export const TIME_W = 46;

export interface GridLayout {
  start: number;
  colW: number;
  slotW: number;
}

const yOf = (t: number, start: number) => (t - start) * PPM;

export const Grid27 = memo(function Grid27({
  day,
  layout,
  focus,
  onRow,
}: {
  day: Day27;
  layout: GridLayout;
  focus: { nine: NineId; time: number } | null;
  onRow: (nine: NineId, time: number, el: HTMLElement) => void;
}) {
  const { start, colW, slotW } = layout;
  const height = yOf(DAY_END, start);
  const ticks: number[] = [];
  for (let t = Math.ceil(start / 10) * 10; t <= DAY_END; t += 10) ticks.push(t);

  return (
    <Box data-grid27 sx={{ position: 'relative', height, width: GUTTER + colW * day.layout.nines.length, bgcolor: '#fff' }}>
      {/* The clock: hour and half-hour lines run across every nine, under the rows. */}
      {ticks.map((t) => {
        const hour = t % 60 === 0;
        const half = t % 30 === 0;
        return (
          <Box
            key={t}
            sx={{
              position: 'absolute',
              top: yOf(t, start),
              left: hour ? 0 : half ? GUTTER - 14 : GUTTER - 7,
              right: hour || half ? 0 : undefined,
              width: hour || half ? undefined : 7,
              height: 0,
              borderTop: half && !hour ? `1px dashed ${md3.outlineVariant}` : `1px solid ${md3.outlineVariant}`,
              zIndex: hour || half ? 0 : 2,
              pointerEvents: 'none',
            }}
          />
        );
      })}
      {ticks
        .filter((t) => t % 30 === 0 && t < DAY_END)
        .map((t) => (
          <Box
            key={`l${t}`}
            component="span"
            data-clock={t}
            sx={{ position: 'absolute', left: 6, top: yOf(t, start) + 2, fontSize: t % 60 === 0 ? 12 : 10, fontWeight: t % 60 === 0 ? 900 : 700, color: t % 60 === 0 ? md3.onSurface : md3.onSurfaceVariant, whiteSpace: 'nowrap', pointerEvents: 'none' }}
          >
            {clockLabel(t, t % 60 === 0)}
          </Box>
        ))}
      <Box sx={{ position: 'absolute', left: GUTTER - 1, top: 0, bottom: 0, borderLeft: `1px solid ${md3.outlineVariant}` }} />

      {day.layout.nines.map((nine, i) => {
        const rows = day.rowsByNine[nine];
        const bands = bandEdges(rows, day.setup[nine].interval);
        return (
          <Box key={nine} data-col27={nine} sx={{ position: 'absolute', top: 0, left: GUTTER + i * colW, width: colW, height, borderRight: `1px solid ${md3.outlineVariant}` }}>
            {day.setup[nine].first > start && (
              <Box data-before-first={nine} sx={{ position: 'absolute', left: 0, right: 0, top: 0, height: yOf(day.setup[nine].first, start), background: `repeating-linear-gradient(135deg, ${md3.surfaceContainer} 0 6px, ${md3.surface} 6px 12px)`, display: 'grid', placeItems: 'center', color: md3.onSurfaceVariant, fontSize: 11, fontWeight: 800, zIndex: 1 }}>
                First tee time {timeShort(day.setup[nine].first)} {day.setup[nine].first >= 720 ? 'PM' : 'AM'}
              </Box>
            )}
            {rows.map((r) => (
              <RowBox key={r.time} row={r} day={day} start={start} colW={colW} slotW={slotW} focused={focus?.nine === nine && focus.time === r.time} onRow={onRow} />
            ))}
            {bands.map((b) => (
              <Box
                key={b.from}
                data-band27={`${nine}-${b.from}`}
                sx={{ position: 'absolute', left: 0, right: 0, top: yOf(b.from, start) - 1, height: yOf(b.to, start) - yOf(b.from, start) + 2, borderTop: `2.5px solid ${md3.onSurface}`, borderBottom: `2.5px solid ${md3.onSurface}`, pointerEvents: 'none', zIndex: 3 }}
              >
                <Box sx={{ position: 'absolute', right: 4, top: -10, px: 0.75, height: 17, display: 'flex', alignItems: 'center', borderRadius: 99, bgcolor: accent(b.source), color: '#fff', fontSize: 9.5, fontWeight: 900, letterSpacing: '.05em', whiteSpace: 'nowrap' }}>
                  {b.source === nine ? 'SECOND NINES' : `CROSSOVERS FROM ${NINE_NAME[b.source].toUpperCase()}`}
                </Box>
              </Box>
            ))}
          </Box>
        );
      })}

      <Box data-now-line sx={{ position: 'absolute', left: GUTTER - 6, right: 0, top: yOf(NOW, start) - 1, height: 2, bgcolor: NOW_RED, zIndex: 5, pointerEvents: 'none', '&::before': { content: '""', position: 'absolute', left: 0, top: -3, width: 8, height: 8, borderRadius: 99, bgcolor: NOW_RED } }} />
    </Box>
  );
});

function clockLabel(t: number, hour: boolean) {
  const h = Math.floor(t / 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return hour ? `${h12} ${h >= 12 ? 'PM' : 'AM'}` : `${h12}:30`;
}

/** Where each crossover window on a nine starts and ends (end exclusive). */
function bandEdges(rows: Row27[], iv: number) {
  const out: { from: number; to: number; source: NineId }[] = [];
  rows.forEach((r, i) => {
    if (!r.band) return;
    const prev = rows[i - 1];
    if (!prev || prev.band !== r.band) out.push({ from: r.time, to: r.time, source: r.band });
    out[out.length - 1].to = r.time + iv;
  });
  return out;
}

function RowBox({ row, day, start, colW, slotW, focused, onRow }: { row: Row27; day: Day27; start: number; colW: number; slotW: number; focused: boolean; onRow: (nine: NineId, time: number, el: HTMLElement) => void }) {
  const iv = day.setup[row.nine].interval;
  const past = row.time < NOW;
  const bar = row.band ? accent(row.band) : row.sending ? accent(row.sending) : undefined;
  const click = (e: MouseEvent<HTMLElement>) => onRow(row.nine, row.time, e.currentTarget);
  return (
    <Box
      role="button"
      tabIndex={0}
      aria-label={`${NINE_NAME[row.nine]} ${timeShort(row.time)} ${row.time >= 720 ? 'PM' : 'AM'}`}
      data-row27={`${row.nine}-${row.time}`}
      data-focused={focused ? 'true' : undefined}
      data-band={row.band}
      data-sending={row.sending}
      onClick={click}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onRow(row.nine, row.time, e.currentTarget);
        }
      }}
      sx={{
        position: 'absolute',
        left: 0,
        width: colW - 1,
        top: yOf(row.time, start),
        height: iv * PPM,
        borderBottom: `1px solid ${md3.surfaceContainer}`,
        bgcolor: row.band ? `${accent(row.band)}1c` : past ? `${pastBg}cc` : 'transparent',
        cursor: 'pointer',
        zIndex: 1,
        outline: 'none',
        '&:hover': { bgcolor: row.band ? `${accent(row.band)}2b` : md3.surfaceContainer },
        '&:focus-visible': { boxShadow: `inset 0 0 0 2px ${md3.primary}` },
        ...(focused && { outline: `3px solid ${md3.onSurface}`, outlineOffset: -3, zIndex: 4, animation: 'g27Flash 1.2s ease 2' }),
        '@keyframes g27Flash': { '0%,100%': { boxShadow: 'inset 0 0 0 0 transparent' }, '50%': { boxShadow: `inset 0 0 0 999px ${md3.primaryContainer}` } },
      }}
    >
      {bar && <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, background: row.band ? bar : stripes(bar) }} />}
      <Box sx={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: TIME_W - 8, display: 'flex', flexDirection: 'column', justifyContent: 'center', lineHeight: 1.05 }}>
        <Box component="span" data-tee-time sx={{ fontSize: 12, fontWeight: 800, color: past ? md3.onSurfaceVariant : md3.onSurface }}>
          {timeShort(row.time)}
        </Box>
        <Box component="span" sx={{ fontSize: 8.5, fontWeight: 700, color: md3.onSurfaceVariant, letterSpacing: '.04em' }}>
          {row.time >= 720 ? 'PM' : 'AM'}
        </Box>
      </Box>
      <Box sx={{ position: 'absolute', left: TIME_W, top: 0, bottom: 0, width: slotW * 4 }}>
        <Seats row={row} day={day} slotW={slotW} />
      </Box>
    </Box>
  );
}

const timeShort = (t: number) => {
  const h = Math.floor(t / 60);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(t % 60).padStart(2, '0')}`;
};

const chip: CSSProperties = { position: 'absolute', top: 3, bottom: 3, borderRadius: radius.sm, padding: '1px 6px', display: 'flex', flexDirection: 'column', justifyContent: 'center', overflow: 'hidden', whiteSpace: 'nowrap', fontSize: 11, fontWeight: 800, lineHeight: '13px' };
const meta: CSSProperties = { fontSize: 9.5, fontWeight: 800, letterSpacing: '.03em', overflow: 'hidden', textOverflow: 'ellipsis' };
const ell: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis' };

function Seats({ row, day, slotW }: { row: Row27; day: Day27; slotW: number }) {
  if (row.block) {
    const league = row.block.kind === 'league';
    return (
      <div style={{ ...chip, left: 3, right: 3, color: '#fff', background: league ? '#7c3aed' : `repeating-linear-gradient(135deg,${md3.onSurfaceVariant} 0 8px,${md3.scrim} 8px 16px)` }}>
        <span style={ell}>{row.block.label.toUpperCase()}</span>
        <span style={{ ...meta, opacity: 0.85 }}>{league ? 'LEAGUE' : 'BLOCKED'}</span>
      </div>
    );
  }
  const out: ReactNode[] = [];
  if (row.band) {
    const src = accent(row.band);
    for (const x of day.crossovers.filter((x) => x.nine === row.nine && x.time === row.time))
      out.push(
        <div key={`x${x.slot}`} data-crossover27={x.bookingId} style={{ ...chip, left: x.slot * slotW + 2, width: x.players * slotW - 4, color: '#fff', background: stripes(src), boxShadow: `inset 0 0 0 1.5px ${src}` }}>
          <span style={ell}>{x.name.toUpperCase()}</span>
          <span style={meta}>
            {x.fromNine === row.nine ? `2ND NINE · STARTED ${timeShort(x.fromTime)}` : `FROM ${x.players * slotW > 110 ? NINE_NAME[x.fromNine].toUpperCase() : NINE_ABBR[x.fromNine]} ${timeShort(x.fromTime)}`}
          </span>
        </div>,
      );
    row.seats.forEach((s, i) => {
      if (s.state === 'hold')
        out.push(
          <div key={`h${i}`} data-hold27 title="Held for a turning group: staff only" style={{ position: 'absolute', top: 3, bottom: 3, left: i * slotW + 2, width: slotW - 4, borderRadius: radius.sm, border: `1.5px dashed ${src}`, background: holdFill(src), display: 'grid', placeItems: 'center', color: src, fontSize: 9.5, fontWeight: 900, letterSpacing: '.05em' }}>
            HOLD
          </div>,
        );
    });
    return <>{out}</>;
  }
  for (const b of day.bookings.filter((b) => b.nine === row.nine && b.time === row.time)) {
    const checked = b.state === 'in18' || b.state === 'in9';
    const noshow = b.state === 'noshow';
    const turn = b.turnsTo ? accent(b.turnsTo) : undefined;
    const w = b.players * slotW - 4;
    const tab = turn ? 13 : 0;
    out.push(
      <div
        key={b.id}
        data-booking27={b.id}
        data-turns={b.turnsTo}
        style={{
          ...chip,
          left: b.slot * slotW + 2,
          width: w,
          paddingRight: 6 + tab,
          color: checked ? '#fff' : noshow ? md3.outline : md3.onSurface,
          background: checked ? md3.primary : noshow ? `repeating-linear-gradient(45deg,${md3.surfaceHigh} 0 5px,${md3.surfaceHighest} 5px 10px)` : '#fff',
          border: `1.5px solid ${turn ?? (noshow ? md3.outlineVariant : md3.primary)}`,
        }}
      >
        <span style={ell}>{b.name.toUpperCase()}</span>
        <span style={{ ...meta, opacity: turn ? 1 : 0.82 }}>
          {noshow ? 'NO SHOW' : turn ? `${w > 120 ? `${b.players}P · 18H ` : '18H '}${b.turnsTo === b.nine ? '↻' : `→ ${NINE_ABBR[b.turnsTo!]}`} ${timeShort(b.turnAt!)}` : `${b.players}P · ${b.holes}H`}
        </span>
        {turn && <span aria-hidden style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: tab, background: stripes(turn) }} />}
      </div>,
    );
  }
  row.seats.forEach((s, i) => {
    if (s.state === 'open' && slotW >= 36)
      out.push(
        <div key={`o${i}`} style={{ position: 'absolute', top: 0, bottom: 0, left: i * slotW, width: slotW, display: 'grid', placeItems: 'center' }}>
          <span style={{ width: 16, height: 16, borderRadius: 99, background: md3.outlineVariant, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 900, lineHeight: 1 }}>+</span>
        </div>,
      );
  });
  return <>{out}</>;
}
