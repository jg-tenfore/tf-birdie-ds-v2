import { Box, Typography } from '@mui/material';
import { md3, radius } from '../../../theme/tokens';
import { Icon } from '../../../pos/components/primitives';
import { Stack } from '../../../pos/components/Stack';

/**
 * Review mockup (Reviews › Dec 15, from the Dec 11 weekly catchup): a slice of the tee sheet, drawn to
 * compare palettes and layouts. Not the app — the real sheet is in Prototypes › Tablet › Tee Sheet —
 * but the same sizes: Clover Mini width, 56px nav strip, 46px rows, four slots a course.
 *
 * - `palette`: `today` is what the sheet draws now — solid dark-green paid chips, navy striped blocks,
 *   black buttons. `calm` is Jarrette's ask: one strong color for the one primary action; paid chips
 *   tonal with a green edge, blocks light gray, secondary buttons outlined.
 * - `timesEach`: the time repeated beside each course (Jarrette's "times on each column").
 * - `order`: the order rail, `push` (the sheet narrows) or `overlay` (it sits on top).
 */

export interface TeeSheetMockProps {
  palette?: 'today' | 'calm';
  courses?: string[];
  timesEach?: boolean;
  order?: 'none' | 'push' | 'overlay';
  width?: number;
}

const TIMES = ['6:00 AM', '6:08 AM', '6:16 AM', '6:24 AM', '6:32 AM', '6:40 AM', '6:48 AM', '6:56 AM', '7:04 AM', '7:12 AM'];

/** Invented bookings: [row, slot, span, name, paid]. Row 4 is blocked. */
const BOOKINGS: [number, number, number, string, boolean][] = [
  [0, 0, 4, 'Harrison, T.', true],
  [1, 0, 2, 'Reed, M.', true],
  [1, 2, 2, 'Foster, A.', false],
  [2, 0, 3, 'Farnsworth, W.', true],
  [3, 0, 2, 'Garcia, L.', false],
  [3, 2, 1, 'Brooks, K.', true],
  [5, 0, 4, 'Mitchell, R.', true],
  [6, 1, 2, 'Diaz, M.', false],
  [7, 0, 4, 'Lewis, K.', true],
  [8, 0, 1, 'King, D.', true],
  [8, 1, 3, 'Simmons, A.', false],
  [9, 0, 2, 'Phillips, O.', true],
];
const BLOCKED_ROW = 4;
const NAV = 56;
const RAIL = 320;

export function TeeSheetMock({ palette = 'today', courses = ['Championship · Front 9'], timesEach = false, order = 'none', width = 1280 }: TeeSheetMockProps) {
  const calm = palette === 'calm';
  const gutter = timesEach ? 54 : 60;
  const sheetW = width - NAV - (order === 'push' ? RAIL : 0);
  const slotW = Math.floor((sheetW - (timesEach ? gutter * courses.length : gutter)) / (courses.length * 4));
  return (
    <Box data-tee-sheet-mock={`${palette}-${courses.length}-${timesEach ? 'times' : 'one'}-${order}`} sx={{ width, height: 600, display: 'flex', position: 'relative', overflow: 'hidden', bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}` }}>
      <Stack alignItems="center" sx={{ width: NAV, py: 2, borderRight: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
        <Icon name="menu" size={22} color={md3.onSurfaceVariant} />
      </Stack>
      {order === 'push' && <OrderRail />}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {/* Toolbar: today's black Register button against the calm outlined one. */}
        <Stack direction="row" alignItems="center" gap={1} sx={{ height: 56, px: 2, borderBottom: `1px solid ${md3.outlineVariant}` }}>
          <Typography sx={{ fontSize: 19, fontWeight: 800, flex: 1 }}>Thu, May 21, 2026</Typography>
          <Box sx={{ height: 36, px: 1.5, display: 'flex', alignItems: 'center', gap: 0.5, borderRadius: 99, bgcolor: calm ? md3.surfaceContainer : md3.primaryContainer, fontSize: 13, fontWeight: 700 }}>244 golfers</Box>
          <Box
            sx={{
              height: 36,
              px: 1.75,
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              borderRadius: 99,
              fontSize: 13,
              fontWeight: 700,
              ...(calm ? { border: `1.5px solid ${md3.outlineVariant}`, color: md3.onSurface } : { bgcolor: md3.onSurface, color: '#fff' }),
            }}
          >
            <Icon name="point_of_sale" size={17} color={calm ? md3.onSurface : '#fff'} /> Register
          </Box>
        </Stack>
        <Box sx={{ display: 'flex' }}>
          {!timesEach && <TimeColumn width={gutter} calm={calm} />}
          {courses.map((c) => (
            <Box key={c} sx={{ display: 'flex', borderLeft: `1px solid ${md3.outlineVariant}` }}>
              {timesEach && <TimeColumn width={gutter} calm={calm} />}
              <Box sx={{ width: slotW * 4 }}>
                <Box sx={{ height: 44, px: 1.25, pt: 0.75, borderBottom: `1px solid ${md3.outlineVariant}` }}>
                  <Typography noWrap sx={{ fontSize: 13, fontWeight: 800 }}>{c}</Typography>
                  <Typography sx={{ fontSize: 10.5, color: md3.onSurfaceVariant, letterSpacing: '.06em' }}>4 SLOTS</Typography>
                </Box>
                {TIMES.map((_, r) => (
                  <Box key={r} sx={{ height: 46, position: 'relative', borderBottom: `1px solid ${calm ? md3.surfaceContainer : md3.outlineVariant}`, bgcolor: calm ? '#fff' : md3.surfaceContainer }}>
                    {r === BLOCKED_ROW ? (
                      <Box
                        sx={{
                          position: 'absolute',
                          inset: '4px 3px',
                          borderRadius: `${radius.sm}px`,
                          display: 'flex',
                          alignItems: 'center',
                          px: 1,
                          gap: 0.5,
                          fontSize: 10.5,
                          fontWeight: 800,
                          letterSpacing: '.04em',
                          ...(calm
                            ? { color: md3.onSurfaceVariant, border: `1px dashed ${md3.outlineVariant}`, background: `repeating-linear-gradient(135deg, ${md3.surfaceContainer} 0 6px, #fff 6px 12px)` }
                            : { color: '#fff', background: 'repeating-linear-gradient(135deg, #2f3a4c 0 8px, #3c4859 8px 16px)' }),
                        }}
                      >
                        <Icon name="block" size={13} color={calm ? md3.onSurfaceVariant : '#fff'} /> SHIFT CHANGE · BLOCKED
                      </Box>
                    ) : (
                      BOOKINGS.filter((b) => b[0] === r).map(([, slot, span, name, paid]) => (
                        <Box
                          key={name}
                          sx={{
                            position: 'absolute',
                            top: 4,
                            bottom: 4,
                            left: slot * slotW + 3,
                            width: span * slotW - 6,
                            borderRadius: `${radius.sm}px`,
                            px: 1,
                            display: 'flex',
                            alignItems: 'center',
                            overflow: 'hidden',
                            fontSize: 11.5,
                            fontWeight: 800,
                            whiteSpace: 'nowrap',
                            textOverflow: 'ellipsis',
                            ...(paid
                              ? calm
                                ? { bgcolor: '#e7f6ec', color: '#14532d', borderLeft: '4px solid #16a34a' }
                                : { bgcolor: '#0f5d2c', color: '#fff' }
                              : calm
                                ? { bgcolor: '#fff', color: md3.onSurface, border: `1px solid ${md3.outlineVariant}` }
                                : { bgcolor: '#fff', color: md3.onSurface, border: '1.5px solid #16a34a' }),
                          }}
                        >
                          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {name.toUpperCase()}
                          </Box>
                        </Box>
                      ))
                    )}
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
      {order === 'overlay' && (
        <Box sx={{ position: 'absolute', left: NAV, top: 0, bottom: 0, boxShadow: '8px 0 24px rgba(0,0,0,.18)', display: 'flex' }}>
          <OrderRail />
        </Box>
      )}
      <Typography data-slot-width={slotW} sx={{ position: 'absolute', right: 10, bottom: 8, fontSize: 11, fontWeight: 700, color: slotW < 96 ? md3.error : md3.onSurfaceVariant, bgcolor: '#fff', px: 0.75, borderRadius: 99, border: `1px solid ${md3.outlineVariant}` }}>
        {slotW}px a slot
      </Typography>
    </Box>
  );
}

function TimeColumn({ width, calm }: { width: number; calm: boolean }) {
  return (
    <Box sx={{ width, flexShrink: 0, borderRight: `1px solid ${md3.outlineVariant}` }}>
      <Box sx={{ height: 44, borderBottom: `1px solid ${md3.outlineVariant}` }} />
      {TIMES.map((t) => (
        <Stack key={t} justifyContent="center" alignItems="center" sx={{ height: 46, fontSize: 10.5, fontWeight: 700, color: calm ? md3.onSurfaceVariant : md3.onSurface, borderBottom: `1px solid ${md3.surfaceContainer}` }}>
          {t}
        </Stack>
      ))}
    </Box>
  );
}

function OrderRail() {
  return (
    <Stack sx={{ width: RAIL, flexShrink: 0, bgcolor: '#fff', borderRight: `1px solid ${md3.outlineVariant}`, p: 1.5, gap: 1 }}>
      <Typography sx={{ fontSize: 14, fontWeight: 800 }}>Order · Foster, A.</Typography>
      {[
        ['Foster, A.', '$54.00'],
        ['Guest 2', '$80.82'],
        ['Lann, O.', '$80.82'],
      ].map(([n, p]) => (
        <Stack key={n} direction="row" justifyContent="space-between" sx={{ p: 1, borderRadius: `${radius.sm}px`, bgcolor: md3.surfaceContainer, fontSize: 13, fontWeight: 600 }}>
          <span>{n}</span>
          <span>{p}</span>
        </Stack>
      ))}
      <Box sx={{ flex: 1 }} />
      <Box sx={{ height: 48, borderRadius: 99, bgcolor: md3.onSurface, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800 }}>Pay $232.89</Box>
    </Stack>
  );
}
