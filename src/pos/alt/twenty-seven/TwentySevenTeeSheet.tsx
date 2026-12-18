import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, IconButton, Popover, Typography } from '@mui/material';
import { md3, radius } from '../../../theme/tokens';
import { Icon } from '../../components/primitives';
import { Stack } from '../../components/Stack';
import { usePos } from '../../state/PosProvider';
import { DAY_END, DEFAULT_SETUP, NINE_IDS, NOW, TODAY_SEED, WEEK, buildDay27, dayStart, hasSetupParams, parseSetup, rowAt27, setupParams, type NineId, type TeeSetup } from './day27';
import { GUTTER, Grid27, TIME_W } from './Grid27';
import { HeatMapRail27, type Rail27Api } from './HeatMapRail27';
import { PPM } from './look';
import { useTwentySevenOptions } from './options';
import { CourseHead27, RotationStrip } from './Rotation27';
import { TeeTimeDetail } from './TeeTimeDetail';
import { TeeTimesSettings } from './TeeTimesSettings';

/**
 * **Alt › 27-hole tee sheet** (Dec 17, 2026), from Weston's feedback on the Dec 15 review
 * "Tee sheet at a glance". Shown in place of the standard tee sheet when the edition is Alt and the
 * club is the three nines (`PosApp`); everything else in the app is unchanged.
 *
 * - All three nines side by side, each on **its own tee times**, drawn to one clock (`Grid27`).
 * - **The rotation is spelled out**: the day's sequence in a strip under the toolbar, and in each
 *   nine's header the rotation in force at the top of the view plus what comes next (`Rotation27`).
 * - **Tee times** (toolbar) sets each nine's interval and first tee time; in the prototype the setup
 *   rides in the link: `?intervals=8,10,8&starts=6:00,6:00,6:30`.
 * - **At a glance** (toolbar) opens the heat-map rail, option A from Dec 15 (`HeatMapRail27`).
 * - Tap a tee time for a read-only summary of who is on it and the rotation it belongs to.
 *
 * Sized from its container, not a constant: it fills whatever the device frame leaves beside the
 * nav strip, so it fits the Clover Mini and uses the room on the large display.
 */
export function TwentySevenTeeSheet({ syncUrl }: { syncUrl?: boolean }) {
  const opts = useTwentySevenOptions();
  const pos = usePos();
  const [setup, setSetupState] = useState<TeeSetup>(() =>
    syncUrl && typeof window !== 'undefined' && hasSetupParams(window.location.search) ? parseSetup(window.location.search) : (opts.setup ?? DEFAULT_SETUP),
  );
  const [seed, setSeed] = useState(TODAY_SEED);
  const [railOpen, setRailOpen] = useState(opts.railOpen ?? true);
  const [focus, setFocus] = useState<{ nine: NineId; time: number } | null>(null);
  const [detail, setDetail] = useState<{ nine: NineId; time: number; el: HTMLElement } | null>(null);
  const [settingsEl, setSettingsEl] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 1224, height: 800 });
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const flashTimer = useRef<number | undefined>(undefined);
  const startAt = opts.startAt ?? NOW - 40;

  const day = useMemo(() => buildDay27(setup, seed), [setup, seed]);
  const start = dayStart(setup);
  const [win, setWin] = useState({ from: startAt, to: startAt + 90 });

  // The real room: the device frame minus the nav strip, whatever the device.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const read = () => setSize((s) => (s.width === el.clientWidth && s.height === el.clientHeight ? s : { width: el.clientWidth, height: el.clientHeight }));
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const setSetup = useCallback(
    (s: TeeSetup) => {
      setSetupState(s);
      if (!syncUrl) return;
      // Written by hand so the link stays readable (`8,10,8`, not `8%2C10%2C8`).
      const q = new URLSearchParams(window.location.search);
      q.delete('intervals');
      q.delete('starts');
      const p = setupParams(s);
      const rest = q.toString();
      const search = `?${rest ? `${rest}&` : ''}intervals=${p.intervals}&starts=${p.starts}`;
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${search}${window.location.hash}`);
    },
    [syncUrl],
  );

  const measure = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const from = Math.round(start + el.scrollTop / PPM);
    const to = Math.round(start + (el.scrollTop + el.clientHeight) / PPM);
    setWin((w) => (w.from === from && w.to === to ? w : { from, to }));
  }, [start]);

  const scrollToTime = useCallback(
    (time: number, smooth: boolean, leadMin = 0) => {
      const el = scrollRef.current;
      if (!el) return;
      const top = Math.max(0, (time - leadMin - start) * PPM);
      if (smooth && typeof el.scrollTo === 'function') el.scrollTo({ top, behavior: 'smooth' });
      else el.scrollTop = top;
      measure();
    },
    [start, measure],
  );

  // Open on the requested time.
  const opened = useRef(false);
  useLayoutEffect(() => {
    if (opened.current || !scrollRef.current) return;
    opened.current = true;
    scrollToTime(startAt, false);
  }, [scrollToTime, startAt]);
  // Keep the window right when the room or the setup changes.
  useLayoutEffect(measure, [measure, size.height, railOpen]);

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  const jump = useCallback(
    (nine: NineId, time: number) => {
      const row = rowAt27(day, nine, time);
      setFocus({ nine, time: row.time });
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFocus(null), 2600);
      scrollToTime(row.time, true, 16);
    },
    [day, scrollToTime],
  );

  const api: Rail27Api = {
    day,
    start,
    window: win,
    focus,
    jump,
    scrubTo: (t) => scrollToTime(Math.max(start, Math.min(DAY_END, t)), false),
    scrollBy: (m) => {
      const el = scrollRef.current;
      if (!el) return;
      el.scrollTop += m * PPM;
      measure();
    },
  };

  const wide = size.width >= 1500;
  const railW = railOpen ? (wide ? 290 : 262) : 0;
  const mainW = size.width - railW;
  const colW = Math.floor((mainW - GUTTER - 10) / 3);
  const slotW = Math.floor((colW - TIME_W - 4) / 4);
  const layout = useMemo(() => ({ start, colW, slotW }), [start, colW, slotW]);
  const golfers = day.bookings.filter((b) => b.state !== 'noshow').reduce((n, b) => n + b.players, 0);
  const weekday = WEEK.find((w) => w.seed === seed)!;
  const onRow = useCallback((nine: NineId, time: number, el: HTMLElement) => setDetail({ nine, time, el }), []);
  const link = syncUrl && typeof window !== 'undefined' ? window.location.href : undefined;

  return (
    <Box
      ref={rootRef}
      data-twenty-seven
      data-rail-open={railOpen ? 'true' : 'false'}
      data-setup={`${setupParams(setup).intervals}|${setupParams(setup).starts}`}
      data-window={`${win.from}-${win.to}`}
      data-focus={focus ? `${focus.nine}-${focus.time}` : ''}
      sx={{ flex: 1, minWidth: 0, height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#fff', position: 'relative' }}
    >
      {/* Toolbar */}
      <Stack direction="row" alignItems="center" gap={1} sx={{ height: 56, px: 1.5, borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0, minWidth: 0 }}>
        <IconButton aria-label="Previous day" onClick={() => setSeed((s) => Math.max(WEEK[0].seed, s - 1))} sx={{ width: 34, height: 34, border: `1px solid ${md3.outlineVariant}` }}>
          <Icon name="chevron_left" size={18} />
        </IconButton>
        <Typography noWrap sx={{ fontSize: 17, fontWeight: 800 }}>
          {weekday.label}, {weekday.date}, 2026
        </Typography>
        <IconButton aria-label="Next day" onClick={() => setSeed((s) => Math.min(WEEK[6].seed, s + 1))} sx={{ width: 34, height: 34, border: `1px solid ${md3.outlineVariant}` }}>
          <Icon name="chevron_right" size={18} />
        </IconButton>
        <Box sx={{ ml: 0.5, px: 1.25, height: 30, display: 'flex', alignItems: 'center', borderRadius: 99, bgcolor: md3.surfaceContainer, fontSize: 12.5, fontWeight: 800, whiteSpace: 'nowrap' }}>27 holes · 3 nines</Box>
        <Box sx={{ flex: 1 }} />
        <Typography noWrap sx={{ fontSize: 13, fontWeight: 700, color: md3.onSurfaceVariant, px: 0.5, display: mainW < 820 ? 'none' : undefined }}>
          {golfers} golfers
        </Typography>
        <Pill data-tee-times-button icon="schedule" active={Boolean(settingsEl)} onClick={(e) => setSettingsEl(e.currentTarget)}>
          Tee times
        </Pill>
        <Pill data-glance-toggle icon="view_column" active={railOpen} onClick={() => setRailOpen((o) => !o)} ariaLabel={railOpen ? 'Hide At a glance' : 'Show At a glance'}>
          At a glance
        </Pill>
        <ButtonBase onClick={() => pos.dispatch({ type: 'setView', view: 'pos' })} sx={{ height: 38, px: 1.75, gap: 0.75, borderRadius: 99, bgcolor: md3.scrim, color: '#fff', fontSize: 13, fontWeight: 700 }}>
          <Icon name="point_of_sale" size={17} color="#fff" /> Register
        </ButtonBase>
      </Stack>

      <RotationStrip day={day} at={win.from} onJump={jump} legend={mainW >= 1000 || !railOpen} />

      <Box sx={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <Stack sx={{ width: mainW, minWidth: 0 }}>
          <Stack direction="row" sx={{ borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
            <Stack justifyContent="flex-end" sx={{ width: GUTTER, flexShrink: 0, borderRight: `1px solid ${md3.outlineVariant}`, pb: 0.5, px: 0.75 }}>
              <Typography sx={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '.06em', color: md3.onSurfaceVariant, lineHeight: 1.2 }}>CLOCK</Typography>
            </Stack>
            {NINE_IDS.map((n) => (
              <CourseHead27 key={n} day={day} nine={n} at={win.from} width={colW} slotW={slotW} timeW={TIME_W} />
            ))}
          </Stack>
          <Box ref={scrollRef} data-grid27-scroll onScroll={measure} sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', position: 'relative', scrollbarWidth: 'thin' }}>
            <Grid27 day={day} layout={layout} focus={focus} onRow={onRow} />
          </Box>
        </Stack>

        {railOpen && (
          <Stack data-glance-rail sx={{ width: railW, flexShrink: 0, borderLeft: `1px solid ${md3.outlineVariant}`, bgcolor: md3.surface, minHeight: 0 }}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ height: 40, px: 1.5, borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
              <Icon name="view_column" size={18} color={md3.onSurfaceVariant} />
              <Typography sx={{ fontSize: 14, fontWeight: 800, flex: 1 }}>At a glance</Typography>
              <IconButton data-glance-close aria-label="Close At a glance" size="small" onClick={() => setRailOpen(false)}>
                <Icon name="close" size={18} />
              </IconButton>
            </Stack>
            <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
              <HeatMapRail27 api={api} mapHeight={size.height - 56 - 60 - 40 - 280} />
            </Box>
          </Stack>
        )}
      </Box>

      <Popover
        open={Boolean(detail)}
        anchorEl={detail?.el}
        onClose={() => setDetail(null)}
        anchorOrigin={{ vertical: 'center', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { borderRadius: `${radius.md}px` } } }}
      >
        {detail && <TeeTimeDetail day={day} nine={detail.nine} time={detail.time} onClose={() => setDetail(null)} />}
      </Popover>
      <Popover
        open={Boolean(settingsEl)}
        anchorEl={settingsEl}
        onClose={() => setSettingsEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { borderRadius: `${radius.md}px`, mt: 0.5 } } }}
      >
        <TeeTimesSettings setup={setup} onChange={setSetup} onClose={() => setSettingsEl(null)} link={link} />
      </Popover>
    </Box>
  );
}

function Pill({
  children,
  icon,
  active,
  onClick,
  ariaLabel,
  ...data
}: {
  children: React.ReactNode;
  icon: string;
  active: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  ariaLabel?: string;
  [k: `data-${string}`]: unknown;
}) {
  return (
    <ButtonBase
      {...data}
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={onClick}
      sx={{ height: 38, px: 1.5, gap: 0.75, borderRadius: 99, fontSize: 13, fontWeight: 800, whiteSpace: 'nowrap', border: `1.5px solid ${active ? md3.primary : md3.outlineVariant}`, bgcolor: active ? md3.primaryContainer : '#fff', color: md3.onSurface }}
    >
      <Icon name={icon} size={18} color={active ? md3.primary : md3.onSurfaceVariant} />
      {children}
    </ButtonBase>
  );
}
