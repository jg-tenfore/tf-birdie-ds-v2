import { Box, Typography } from '@mui/material';
import { grid, md3, radius } from '../../../theme/tokens';
import { Stack } from '../../../pos/components/Stack';

/**
 * Review visual (Reviews › Dec 15, from the Dec 11 weekly catchup): how much tee sheet is left beside the order.
 *
 * Jarrette's worry is horizontal room: three nines, a smaller screen, names cut off. Weston's is losing
 * sight of the groups if the order covers them. This works the numbers for each device and course count,
 * with the app's own widths (`grid` tokens: 56px nav strip, 60px time gutter, 320px rail, 380 on the
 * large display), four slots per course:
 *
 * - **No order**: the sheet alone.
 * - **Order pushes**: the rail takes its width from the sheet (today).
 * - **Times on each course**: a 54px time column per course, which Jarrette asked for on multi-course.
 *
 * A slot under about **96px** cuts a name like "Harrison, T." (13px bold, with padding) — the working
 * line used here, not a measured rule. Where pushing would cross it, the proposal is to **overlay**
 * instead, so the sheet keeps its width and the order sits on top until it is paid.
 */

const NAV = 56;
const MIN_SLOT = 96;
const DEVICES = [
  { name: 'Clover Mini', width: 1280, rail: grid.leftPanelW },
  { name: 'iPad, landscape', width: 1180, rail: grid.leftPanelW },
  { name: 'Large display', width: 1920, rail: 380 },
];

export interface Budget {
  slot: number;
  fits: boolean;
}

/** The width of one slot. */
export function slotWidth(width: number, courses: number, rail: number, timesEach: boolean): number {
  const gutters = timesEach ? grid.timeGutterWIndependent * courses : grid.timeGutterW;
  return Math.floor((width - NAV - rail - gutters) / (courses * 4));
}

export function SpaceBudget() {
  return (
    <Box data-space-budget sx={{ width: 1100, p: 3, bgcolor: '#fff', fontFamily: 'inherit' }}>
      <Typography sx={{ fontSize: 20, fontWeight: 800 }}>How much tee sheet is left beside the order</Typography>
      <Typography sx={{ fontSize: 13, color: md3.onSurfaceVariant, mt: 0.5, mb: 2 }}>
        One slot's width, four slots a course. Red is under about {MIN_SLOT}px, where names start to cut off. The last column is what the proposal does.
      </Typography>
      <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, '& td, & th': { borderBottom: `1px solid ${md3.outlineVariant}`, p: '10px 8px', textAlign: 'left', verticalAlign: 'middle' }, '& th': { fontSize: 11.5, color: md3.onSurfaceVariant, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em' } }}>
        <thead>
          <tr>
            <th>Device</th>
            <th>Courses</th>
            <th>No order</th>
            <th>Order pushes (today)</th>
            <th>Pushes, times on each course</th>
            <th>Proposal</th>
          </tr>
        </thead>
        <tbody>
          {DEVICES.flatMap((d) =>
            [1, 2, 3].map((c) => {
              const none = slotWidth(d.width, c, 0, false);
              const push = slotWidth(d.width, c, d.rail, false);
              const pushTimes = slotWidth(d.width, c, d.rail, c > 1);
              const overlay = (c > 1 ? pushTimes : push) < MIN_SLOT;
              return (
                <tr key={`${d.name}-${c}`} data-budget-row={`${d.width}-${c}`} data-proposal={overlay ? 'overlay' : 'push'}>
                  <td>{c === 1 && <b>{d.name}</b>}{c === 1 && <Box sx={{ fontSize: 11.5, color: md3.onSurfaceVariant }}>{d.width}px wide</Box>}</td>
                  <td>{c === 1 ? '18 holes' : c === 2 ? 'Two courses' : 'Three nines'}</td>
                  <td><Slot w={none} /></td>
                  <td><Slot w={push} /></td>
                  <td>{c > 1 ? <Slot w={pushTimes} /> : <span style={{ color: md3.outline }}>—</span>}</td>
                  <td>
                    <Box component="span" sx={{ px: 1, py: 0.25, borderRadius: 99, fontWeight: 700, fontSize: 12, bgcolor: overlay ? '#fef3c7' : md3.primaryContainer, color: overlay ? '#92400e' : md3.onPrimaryContainer }}>
                      {overlay ? 'Overlay the sheet' : 'Push, as today'}
                    </Box>
                  </td>
                </tr>
              );
            }),
          )}
        </tbody>
      </Box>
    </Box>
  );
}

function Slot({ w }: { w: number }) {
  const ok = w >= MIN_SLOT;
  return (
    <Stack direction="row" alignItems="center" gap={1}>
      <Box sx={{ width: Math.min(w, 180) * 0.6, height: 14, borderRadius: `${radius.sm}px`, bgcolor: ok ? md3.primary : md3.error, opacity: 0.85 }} />
      <Typography component="span" sx={{ fontSize: 13, fontWeight: 700, color: ok ? md3.onSurface : md3.error }}>
        {w}px
      </Typography>
    </Stack>
  );
}
