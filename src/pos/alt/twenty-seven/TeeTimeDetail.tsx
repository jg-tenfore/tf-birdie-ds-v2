import { Box, IconButton, Typography } from '@mui/material';
import { md3 } from '../../../theme/tokens';
import { Icon } from '../../components/primitives';
import { Stack } from '../../components/Stack';
import { NINE_NAME, fmt, phaseAt, type Day27, type NineId } from './day27';
import { PhasePill } from './Rotation27';
import { accent, stripes } from './look';

/** A tee time, read-only: who's on it, how many holes, and the rotation it's part of. */
export function TeeTimeDetail({ day, nine, time, onClose }: { day: Day27; nine: NineId; time: number; onClose: () => void }) {
  const row = day.rowsByNine[nine].find((r) => r.time === time);
  if (!row) return null;
  const { current } = phaseAt(day.phases[nine], time);
  const bookings = day.bookings.filter((b) => b.nine === nine && b.time === time);
  const crossovers = day.crossovers.filter((x) => x.nine === nine && x.time === time);
  const open = row.seats.filter((s) => s.state === 'open').length;
  const held = row.seats.filter((s) => s.state === 'hold').length;
  const status = { booked: 'Booked', in9: 'Checked in', in18: 'Checked in', noshow: 'No-show' } as const;

  return (
    <Stack data-tee-detail={`${nine}-${time}`} gap={1} sx={{ width: 320, p: 1.75 }}>
      <Stack direction="row" alignItems="center" gap={1}>
        <Box sx={{ width: 6, alignSelf: 'stretch', borderRadius: 99, bgcolor: accent(nine) }} />
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 16, fontWeight: 900 }}>
            {NINE_NAME[nine]} · {fmt(time)}
          </Typography>
          <Typography sx={{ fontSize: 11.5, color: md3.onSurfaceVariant }}>Tee times every {day.setup[nine].interval} min on {NINE_NAME[nine]}</Typography>
        </Stack>
        <IconButton size="small" aria-label="Close tee time" onClick={onClose}>
          <Icon name="close" size={18} />
        </IconButton>
      </Stack>
      <Box>
        <PhasePill phase={current} size="sm" />
      </Box>

      {row.block && (
        <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
          {row.block.kind === 'league' ? 'League' : 'Blocked'}: {row.block.label}
        </Typography>
      )}

      {crossovers.map((x) => (
        <Line key={x.bookingId} swatch={stripes(accent(x.fromNine))} title={`${x.name} · ${x.players} ${x.players === 1 ? 'player' : 'players'}`} sub={x.fromNine === nine ? `Second nine · 18 holes. Started at ${fmt(x.fromTime)}, back on the first tee at ${fmt(x.time)}.` : `Crossover · 18 holes. Teed off ${NINE_NAME[x.fromNine]} at ${fmt(x.fromTime)}, turns here at ${fmt(x.time)}.`} />
      ))}
      {bookings.map((b) => (
        <Line
          key={b.id}
          swatch={b.turnsTo ? stripes(accent(b.turnsTo)) : b.state === 'in9' || b.state === 'in18' ? md3.primary : '#fff'}
          title={`${b.name} · ${b.players} ${b.players === 1 ? 'player' : 'players'}`}
          sub={`${status[b.state]} · ${b.holes} holes${b.turnsTo ? (b.turnsTo === nine ? `. Goes round again at ${fmt(b.turnAt!)} (held for them).` : `. Turns to ${NINE_NAME[b.turnsTo]} at ${fmt(b.turnAt!)} (held for them).`) : ''}`}
        />
      ))}
      {held > 0 && <Line swatch={`${accent(row.band!)}40`} title={`${held} ${held === 1 ? 'seat' : 'seats'} held`} sub={`${row.band === nine ? 'For groups starting their second nine' : `For groups turning from ${NINE_NAME[row.band!]}`}. Staff only: online and phone can't book them.`} />}
      {open > 0 && <Line swatch="#fff" title={`${open} open ${open === 1 ? 'seat' : 'seats'}`} sub={time >= day.layout.nineOnlyFrom ? '9 holes only at this time.' : row.sending ? (row.sending === nine ? 'An 18 here goes round again.' : `An 18 here turns to ${NINE_NAME[row.sending]}.`) : '9 holes.'} />}
      <Typography sx={{ fontSize: 10.5, color: md3.onSurfaceVariant }}>Read only in this prototype.</Typography>
    </Stack>
  );
}

function Line({ swatch, title, sub }: { swatch: string; title: string; sub: string }) {
  return (
    <Stack direction="row" gap={1} alignItems="flex-start">
      <Box sx={{ width: 14, height: 14, mt: 0.25, flexShrink: 0, borderRadius: 0.75, background: swatch, border: `1px solid ${md3.outlineVariant}` }} />
      <Stack sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 13, fontWeight: 800 }}>{title}</Typography>
        <Typography sx={{ fontSize: 11.5, color: md3.onSurfaceVariant }}>{sub}</Typography>
      </Stack>
    </Stack>
  );
}
