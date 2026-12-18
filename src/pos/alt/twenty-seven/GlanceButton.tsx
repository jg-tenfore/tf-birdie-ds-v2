import { ButtonBase } from '@mui/material';
import { md3 } from '../../../theme/tokens';
import { Icon } from '../../components/primitives';

/**
 * **At a glance**, as an extra on the core tee sheet (Alt, Dec 18): a floating button at the bottom
 * right of the sheet, on every course, so the tee sheet's toolbar (the global navigation) stays as it
 * is. Off, it sits over the bookable sheet and turns the rotation view on; on, it is pressed and
 * turns it off. Same place in both, so it reads as one switch.
 */
export function GlanceButton({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <ButtonBase
      data-glance-toggle
      aria-pressed={on}
      aria-label={on ? 'Turn off At a glance' : 'Turn on At a glance'}
      onClick={onClick}
      sx={{
        position: 'absolute',
        right: 16,
        bottom: 16,
        zIndex: 35,
        height: 44,
        px: 2,
        gap: 0.875,
        borderRadius: 99,
        fontSize: 14,
        fontWeight: 800,
        whiteSpace: 'nowrap',
        color: on ? md3.primary : md3.onSurface,
        bgcolor: on ? md3.primaryContainer : '#fff',
        border: `1.5px solid ${on ? md3.primary : md3.outlineVariant}`,
        boxShadow: '0 2px 6px rgba(0,0,0,.14), 0 6px 16px rgba(0,0,0,.10)',
        '&:hover': { bgcolor: on ? md3.primaryContainer : md3.surfaceContainer },
      }}
    >
      <Icon name="view_column" size={20} color={on ? md3.primary : md3.onSurfaceVariant} />
      At a glance
    </ButtonBase>
  );
}
