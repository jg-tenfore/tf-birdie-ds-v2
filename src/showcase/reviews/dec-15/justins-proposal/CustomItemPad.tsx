import { useState } from 'react';
import { Box, ButtonBase, InputBase, Typography } from '@mui/material';
import { md3, radius } from '../../../../theme/tokens';
import { money } from '../../../../pos/logic/cart';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { PRODUCT_CATEGORIES, sentence } from './layout-data';

/**
 * The keypad: a custom item, keyed in (Justin's proposal, Reviews › Dec 15).
 *
 * One component for the counter register and the handheld. Digits fill from the right, the way a
 * card terminal takes an amount: 5, 5, 0 is $5.50. An optional name goes on the receipt (it is
 * "Custom item" without one), and **Reports under** keeps the sale in a real product category, so a
 * keyed-in amount doesn't end up as an unexplained line in the day's report. "Open items" is the
 * default, for the club that doesn't want to choose every time.
 */
export interface CustomLine {
  name: string;
  price: number;
  /** The product category it reports under; `null` is "Open items". */
  cat: string | null;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'back'];
const MAX_DIGITS = 7;

export function CustomItemPad({
  size = 'tablet',
  onAdd,
  addLabel = 'Add',
}: {
  size?: 'tablet' | 'phone';
  onAdd: (line: CustomLine) => void;
  /** The verb on the button: "Add" on the register, "Add to sale" on the handheld. */
  addLabel?: string;
}) {
  const [digits, setDigits] = useState('');
  const [name, setName] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const phone = size === 'phone';
  const cents = Number(digits || '0');
  const amount = cents / 100;

  const press = (k: string) =>
    setDigits((d) => {
      if (k === 'C') return '';
      if (k === 'back') return d.slice(0, -1);
      if (d.length >= MAX_DIGITS || (d === '' && k === '0')) return d;
      return d + k;
    });

  const add = () => {
    if (!cents) return;
    onAdd({ name: name.trim() || 'Custom item', price: amount, cat });
    setDigits('');
    setName('');
  };

  const keyH = phone ? 48 : 66;

  return (
    <Stack data-keypad gap={phone ? 1 : 1.75} sx={{ width: '100%', maxWidth: phone ? 'none' : 440 }}>
      <Typography data-keypad-amount sx={{ fontSize: phone ? 38 : 56, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em', color: cents ? md3.onSurface : md3.outline, fontVariantNumeric: 'tabular-nums' }}>
        {money(amount)}
      </Typography>

      <Stack direction="row" alignItems="center" gap={1} sx={{ height: phone ? 44 : 48, px: 1.5, borderRadius: `${radius.md}px`, border: `1.5px solid ${md3.outlineVariant}`, bgcolor: '#fff' }}>
        <Icon name="edit" size={18} color={md3.onSurfaceVariant} />
        <InputBase value={name} onChange={(e) => setName(e.target.value)} placeholder="Item name (optional)" inputProps={{ 'aria-label': 'Item name' }} sx={{ flex: 1, fontSize: phone ? 15 : 15.5 }} />
      </Stack>

      <Box>
        <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: md3.outline, mb: 0.75 }}>REPORTS UNDER</Typography>
        <Stack direction="row" gap={0.75} sx={{ overflowX: 'auto', pb: 0.5, flexWrap: phone ? 'nowrap' : 'wrap', '&::-webkit-scrollbar': { display: 'none' } }}>
          {[null, ...PRODUCT_CATEGORIES.slice(0, phone ? 8 : 6)].map((c) => {
            const on = c === cat;
            return (
              <ButtonBase
                key={c ?? 'open'}
                data-report-cat={c ?? 'Open items'}
                aria-pressed={on}
                onClick={() => setCat(c)}
                sx={{ flexShrink: 0, height: 32, px: 1.5, borderRadius: 99, fontSize: 13, fontWeight: on ? 800 : 600, border: `1.5px solid ${on ? md3.primary : md3.outlineVariant}`, bgcolor: on ? md3.primaryContainer : '#fff', color: on ? md3.onPrimaryContainer : md3.onSurface, whiteSpace: 'nowrap' }}
              >
                {c ? sentence(c) : 'Open items'}
              </ButtonBase>
            );
          })}
        </Stack>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', border: `1px solid ${md3.outlineVariant}`, borderRadius: `${radius.md}px`, overflow: 'hidden', bgcolor: '#fff' }}>
        {KEYS.map((k, i) => (
          <ButtonBase
            key={k}
            data-key={k}
            aria-label={k === 'back' ? 'Delete' : k === 'C' ? 'Clear' : k}
            onClick={() => press(k)}
            sx={{
              height: keyH,
              fontSize: phone ? 24 : 28,
              fontWeight: 600,
              borderRight: i % 3 < 2 ? `1px solid ${md3.outlineVariant}` : 'none',
              borderBottom: i < 9 ? `1px solid ${md3.outlineVariant}` : 'none',
              color: k === 'C' ? md3.onSurfaceVariant : md3.onSurface,
              '&:active': { bgcolor: md3.surfaceContainer },
            }}
          >
            {k === 'back' ? <Icon name="backspace" size={phone ? 22 : 24} color={md3.onSurfaceVariant} /> : k}
          </ButtonBase>
        ))}
      </Box>

      <ButtonBase
        data-keypad-add
        disabled={!cents}
        onClick={add}
        sx={{ height: phone ? 48 : 56, borderRadius: `${radius.md}px`, bgcolor: md3.primary, color: '#fff', fontSize: 16, fontWeight: 800, '&.Mui-disabled': { opacity: 0.4 } }}
      >
        {addLabel} {cents ? money(amount) : ''}
      </ButtonBase>
    </Stack>
  );
}
