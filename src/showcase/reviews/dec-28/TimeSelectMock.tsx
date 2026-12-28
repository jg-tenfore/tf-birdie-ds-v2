import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { elevation, fontFamily, md3, radius } from '../../../theme/tokens';
import { Icon } from '../../../pos/components/primitives';
import { Stack } from '../../../pos/components/Stack';

/**
 * Three ways to pick several tee times on a touchscreen, on the same slice of the sheet.
 *
 * - `hold`: press and hold a row to start, then tap the others. Right-click does the same.
 * - `button`: a **Select times** button turns every row into a checkbox.
 * - `drag`: press a row and drag down the sheet.
 *
 * All three end in the same bar, and its buttons change the rows, so the only thing being compared
 * is how you get there.
 */
export type TimeSelectMode = 'hold' | 'button' | 'drag';

const HOLD_MS = 450;
/** Further than this while holding is a scroll, not a hold. */
const SLOP_PX = 8;

const ROWS: { time: string; front?: string; back?: string }[] = [
  { time: '2:48 PM', front: 'HOLT, H. · 2P', back: 'CRUZ, P. · 4P' },
  { time: '2:56 PM' },
  { time: '3:04 PM' },
  { time: '3:12 PM' },
  { time: '3:20 PM' },
  { time: '3:28 PM', back: 'KIM, Q. · 2P' },
  { time: '3:36 PM' },
  { time: '3:44 PM' },
];

const HOW: Record<TimeSelectMode, { first: string; then: string }> = {
  hold: { first: 'Press and hold any row, or right-click it.', then: 'Now tap the other rows, then pick Block, Add note or Override price.' },
  button: { first: 'Press Select times.', then: 'Now tap each row, then pick Block, Add note or Override price.' },
  drag: { first: 'Press a row and drag down. On a touchscreen, start on the time.', then: 'Tap a row to add or remove it, then pick Block, Add note or Override price.' },
};

type Mark = 'block' | 'note' | 'price';

const ACTIONS: { mark: Mark; icon: string; label: string; one: string; done: string }[] = [
  { mark: 'block', icon: 'block', label: 'Block', one: 'Block this time', done: 'Blocked' },
  { mark: 'note', icon: 'sticky_note_2', label: 'Add note', one: 'Add note', done: 'Note added to' },
  { mark: 'price', icon: 'sell', label: 'Override price', one: 'Override price', done: 'Price set to $30 at' },
];

const barButton = {
  height: 44,
  px: 1.5,
  gap: 0.75,
  borderRadius: 22,
  bgcolor: '#fff',
  border: `1px solid ${md3.outlineVariant}`,
  fontFamily,
  fontSize: 13.5,
  fontWeight: 700,
  whiteSpace: 'nowrap',
  '&:hover': { bgcolor: md3.surfaceContainer },
  '&.Mui-disabled': { opacity: 0.5 },
} as const;

export function TimeSelectMock({ mode }: { mode: TimeSelectMode }) {
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [menu, setMenu] = useState<number | null>(null);
  const [marks, setMarks] = useState<Record<number, Mark[]>>({});
  const [said, setSaid] = useState('');
  const press = useRef<{ row: number; x: number; y: number; timer?: number } | null>(null);
  /** The press already did something (a hold or a drag), so the click that follows must not. */
  const handled = useRef(false);

  const start = (rows: number[]) => {
    setMenu(null);
    setSaid('');
    setSelecting(true);
    setPicked(rows);
  };
  const stop = () => {
    setSelecting(false);
    setPicked([]);
  };
  const toggle = (i: number) => setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  const names = (rows: number[]) => [...rows].sort((a, b) => a - b).map((i) => ROWS[i].time).join(', ');
  const apply = (rows: number[], a: (typeof ACTIONS)[number]) => {
    setMarks((m) => ({ ...m, ...Object.fromEntries(rows.map((i) => [i, [...new Set([...(m[i] ?? []), a.mark])]])) }));
    setSaid(`${a.done} ${names(rows)}`);
    setMenu(null);
    stop();
  };

  const release = () => {
    window.clearTimeout(press.current?.timer);
    press.current = null;
  };
  const onDown = (i: number) => (e: ReactPointerEvent) => {
    release();
    handled.current = false;
    if (e.button !== 0) return;
    if (mode === 'hold' && !selecting) {
      const timer = window.setTimeout(() => {
        press.current = null;
        handled.current = true;
        start([i]);
      }, HOLD_MS);
      press.current = { row: i, x: e.clientX, y: e.clientY, timer };
    }
    // A finger drags from the time only, so the rest of the row still scrolls the page.
    if (mode === 'drag' && (e.pointerType !== 'touch' || (e.target as Element).closest('[data-time]')))
      press.current = { row: i, x: e.clientX, y: e.clientY };
  };
  const onMove = (e: ReactPointerEvent) => {
    const from = press.current;
    if (!from) return;
    if (mode === 'hold') {
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > SLOP_PX) release();
      return;
    }
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-row]')?.dataset.row;
    if (over === undefined || (Number(over) === from.row && !handled.current)) return;
    handled.current = true;
    const [a, b] = [from.row, Number(over)].sort((x, y) => x - y);
    start(Array.from({ length: b - a + 1 }, (_, k) => a + k));
  };
  const onClick = (i: number) => () => {
    if (handled.current) {
      handled.current = false;
      return;
    }
    if (selecting) toggle(i);
    else {
      setSaid('');
      setMenu(menu === i ? null : i);
    }
  };

  const marked = Object.keys(marks).length > 0;

  return (
    <Box sx={{ width: 860, maxWidth: '100%', fontFamily, color: md3.onSurface }}>
      <Typography sx={{ mb: 1.5, fontSize: 15, fontWeight: 600 }}>{selecting ? HOW[mode].then : HOW[mode].first}</Typography>
      <Box
        onPointerMove={onMove}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        sx={{ position: 'relative', border: `1px solid ${md3.outlineVariant}`, borderRadius: `${radius.lg}px`, bgcolor: '#fff', userSelect: 'none', WebkitUserSelect: 'none' }}
      >
        <Stack
          direction="row"
          alignItems="center"
          gap={1}
          sx={{
            height: 60,
            px: 2,
            borderRadius: `${radius.lg}px ${radius.lg}px 0 0`,
            bgcolor: selecting ? md3.primaryContainer : '#fff',
            borderBottom: `1px solid ${md3.outlineVariant}`,
          }}
        >
          {selecting ? (
            <>
              <Typography data-time-count sx={{ flex: 1, fontSize: 15, fontWeight: 800 }}>
                {picked.length === 1 ? '1 time' : `${picked.length} times`}
              </Typography>
              {ACTIONS.map((a) => (
                <ButtonBase key={a.mark} disabled={!picked.length} onClick={() => apply(picked, a)} sx={barButton}>
                  <Icon name={a.icon} size={17} />
                  {a.label}
                </ButtonBase>
              ))}
              <ButtonBase onClick={stop} sx={{ ...barButton, bgcolor: 'transparent', borderColor: 'transparent' }}>
                Cancel
              </ButtonBase>
            </>
          ) : (
            <>
              <Typography sx={{ flex: 1, fontSize: 15, fontWeight: 800 }}>Thu, May 21</Typography>
              {marked && (
                <ButtonBase
                  onClick={() => {
                    setMarks({});
                    setMenu(null);
                    setSaid('');
                  }}
                  sx={{ ...barButton, borderColor: 'transparent' }}
                >
                  Start over
                </ButtonBase>
              )}
              {mode === 'button' && (
                <ButtonBase onClick={() => start([])} sx={{ ...barButton, px: 2, borderColor: md3.outline }}>
                  Select times
                </ButtonBase>
              )}
            </>
          )}
        </Stack>

        {ROWS.map((r, i) => {
          const on = picked.includes(i);
          const has = marks[i] ?? [];
          return (
            <Stack
              key={r.time}
              direction="row"
              data-row={i}
              onPointerDown={onDown(i)}
              onClick={onClick(i)}
              onContextMenu={(e) => {
                e.preventDefault();
                release();
                if (mode === 'hold' && !selecting) start([i]);
              }}
              sx={{
                height: 50,
                cursor: 'pointer',
                borderBottom: i < ROWS.length - 1 ? `1px solid ${md3.outlineVariant}` : 'none',
                bgcolor: on ? md3.primaryContainer : 'transparent',
                '&:hover': { bgcolor: on ? md3.primaryContainer : md3.surfaceContainer },
                WebkitTouchCallout: 'none',
              }}
            >
              <ButtonBase
                data-time
                aria-label={r.time}
                aria-pressed={selecting ? on : undefined}
                sx={{
                  width: 128,
                  gap: 1,
                  flexShrink: 0,
                  borderRight: `1px solid ${md3.outlineVariant}`,
                  fontFamily,
                  fontSize: 13,
                  fontWeight: 700,
                  // A drag has to win over scrolling here, which is the cost of that option.
                  touchAction: mode === 'drag' ? 'none' : 'manipulation',
                }}
              >
                {selecting && <Icon name={on ? 'check_box' : 'check_box_outline_blank'} size={20} color={on ? md3.primary : md3.outline} />}
                {r.time}
                {!selecting && has.includes('price') && (
                  <Box component="span" sx={{ px: 0.75, borderRadius: '4px', bgcolor: md3.primaryContainer, color: md3.primary, fontSize: 12, fontWeight: 800 }}>$30</Box>
                )}
                {!selecting && has.includes('note') && <Icon name="sticky_note_2" size={16} color="#b45309" />}
              </ButtonBase>
              {[r.front, r.back].map((who, c) => (
                <Box key={c} sx={{ flex: 1, minWidth: 0, p: '5px', borderRight: c === 0 ? `1px solid ${md3.outlineVariant}` : 'none' }}>
                  {who ? (
                    <Box sx={{ height: '100%', px: 1.25, display: 'flex', alignItems: 'center', borderRadius: `${radius.sm}px`, border: `1.5px solid ${md3.primary}`, bgcolor: '#fff', fontSize: 12, fontWeight: 700 }}>
                      {who}
                    </Box>
                  ) : (
                    has.includes('block') && (
                      <Box sx={{ height: '100%', px: 1.25, display: 'flex', alignItems: 'center', gap: 0.75, borderRadius: `${radius.sm}px`, bgcolor: '#334155', color: '#fff', fontSize: 12, fontWeight: 700 }}>
                        <Icon name="block" size={14} />
                        Blocked
                      </Box>
                    )
                  )}
                </Box>
              ))}
            </Stack>
          );
        })}

        {menu !== null && (
          <Box role="menu" sx={{ position: 'absolute', left: 136, top: Math.min(60 + menu * 50, 230), zIndex: 2, width: 236, bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}`, borderRadius: `${radius.lg}px`, boxShadow: elevation.e3, overflow: 'hidden' }}>
            <Typography sx={{ px: 1.75, py: 1, fontSize: 13, fontWeight: 800, bgcolor: md3.surfaceContainer }}>{ROWS[menu].time}</Typography>
            {[
              ...ACTIONS.map((a) => ({ label: a.one, run: () => apply([menu], a) })),
              ...(mode === 'hold' ? [{ label: 'Select several times', run: () => start([menu]) }] : []),
            ].map(({ label, run }) => (
              <ButtonBase key={label} role="menuitem" onClick={run} sx={{ width: '100%', height: 44, px: 1.75, justifyContent: 'flex-start', fontFamily, fontSize: 13.5, fontWeight: 600, '&:hover': { bgcolor: md3.surfaceContainer } }}>
                {label}
              </ButtonBase>
            ))}
          </Box>
        )}
      </Box>
      <Typography role="status" sx={{ mt: 1.5, minHeight: 22, fontSize: 14, fontWeight: 600 }}>
        {said}
      </Typography>
    </Box>
  );
}
