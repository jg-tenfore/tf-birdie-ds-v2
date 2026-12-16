import { useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { md3, radius } from '../../../theme/tokens';
import { CATALOG, CATEGORY_ICONS } from '../../../pos/data/catalog';
import { itemImage } from '../../../pos/data/item-images';
import { money } from '../../../pos/logic/cart';
import { Icon } from '../../../pos/components/primitives';
import { Stack } from '../../../pos/components/Stack';
import { sentence } from './RegisterMock';

/**
 * Review mockup (Reviews › Dec 15, from the Dec 11 weekly catchup): the handheld register's categories
 * without the rainbow. Quest handheld size, 360 × 800. Not the app: the real catalog and photos, one
 * layout change.
 *
 * - `list`: categories as white rows, the operator color kept as a dot, the count on the right.
 *   Twice as many fit on one screen as the colored tiles.
 * - `pills`: the tablet's proposal on the phone. White pills scroll sideways above the items, so a
 *   category change is one tap and the items are always on screen.
 */

const GROUPS = ['CHECK IN', 'RENTALS', 'GOLF BALLS', 'APPAREL', 'ACCESSORIES', 'SNACKS', 'DRINKS', 'ALCOHOL', 'PACKAGES', 'MEMBERSHIP', 'SERVICES'];

export function HandheldMock({ layout }: { layout: 'list' | 'pills' }) {
  const [current, setCurrent] = useState('SNACKS');
  return (
    <Box data-handheld-mock={layout} sx={{ width: 360, height: 800, display: 'flex', flexDirection: 'column', bgcolor: md3.surface, border: `1px solid ${md3.outlineVariant}`, borderRadius: '18px', overflow: 'hidden' }}>
      <Box sx={{ px: 2, pt: 2, pb: 1, flexShrink: 0 }}>
        <Typography sx={{ fontSize: 24, fontWeight: 500 }}>Register</Typography>
        <Typography sx={{ fontSize: 13, color: md3.onSurfaceVariant }}>Championship · Register 1</Typography>
        <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1.5, height: 48, px: 2, borderRadius: 99, bgcolor: md3.surfaceContainer, color: md3.outline, fontSize: 15 }}>
          <Icon name="search" size={20} color={md3.outline} /> Search items
        </Stack>
      </Box>

      {layout === 'list' ? (
        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2, pb: 2 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, color: md3.primary, mt: 1, mb: 1 }}>Categories</Typography>
          <Box sx={{ border: `1px solid ${md3.outlineVariant}`, borderRadius: `${radius.lg}px`, bgcolor: '#fff', overflow: 'hidden' }}>
            {GROUPS.map((g) => (
              <Stack key={g} data-handheld-category={g} direction="row" alignItems="center" gap={1.5} sx={{ minHeight: 52, px: 2, borderBottom: `1px solid ${md3.surfaceContainer}`, '&:last-of-type': { borderBottom: 'none' } }}>
                <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: CATALOG[g].color, flexShrink: 0 }} />
                <Icon name={CATEGORY_ICONS[g] ?? 'sell'} size={20} color={md3.onSurfaceVariant} />
                <Typography sx={{ flex: 1, fontSize: 16 }}>{sentence(g)}</Typography>
                <Typography sx={{ fontSize: 13, color: md3.onSurfaceVariant }}>{CATALOG[g].items.length}</Typography>
                <Icon name="chevron_right" size={20} color={md3.outline} />
              </Stack>
            ))}
          </Box>
        </Box>
      ) : (
        <>
          <Stack direction="row" gap={0.75} sx={{ px: 2, py: 1, overflowX: 'auto', flexShrink: 0, borderBottom: `1px solid ${md3.outlineVariant}`, '&::-webkit-scrollbar': { display: 'none' } }}>
            {GROUPS.map((g) => {
              const on = g === current;
              return (
                <ButtonBase
                  key={g}
                  data-handheld-pill={g}
                  aria-pressed={on}
                  onClick={() => setCurrent(g)}
                  sx={{
                    minHeight: 40,
                    px: 1.5,
                    gap: 0.75,
                    flexShrink: 0,
                    borderRadius: 99,
                    border: `1.5px solid ${on ? md3.primary : md3.outlineVariant}`,
                    bgcolor: on ? md3.primaryContainer : '#fff',
                    color: on ? md3.onPrimaryContainer : md3.onSurfaceVariant,
                    fontSize: 14,
                    fontWeight: on ? 700 : 500,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: CATALOG[g].color }} />
                  {sentence(g)}
                </ButtonBase>
              );
            })}
          </Stack>
          <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {CATALOG[current].items.map((it) => {
              const img = itemImage(it.n);
              return (
                <Stack key={it.n} direction="row" alignItems="center" gap={1.5} sx={{ minHeight: 64, px: 2, borderBottom: `1px solid ${md3.surfaceContainer}`, bgcolor: '#fff' }}>
                  {img ? (
                    <Box component="img" src={img} alt="" sx={{ width: 44, height: 44, objectFit: 'contain' }} />
                  ) : (
                    <Stack alignItems="center" justifyContent="center" sx={{ width: 44, height: 44, borderRadius: `${radius.sm}px`, bgcolor: md3.surfaceContainer }}>
                      <Icon name={CATEGORY_ICONS[current] ?? 'sell'} size={20} color={md3.outline} />
                    </Stack>
                  )}
                  <Typography sx={{ flex: 1, fontSize: 15 }}>{it.n}</Typography>
                  <Typography sx={{ fontSize: 14, fontWeight: 700, color: '#15803d' }}>{money(it.p)}</Typography>
                </Stack>
              );
            })}
          </Box>
        </>
      )}

      <Stack direction="row" justifyContent="space-around" alignItems="center" sx={{ height: 72, borderTop: `1px solid ${md3.outlineVariant}`, bgcolor: md3.surfaceContainer, flexShrink: 0 }}>
        {[
          ['golf_course', 'Tee Sheet'],
          ['point_of_sale', 'Register'],
          ['group', 'People'],
          ['menu', 'More'],
        ].map(([icon, label]) => (
          <Stack key={label} alignItems="center" gap={0.25} sx={{ fontSize: 12, fontWeight: label === 'Register' ? 700 : 500, color: md3.onSurfaceVariant }}>
            <Box sx={{ px: 2, py: 0.25, borderRadius: 99, bgcolor: label === 'Register' ? md3.primaryContainer : 'transparent' }}>
              <Icon name={icon} size={22} />
            </Box>
            {label}
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}
