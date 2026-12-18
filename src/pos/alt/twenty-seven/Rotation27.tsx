import { Box, ButtonBase, Typography } from '@mui/material';
import { md3 } from '../../../theme/tokens';
import { Icon } from '../../components/primitives';
import { Stack } from '../../components/Stack';
import { NINE_NAME, fmt, fmtRange, nextLabel, phaseAt, phaseLabel, type Day27, type NineId, type Phase, type RotationWindow } from './day27';
import { accent, holdFill, stripes } from './look';

/**
 * How the 27-hole sheet says what the rotation is, in two places.
 *
 * - **The day's sequence**, a strip under the toolbar: one card per rotation ("Ponds → Valley,
 *   6:00–9:52 AM · crossovers on Valley 8:10 AM–12:00 PM") and one for 9 holes only. The card in
 *   force at the top of the sheet is outlined and marked NOW SHOWING; earlier ones fade. Tap a card
 *   to go to its first tee time.
 * - **Each nine's header** says what that nine is doing at the top of the part of the day on screen
 *   ("Turning to Valley · until 9:52 AM") and what comes next. Scroll to the afternoon and it reads
 *   the afternoon's rotation.
 */

export function RotationStrip({ day, at, onJump, legend = true, extra }: { day: Day27; at: number; onJump: (nine: NineId, time: number) => void; legend?: boolean; extra?: React.ReactNode }) {
  const ends = day.windows.map((w) => w.recvLast + day.setup[w.to].interval);
  const NINE_ONLY_FROM = day.layout.nineOnlyFrom;
  const one = day.layout.nines.length === 1;
  return (
    <Stack direction="row" alignItems="center" gap={1} data-rotation-strip sx={{ px: 1.5, py: 0.75, borderBottom: `1px solid ${md3.outlineVariant}`, bgcolor: md3.surface, flexShrink: 0, minWidth: 0, overflow: 'hidden' }}>
      <Stack alignItems="flex-start" sx={{ flexShrink: 0, pr: 0.5 }}>
        <Typography sx={{ fontSize: 10, fontWeight: 900, letterSpacing: '.08em', color: md3.onSurfaceVariant }}>ROTATION</Typography>
        <Typography sx={{ fontSize: 10, fontWeight: 700, color: md3.onSurfaceVariant }}>today</Typography>
      </Stack>
      {day.windows.map((w, i) => {
        const state = at >= ends[i] ? 'past' : at >= w.sendFirst ? 'now' : 'later';
        return <WindowCard key={`${w.from}-${w.to}`} w={w} state={state} squeezed={day.squeezed[`${w.from}-${w.to}`] ?? 0} onClick={() => onJump(w.from, w.sendFirst)} />;
      })}
      <ButtonBase
        data-rotation-card="nine-only"
        data-state={at >= NINE_ONLY_FROM ? 'now' : 'later'}
        onClick={() => onJump(day.layout.nines[0], NINE_ONLY_FROM)}
        sx={{ ...cardSx(at >= NINE_ONLY_FROM ? 'now' : 'later', md3.onSurfaceVariant) }}
      >
        <Typography noWrap sx={{ fontSize: 12, fontWeight: 900 }}>9 holes only</Typography>
        <Typography noWrap sx={{ fontSize: 10.5, fontWeight: 600, color: md3.onSurfaceVariant }}>
          {one ? 'From' : day.layout.nines.length === 2 ? 'Both nines from' : 'All nines from'} {fmt(NINE_ONLY_FROM)}
        </Typography>
        {at >= NINE_ONLY_FROM && <NowFlag />}
      </ButtonBase>
      <Box sx={{ flex: 1 }} />
      {extra}
      {legend && <Legend c={accent(day.windows[0]?.to ?? day.layout.nines[0])} loop={one} />}
    </Stack>
  );
}

function cardSx(state: 'past' | 'now' | 'later', c: string) {
  return {
    position: 'relative' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'flex-start',
    px: 1.25,
    py: 0.5,
    minWidth: 0,
    flexShrink: 1,
    borderRadius: 1.5,
    textAlign: 'left' as const,
    bgcolor: '#fff',
    border: state === 'now' ? `2px solid ${c}` : `1px solid ${md3.outlineVariant}`,
    boxShadow: state === 'now' ? `0 1px 4px ${c}40` : 'none',
    opacity: state === 'past' ? 0.55 : 1,
    m: state === 'now' ? 0 : '1px',
  };
}

function NowFlag() {
  return (
    <Box component="span" sx={{ position: 'absolute', top: -7, right: 8, px: 0.625, borderRadius: 99, bgcolor: md3.onSurface, color: '#fff', fontSize: 8.5, fontWeight: 900, letterSpacing: '.06em', lineHeight: '14px' }}>
      NOW SHOWING
    </Box>
  );
}

function WindowCard({ w, state, squeezed, onClick }: { w: RotationWindow; state: 'past' | 'now' | 'later'; squeezed: number; onClick: () => void }) {
  return (
    <ButtonBase
      data-rotation-card={`${w.from}-${w.to}`}
      data-state={state}
      onClick={onClick}
      title={squeezed ? `${squeezed} groups on ${NINE_NAME[w.from]} were sold 9 holes because their ${w.from === w.to ? 'second-nine' : NINE_NAME[w.to]} tee time was full at the turn.` : undefined}
      sx={cardSx(state, accent(w.to))}
    >
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: 12, fontWeight: 900, color: accent(w.from) }}>
          {NINE_NAME[w.from]}
        </Typography>
        <Typography sx={{ fontSize: 13, fontWeight: 900 }}>{w.from === w.to ? '↻' : '→'}</Typography>
        <Typography noWrap sx={{ fontSize: 12, fontWeight: 900, color: accent(w.to) }}>
          {w.from === w.to ? 'round twice' : NINE_NAME[w.to]}
        </Typography>
        <Typography noWrap sx={{ fontSize: 12, fontWeight: 700 }}>
          {fmtRange(w.sendFirst, w.sendLast)}
        </Typography>
      </Stack>
      <Typography noWrap sx={{ fontSize: 10.5, fontWeight: 600, color: md3.onSurfaceVariant, maxWidth: '100%' }}>
        {w.from === w.to ? 'Second nines' : `Crossovers on ${NINE_NAME[w.to]}`} {fmtRange(w.recvFirst, w.recvLast)}
      </Typography>
      {state === 'now' && <NowFlag />}
    </ButtonBase>
  );
}

function Legend({ c, loop }: { c: string; loop: boolean }) {
  const item = (swatch: React.ReactNode, label: string) => (
    <Stack direction="row" alignItems="center" gap={0.5} sx={{ minWidth: 0 }}>
      {swatch}
      <Typography noWrap sx={{ fontSize: 10.5, fontWeight: 700, color: md3.onSurfaceVariant }}>
        {label}
      </Typography>
    </Stack>
  );
  return (
    <Stack data-rotation-legend gap={0.25} sx={{ flexShrink: 0 }}>
      {item(<Box sx={{ width: 22, height: 10, borderRadius: 0.5, border: `1.5px solid ${c}`, position: 'relative', overflow: 'hidden', '&::after': { content: '""', position: 'absolute', right: 0, top: 0, bottom: 0, width: 6, background: stripes(c) } }} />, loop ? 'Going round again' : 'Turning 18')}
      {item(<Box sx={{ width: 22, height: 10, borderRadius: 0.5, background: stripes(c) }} />, loop ? 'Second nine' : 'Crossover')}
      {item(<Box sx={{ width: 22, height: 10, borderRadius: 0.5, border: `1px dashed ${c}`, background: holdFill(c) }} />, 'Hold, staff only')}
    </Stack>
  );
}

/** A nine's header: name, its tee times, the rotation in force at the top of the view and what's next. */
export function CourseHead27({ day, nine, at, width, slotW, timeW }: { day: Day27; nine: NineId; at: number; width: number; slotW: number; timeW: number }) {
  const { interval, first } = day.setup[nine];
  const { current, next } = phaseAt(day.phases[nine], at);
  return (
    <Stack data-course-head27={nine} sx={{ width, minWidth: 0, borderRight: `1px solid ${md3.outlineVariant}`, borderTop: `4px solid ${accent(nine)}`, flexShrink: 0 }}>
      <Stack direction="row" alignItems="baseline" gap={0.75} sx={{ px: 1, pt: 0.5, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: 15, fontWeight: 900 }}>
          {NINE_NAME[nine]}
        </Typography>
        <Typography noWrap data-tee-interval={interval} sx={{ fontSize: 11, fontWeight: 700, color: md3.onSurfaceVariant }}>
          Every {interval} min · from {fmt(first)}
        </Typography>
      </Stack>
      <Box sx={{ px: 1, pt: 0.5 }}>
        <PhasePill phase={current} />
      </Box>
      <Typography noWrap data-phase-next sx={{ px: 1, pt: 0.25, fontSize: 10.5, fontWeight: 600, color: md3.onSurfaceVariant, minHeight: 16 }}>
        {nextLabel(next) ?? ' '}
      </Typography>
      <Stack direction="row" sx={{ pl: `${timeW}px` }}>
        {[1, 2, 3, 4].map((s) => (
          <Typography key={s} noWrap sx={{ width: slotW, textAlign: 'center', fontSize: 9.5, fontWeight: 700, letterSpacing: '.06em', color: md3.onSurfaceVariant, pb: 0.375 }}>
            SLOT {s}
          </Typography>
        ))}
      </Stack>
    </Stack>
  );
}

export function PhasePill({ phase, size = 'md' }: { phase: Phase; size?: 'sm' | 'md' }) {
  const c = phase.kind === 'send' || phase.kind === 'receive' ? accent(phase.other!) : phase.kind === 'nineOnly' ? md3.onSurfaceVariant : undefined;
  const icon = phase.kind === 'send' ? 'call_split' : phase.kind === 'receive' ? 'login' : phase.kind === 'nineOnly' ? 'schedule' : 'golf_course';
  return (
    <Box
      data-phase={phase.kind}
      data-phase-label={phaseLabel(phase)}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.5,
        maxWidth: '100%',
        height: size === 'sm' ? 22 : 26,
        px: 1,
        borderRadius: 99,
        fontSize: size === 'sm' ? 11 : 12,
        fontWeight: 900,
        whiteSpace: 'nowrap',
        color: c ? '#fff' : md3.onSurfaceVariant,
        background: !c ? md3.surfaceContainer : phase.kind === 'receive' ? stripes(c) : c,
        border: c ? 'none' : `1px solid ${md3.outlineVariant}`,
      }}
    >
      <Icon name={icon} size={size === 'sm' ? 13 : 15} color={c ? '#fff' : md3.onSurfaceVariant} />
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {phaseLabel(phase)}
      </Box>
    </Box>
  );
}
