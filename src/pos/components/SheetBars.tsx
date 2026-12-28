import { useEffect } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { elevation, grid as gridTokens, md3, radius } from '../../theme/tokens';
import { formatTimeLabel } from '../data/courses';
import type { Modal } from '../state/pos-store';
import { usePos } from '../state/PosProvider';
import { Icon } from './primitives';
import { Stack } from './Stack';
import { clipBooking } from './use-sheet-moves';

/** The tee sheet's bars for picking times, pasting and undoing — Alt, from the Dec 23 call. */

const BAR = { alignItems: 'center', gap: 1, px: 1.75, bgcolor: '#1f2937', color: '#fff', flexShrink: 0 } as const;

function BarButton({ icon, label, disabled, onClick }: { icon?: string; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <ButtonBase
      disabled={disabled}
      onClick={onClick}
      sx={{
        gap: 0.75,
        height: 40,
        px: 1.75,
        borderRadius: '6px',
        border: '1px solid rgba(255,255,255,.16)',
        bgcolor: 'rgba(255,255,255,.06)',
        color: '#fff',
        fontSize: 13.5,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        '&:hover': { bgcolor: 'rgba(255,255,255,.14)' },
        '&.Mui-disabled': { opacity: 0.45 },
      }}
    >
      {icon && <Icon name={icon} size={16} />}
      {label}
    </ButtonBase>
  );
}

/**
 * What to do with the picked tee times.
 *
 * It lies over the toolbar and doesn't push the sheet down: selecting starts with a finger held on
 * a row, and the row must not slide out from under it.
 */
export function TimeSelectBar() {
  const { state, dispatch } = usePos();
  const times = state.timeSelect ?? [];
  const n = times.length;
  const open = (kind: 'blockTime' | 'timeNote' | 'timePrice') =>
    dispatch({ type: 'openModal', modal: { kind, timeMin: times[0], times } satisfies Modal });

  return (
    <Stack data-time-select-bar direction="row" sx={{ ...BAR, position: 'absolute', top: 0, left: 0, right: 0, height: gridTokens.topbarH, zIndex: 60 }}>
      <Typography data-time-count sx={{ fontSize: 15, fontWeight: 800, color: '#93c5fd', whiteSpace: 'nowrap' }}>
        {n === 1 ? '1 time' : `${n} times`}
      </Typography>
      <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: 13, color: 'rgba(255,255,255,.8)' }}>
        {n > 1 ? times.map(formatTimeLabel).join(', ') : 'Tap other times to add them'}
      </Typography>
      <BarButton icon="block" label="Block" disabled={!n} onClick={() => open('blockTime')} />
      <BarButton icon="sticky_note_2" label="Add note" disabled={!n} onClick={() => open('timeNote')} />
      <BarButton icon="sell" label="Override price" disabled={!n} onClick={() => open('timePrice')} />
      <BarButton label="Cancel" onClick={() => dispatch({ type: 'setTimeSelect', times: null })} />
    </Stack>
  );
}

/** What is copied or cut, and what to do next. Under the toolbar, so the day can still be changed. */
export function PasteBar() {
  const { state, dispatch } = usePos();
  const b = clipBooking(state);
  if (!b || !state.sheetClip) return null;
  const cut = state.sheetClip.mode === 'cut';
  return (
    <Stack data-paste-bar direction="row" sx={{ ...BAR, height: 52 }}>
      <Icon name={cut ? 'content_cut' : 'content_copy'} size={17} color="#93c5fd" />
      <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600 }}>
        <b>{b.name}</b> · {b.players} player{b.players === 1 ? '' : 's'} {cut ? 'cut' : 'copied'}. Go to any day and tap an open spot.
      </Typography>
      <BarButton label="Cancel" onClick={() => dispatch({ type: 'setSheetClip', clip: null })} />
    </Stack>
  );
}

const UNDO_MS = 8000;

/** What the last move did, with a way back. Sits over an open reservation as well as the sheet. */
export function SheetUndoBar() {
  const { state, dispatch } = usePos();
  const undo = state.sheetUndo;
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => dispatch({ type: 'dismissUndo' }), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [undo, dispatch]);
  if (!undo) return null;

  return (
    <Stack
      data-sheet-undo
      role="status"
      direction="row"
      sx={{
        ...BAR,
        position: 'absolute',
        bottom: state.toast ? 80 : 20,
        ...(state.reservationPanel ? { left: 20 } : { left: '50%', transform: 'translateX(-50%)' }),
        zIndex: 1400,
        py: 0.75,
        pl: 2,
        borderRadius: `${radius.md}px`,
        boxShadow: elevation.e3,
        maxWidth: state.reservationPanel ? 420 : '90%',
      }}
    >
      <Icon name="check_circle" size={18} color={md3.primaryContainer} />
      <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{undo.label}</Typography>
      <Box sx={{ width: 4 }} />
      <BarButton icon="undo" label="Undo" onClick={() => dispatch({ type: 'undoMove' })} />
    </Stack>
  );
}
