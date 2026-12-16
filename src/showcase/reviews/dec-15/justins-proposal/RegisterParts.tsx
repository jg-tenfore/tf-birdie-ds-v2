import { useMemo, useState, type ReactNode } from 'react';
import { Box, ButtonBase, Dialog, InputBase, Typography } from '@mui/material';
import { md3, radius } from '../../../../theme/tokens';
import { money } from '../../../../pos/logic/cart';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { ACTIONS, CLUB_PALETTE, LIBRARY, PRODUCT_CATEGORIES, findItem, sentence, type SlotItem } from './layout-data';

/**
 * Shared parts for Justin's proposal (Reviews › Dec 15): the register tile, the empty slot, the item
 * picker and the club color swatches. Built from the register's own tokens
 * (md3 colors, radius, the green price) so the mockups read as Birdie, not as a new app.
 */

export const priceText = (p?: number) => (p === undefined ? '' : p === 0 ? 'Free' : money(p));

/** One register tile: photo or icon, name, price. In setup it shows a remove badge and can be dragged. */
export function RegisterTile({
  name,
  setup = false,
  selected = false,
  count = 0,
  dense = false,
  colorDot,
  onClick,
  onRemove,
  dragProps,
}: {
  name: string;
  setup?: boolean;
  selected?: boolean;
  count?: number;
  dense?: boolean;
  colorDot?: string | null;
  onClick?: () => void;
  onRemove?: () => void;
  dragProps?: Record<string, unknown>;
}) {
  const it = findItem(name);
  if (!it) return null;
  const imgH = dense ? 54 : 78;
  return (
    <Box sx={{ position: 'relative', minWidth: 0, height: '100%' }}>
      <ButtonBase
        data-tile={name}
        aria-pressed={setup ? selected : undefined}
        onClick={onClick}
        {...dragProps}
        sx={{
          width: '100%',
          height: '100%',
          borderRadius: `${radius.md}px`,
          border: `1.5px solid ${selected ? md3.primary : count ? md3.primary : md3.outlineVariant}`,
          boxShadow: selected ? `0 0 0 3px ${md3.primaryContainer}` : 'none',
          bgcolor: it.action ? md3.primaryContainer : '#fff',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'flex-start',
          textAlign: 'left',
          cursor: setup ? 'grab' : 'pointer',
          transition: 'border-color 100ms linear, box-shadow 100ms linear',
        }}
      >
        {it.image ? (
          <Box component="img" src={it.image} alt="" draggable={false} sx={{ display: 'block', width: '100%', flex: 1, minHeight: imgH, objectFit: 'contain', p: 0.75 }} />
        ) : (
          <Stack alignItems="center" justifyContent="center" sx={{ flex: 1, minHeight: imgH, bgcolor: it.action ? 'transparent' : md3.surfaceContainer }}>
            <Icon name={it.icon} size={dense ? 22 : 28} color={it.action ? md3.onPrimaryContainer : md3.outline} />
          </Stack>
        )}
        <Box sx={{ px: 1, pb: 0.75, pt: 0.5, borderTop: it.action ? 'none' : `1px solid ${md3.outlineVariant}`, flexShrink: 0, minHeight: it.action ? 0 : dense ? 44 : 54 }}>
          <Typography
            sx={{
              fontSize: dense ? 11 : 12.5,
              fontWeight: 800,
              lineHeight: 1.25,
              color: it.action ? md3.onPrimaryContainer : md3.onSurface,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              textAlign: it.action ? 'center' : 'left',
            }}
          >
            {it.name}
          </Typography>
          {!it.action && (
            <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.25 }}>
              {colorDot && <Box sx={{ width: 7, height: 7, borderRadius: 99, bgcolor: colorDot, flexShrink: 0 }} />}
              <Typography sx={{ fontSize: dense ? 11 : 12.5, fontWeight: 800, color: (it.price ?? 0) < 0 ? md3.error : '#15803d' }}>{priceText(it.price)}</Typography>
            </Stack>
          )}
        </Box>
      </ButtonBase>
      {count > 0 && !setup && (
        <Box sx={{ position: 'absolute', top: 6, right: 6, minWidth: 22, height: 22, px: 0.5, borderRadius: 99, bgcolor: md3.primary, color: '#fff', fontSize: 12, fontWeight: 800, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
          {count}
        </Box>
      )}
      {setup && onRemove && (
        <ButtonBase
          data-remove={name}
          aria-label={`Remove ${name}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          sx={{ position: 'absolute', top: -8, left: -8, width: 24, height: 24, borderRadius: 99, bgcolor: '#fff', border: `1.5px solid ${md3.outlineVariant}`, boxShadow: '0 1px 3px rgba(0,0,0,.15)' }}
        >
          <Icon name="close" size={14} color={md3.onSurface} />
        </ButtonBase>
      )}
    </Box>
  );
}

/** An empty slot. In setup it is a "+" that opens the picker; in use it is a quiet blank. */
export function EmptySlot({
  setup,
  highlight,
  onClick,
  onOpenSetup,
  dragProps,
}: {
  setup: boolean;
  highlight?: boolean;
  onClick?: () => void;
  /** In use, the shortcut into layout setup: a long press on the tablet, a double-click in this prototype. */
  onOpenSetup?: () => void;
  dragProps?: Record<string, unknown>;
}) {
  const shortcut = !setup && Boolean(onOpenSetup);
  return (
    <ButtonBase
      data-empty-slot
      disabled={!setup && !shortcut}
      disableRipple={!setup}
      onClick={setup ? onClick : undefined}
      onDoubleClick={shortcut ? onOpenSetup : undefined}
      {...dragProps}
      aria-label={setup ? 'Add an item here' : shortcut ? 'Empty slot. Long press to set up this page' : undefined}
      title={shortcut ? 'Long press (double-click here) to set up this page' : undefined}
      sx={{
        width: '100%',
        height: '100%',
        borderRadius: `${radius.md}px`,
        bgcolor: highlight ? md3.primaryContainer : md3.surfaceContainer,
        border: setup ? `1.5px dashed ${highlight ? md3.primary : md3.outlineVariant}` : '1.5px solid transparent',
        opacity: setup ? 1 : 0.6,
        cursor: setup ? 'pointer' : 'default',
      }}
    >
      {setup && <Icon name="add" size={28} color={md3.primary} />}
    </ButtonBase>
  );
}

/** A small pill used for filters and categories, with an optional color dot. */
export function Chip({ label, on, dot, onClick, count }: { label: ReactNode; on: boolean; dot?: string | null; onClick: () => void; count?: number }) {
  return (
    <ButtonBase
      aria-pressed={on}
      onClick={onClick}
      sx={{
        minHeight: 36,
        px: 1.5,
        gap: 0.75,
        borderRadius: `${radius.xl}px`,
        border: `1.5px solid ${on ? md3.primary : md3.outlineVariant}`,
        bgcolor: on ? md3.primaryContainer : '#fff',
        color: on ? md3.onPrimaryContainer : md3.onSurfaceVariant,
        fontSize: 13,
        fontWeight: on ? 800 : 600,
        flexShrink: 0,
      }}
    >
      {dot && <Box sx={{ width: 9, height: 9, borderRadius: 99, bgcolor: dot }} />}
      {label}
      {count !== undefined && <Box component="span" sx={{ color: md3.outline, fontWeight: 600 }}>{count}</Box>}
    </ButtonBase>
  );
}

/** The club palette as swatches. */
export function ColorSwatches({ value, onChange }: { value: string | null; onChange: (hex: string | null) => void }) {
  return (
    <Stack direction="row" gap={0.75} sx={{ flexWrap: 'wrap' }} role="radiogroup" aria-label="Color">
      {CLUB_PALETTE.map((c) => {
        const on = c.hex === value;
        return (
          <ButtonBase
            key={c.name}
            role="radio"
            aria-checked={on}
            aria-label={c.name}
            title={c.name}
            data-swatch={c.name}
            onClick={() => onChange(c.hex)}
            sx={{
              width: 34,
              height: 34,
              borderRadius: 99,
              bgcolor: c.hex ?? '#fff',
              border: c.hex ? 'none' : `1.5px dashed ${md3.outline}`,
              boxShadow: on ? `0 0 0 2px #fff, 0 0 0 4px ${md3.onSurface}` : 'none',
            }}
          >
            {!c.hex && <Icon name="block" size={16} color={md3.outline} />}
            {on && c.hex && <Icon name="check" size={18} color="#fff" />}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

/**
 * Pick items from the catalog. `single`: tap one and it's placed. Otherwise check several and Add.
 * Items already placed are marked, so staff don't put the same thing twice by accident.
 */
export function ItemPicker({
  open,
  title,
  placed,
  multiple = false,
  withActions = true,
  onClose,
  onPick,
}: {
  open: boolean;
  title: string;
  placed: string[];
  multiple?: boolean;
  withActions?: boolean;
  onClose: () => void;
  onPick: (names: string[]) => void;
}) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('ALL');
  const [checked, setChecked] = useState<string[]>([]);
  const list = useMemo(() => {
    const base: SlotItem[] = cat === 'ACTIONS' ? ACTIONS : LIBRARY.filter((i) => cat === 'ALL' || i.cat === cat);
    const s = q.trim().toLowerCase();
    return s ? [...LIBRARY, ...(withActions ? ACTIONS : [])].filter((i) => i.name.toLowerCase().includes(s)) : base;
  }, [q, cat, withActions]);
  const close = () => {
    setQ('');
    setChecked([]);
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} maxWidth={false} slotProps={{ paper: { sx: { width: 860, height: 620, borderRadius: `${radius.lg}px`, display: 'flex', flexDirection: 'column' } } }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: 2.5, height: 64, borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
        <Typography sx={{ fontSize: 17, fontWeight: 800, flex: 1 }}>{title}</Typography>
        {multiple && (
          <ButtonBase
            data-picker-add
            disabled={!checked.length}
            onClick={() => {
              onPick(checked);
              close();
            }}
            sx={{ height: 40, px: 2.25, borderRadius: 99, bgcolor: md3.primary, color: '#fff', fontWeight: 800, fontSize: 14, '&.Mui-disabled': { opacity: 0.5, color: '#fff' } }}
          >
            Add {checked.length || ''}
          </ButtonBase>
        )}
        <ButtonBase aria-label="Close" onClick={close} sx={{ width: 40, height: 40, borderRadius: 99 }}>
          <Icon name="close" size={22} />
        </ButtonBase>
      </Stack>
      <Box sx={{ px: 2.5, pt: 1.5, flexShrink: 0 }}>
        <Stack direction="row" alignItems="center" gap={1} sx={{ height: 44, px: 2, borderRadius: 99, bgcolor: md3.surfaceContainer }}>
          <Icon name="search" size={18} color={md3.outline} />
          <InputBase autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the catalog…" inputProps={{ 'aria-label': 'Search the catalog' }} sx={{ flex: 1, fontSize: 14 }} />
        </Stack>
      </Box>
      <Stack direction="row" gap={0.75} sx={{ px: 2.5, py: 1.25, flexWrap: 'wrap', flexShrink: 0, borderBottom: `1px solid ${md3.outlineVariant}` }}>
        <Chip label="All" on={cat === 'ALL'} onClick={() => setCat('ALL')} />
        {PRODUCT_CATEGORIES.map((c) => (
          <Chip key={c} label={sentence(c)} on={cat === c} onClick={() => setCat(c)} />
        ))}
        {withActions && <Chip label="Actions" on={cat === 'ACTIONS'} onClick={() => setCat('ACTIONS')} />}
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 2, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1, alignContent: 'start' }}>
        {list.map((it) => {
          const isPlaced = placed.includes(it.name);
          const isChecked = checked.includes(it.name);
          return (
            <ButtonBase
              key={it.name}
              data-pick={it.name}
              onClick={() => {
                if (multiple) setChecked((c) => (c.includes(it.name) ? c.filter((x) => x !== it.name) : [...c, it.name]));
                else {
                  onPick([it.name]);
                  close();
                }
              }}
              sx={{
                justifyContent: 'flex-start',
                gap: 1.25,
                p: 1,
                pr: 1.5,
                borderRadius: `${radius.md}px`,
                border: `1.5px solid ${isChecked ? md3.primary : md3.outlineVariant}`,
                bgcolor: isChecked ? md3.primaryContainer : '#fff',
                textAlign: 'left',
              }}
            >
              {multiple && <Icon name={isChecked ? 'check_box' : 'check_box_outline_blank'} size={20} color={isChecked ? md3.primary : md3.outline} />}
              {it.image ? (
                <Box component="img" src={it.image} alt="" sx={{ width: 44, height: 44, objectFit: 'contain', flexShrink: 0 }} />
              ) : (
                <Stack alignItems="center" justifyContent="center" sx={{ width: 44, height: 44, borderRadius: `${radius.sm}px`, bgcolor: md3.surfaceContainer, flexShrink: 0 }}>
                  <Icon name={it.icon} size={20} color={md3.outline} />
                </Stack>
              )}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: 13.5, fontWeight: 700 }} noWrap>
                  {it.name}
                </Typography>
                <Typography sx={{ fontSize: 12, color: md3.onSurfaceVariant }}>
                  {it.action ? 'Register action' : `${sentence(it.cat!)} · ${priceText(it.price)}`}
                </Typography>
              </Box>
              {isPlaced && <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: md3.outline, flexShrink: 0 }}>Already here</Typography>}
            </ButtonBase>
          );
        })}
      </Box>
    </Dialog>
  );
}
