import { useEffect, useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { md3, radius } from '../../../theme/tokens';
import { money } from '../../logic/cart';
import { useTabletFrameClass } from '../../device-context';
import { usePos } from '../../state/PosProvider';
import { Field } from '../../modals/ModalFrame';
import { Icon } from '../../components/primitives';
import { Stack } from '../../components/Stack';
import { REGISTER_GROUPS } from './register-groups';

/**
 * Alt (Dec 17): the register's keypad, one tap from the category rail or pills.
 *
 * On the Dec 17 call the keypad came up next to Favorites as the other thing that saves time at
 * the counter: ringing a custom order without hunting for a tile or opening a dialog. So it sits
 * where the items sit, and keys like every other amount on the terminal: cents first, so `1`,
 * `2`, `5`, `0` reads $12.50 (the cash pad's entry model, `CashAmountPad`).
 *
 * - **Ring it under** says which group the amount belongs to (Golf shop, Snack bar, …). It names
 *   the line ("Snack bar · custom") so the order and the receipt read plainly; a description
 *   replaces that name when staff type one.
 * - **Quantity** multiplies the line, as Open item's does.
 * - A hardware keyboard works too: digits, Backspace, and Enter to add.
 *
 * Open item stays in the top bar for a credit (a negative amount) and anything that needs more.
 */
export function RegisterKeypad() {
  const { dispatch, toast } = usePos();
  const { wide } = useTabletFrameClass();
  const [cents, setCents] = useState('');
  const [group, setGroup] = useState<string>(REGISTER_GROUPS[1].id);
  const [desc, setDesc] = useState('');
  const [qty, setQty] = useState(1);

  const amount = Number(cents || '0') / 100;
  const name = desc.trim() || `${group} · custom`;

  const press = (k: string) => {
    if (k === 'back') return setCents((c) => c.slice(0, -1));
    setCents((c) => (c.length >= 7 ? c : (c + k).replace(/^0+(?=\d)/, '')));
  };

  const add = () => {
    if (amount <= 0) return toast('Key an amount first');
    dispatch({ type: 'addRawItem', item: { name, price: amount, qty } });
    toast(`Added: ${name} ${money(amount * qty)}`);
    setCents('');
    setDesc('');
    setQty(1);
  };

  // A hardware keyboard keys the pad too, unless the description field has focus.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter') add();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const keyH = wide ? 72 : 60;

  return (
    <Stack data-alt-keypad sx={{ maxWidth: 520, mx: 'auto', gap: 1.5 }}>
      {/* Ring it under */}
      <Box>
        <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: '.06em', color: md3.onSurfaceVariant, mb: 0.75 }}>RING IT UNDER</Typography>
        <Stack direction="row" gap={0.75} sx={{ flexWrap: 'wrap' }}>
          {REGISTER_GROUPS.filter((g) => g.id !== 'Combos').map((g) => {
            const on = g.id === group;
            return (
              <ButtonBase
                key={g.id}
                data-keypad-group={g.id}
                aria-pressed={on}
                onClick={() => setGroup(g.id)}
                sx={{
                  height: 40,
                  px: 1.5,
                  gap: 0.75,
                  borderRadius: `${radius.xl}px`,
                  border: `1.5px solid ${on ? md3.scrim : md3.outlineVariant}`,
                  bgcolor: on ? md3.scrim : '#fff',
                  color: on ? '#fff' : md3.onSurface,
                  fontSize: 13,
                  fontWeight: on ? 700 : 600,
                  whiteSpace: 'nowrap',
                  transition: 'all 100ms linear',
                }}
              >
                <Box sx={{ width: 9, height: 9, borderRadius: 99, bgcolor: g.color, flexShrink: 0 }} />
                {g.id}
              </ButtonBase>
            );
          })}
        </Stack>
      </Box>

      {/* Readout and quantity */}
      <Stack direction="row" alignItems="stretch" gap={1}>
        <Box sx={{ flex: 1, minWidth: 0, p: '10px 16px', borderRadius: `${radius.md}px`, bgcolor: md3.surfaceContainer, textAlign: 'right' }}>
          <Typography noWrap sx={{ fontSize: 12, fontWeight: 700, color: md3.onSurfaceVariant }}>
            {name}
          </Typography>
          <Typography data-keypad-readout sx={{ fontSize: wide ? 40 : 34, fontWeight: 800, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', color: cents ? md3.onSurface : md3.outline }}>
            {money(amount)}
          </Typography>
        </Box>
        <Stack alignItems="center" justifyContent="center" sx={{ px: 1, borderRadius: `${radius.md}px`, border: `1.5px solid ${md3.outlineVariant}`, minWidth: 112 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 700, color: md3.onSurfaceVariant }}>Quantity</Typography>
          <Stack direction="row" alignItems="center" gap={0.5}>
            <QtyButton icon="remove" label="Less" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))} />
            <Typography data-keypad-qty sx={{ width: 28, textAlign: 'center', fontSize: 20, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
              {qty}
            </Typography>
            <QtyButton icon="add" label="More" disabled={qty >= 20} onClick={() => setQty((q) => Math.min(20, q + 1))} />
          </Stack>
        </Stack>
      </Stack>

      <Field value={desc} onChange={setDesc} placeholder={`Description (optional) · ${group} · custom`} />

      {/* Keys */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 0.875 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'].map((k) => (
          <ButtonBase
            key={k}
            data-key={k}
            aria-label={k === 'back' ? 'Delete' : k}
            onClick={() => press(k)}
            sx={{
              height: keyH,
              borderRadius: `${radius.md}px`,
              border: `1.5px solid ${md3.outlineVariant}`,
              bgcolor: '#fff',
              fontSize: wide ? 26 : 22,
              fontWeight: 700,
              transition: 'background-color 100ms linear',
              '&:active': { bgcolor: md3.surfaceContainer },
            }}
          >
            {k === 'back' ? <Icon name="backspace" size={24} /> : k}
          </ButtonBase>
        ))}
      </Box>

      <Stack direction="row" gap={0.875}>
        <ButtonBase
          data-keypad-clear
          onClick={() => setCents('')}
          sx={{ width: '33%', height: 56, borderRadius: `${radius.md}px`, border: `1.5px solid ${md3.outlineVariant}`, fontSize: 15, fontWeight: 700, color: md3.onSurfaceVariant }}
        >
          Clear
        </ButtonBase>
        <ButtonBase
          data-keypad-add
          disabled={amount <= 0}
          onClick={add}
          sx={{
            flex: 1,
            height: 56,
            gap: 1,
            borderRadius: `${radius.md}px`,
            bgcolor: md3.primary,
            color: md3.onPrimary,
            fontSize: 16,
            fontWeight: 800,
            '&.Mui-disabled': { opacity: 0.5 },
          }}
        >
          <Icon name="add_shopping_cart" size={20} color={md3.onPrimary} />
          Add {money(amount * qty)} to order
        </ButtonBase>
      </Stack>
    </Stack>
  );
}

function QtyButton({ icon, label, disabled, onClick }: { icon: string; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <ButtonBase
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      sx={{ width: 32, height: 32, borderRadius: 99, border: `1.5px solid ${md3.outlineVariant}`, '&.Mui-disabled': { opacity: 0.5 } }}
    >
      <Icon name={icon} size={18} />
    </ButtonBase>
  );
}
