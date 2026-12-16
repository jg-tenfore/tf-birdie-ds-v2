import { useMemo, useState } from 'react';
import { Box, ButtonBase, Popover, Typography } from '@mui/material';
import { md3, radius } from '../../../theme/tokens';
import { CATALOG, CATEGORY_ICONS } from '../../../pos/data/catalog';
import { itemImage } from '../../../pos/data/item-images';
import { money } from '../../../pos/logic/cart';
import { Icon } from '../../../pos/components/primitives';
import { Stack } from '../../../pos/components/Stack';

/**
 * Review mockup (Reviews › Dec 15, from the Dec 11 weekly catchup): the Pro Shop register laid out like Quick Order.
 *
 * Not the app. It renders the register's own catalog, item photos and prices, so what you see is the
 * real assortment at the real size of a Clover Mini (1280 × 800), with one layout change:
 *
 * - **Product groups are white pills**, always on screen, instead of the color-blocked tiles that take
 *   the top third of the screen. One tap changes group; there is no back, back, back.
 * - **Item tiles are white and smaller**: no tinted footer, sentence-case names, the price in the same
 *   green as Quick Order. Three rows of seven fit, 21 items, so a group of 18 shows whole.
 * - The group's operator color survives as a **dot** on its pill (`dot`), so "golf balls is red" still
 *   reads from the corner of the eye without painting the screen.
 * - `image`: the pill ends in the group's picture, the last quarter of it, full height, as Jarrette
 *   sketched. Optional per group: a group without one is a plain pill.
 * - Past the pills that fit, the rest go behind **More**, so 40 groups stay one row.
 */

export type PillStyle = 'dot' | 'plain' | 'image';

export interface RegisterMockProps {
  pills?: PillStyle;
  /** Groups to show, by name. Defaults to this club's register groups. */
  groups?: { name: string; from: string }[];
  /** How many pills sit in the row before the rest go behind More. */
  visiblePills?: number;
  initial?: string;
}

/** This club's register groups, as the live Pro Shop shows them (Combos and Gift card keep their own flows). */
export const CLUB_GROUPS = ['CHECK IN', 'RENTALS', 'GOLF BALLS', 'APPAREL', 'ACCESSORIES', 'SNACKS', 'DRINKS', 'ALCOHOL', 'PACKAGES', 'MEMBERSHIP', 'SERVICES'].map(
  (g) => ({ name: g, from: g }),
);

/** "GOLF BALLS" → "Golf balls". */
export const sentence = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/** A group's picture: its first item that has a photo. */
const groupImage = (from: string) => CATALOG[from]?.items.map((i) => itemImage(i.n)).find(Boolean);

export function RegisterMock({ pills = 'dot', groups = CLUB_GROUPS, visiblePills = 14, initial = 'SNACKS' }: RegisterMockProps) {
  const [current, setCurrent] = useState(groups.find((g) => g.name === initial)?.name ?? groups[0].name);
  const [count, setCount] = useState<Record<string, number>>({});
  const [moreAt, setMoreAt] = useState<HTMLElement | null>(null);
  const shown = groups.slice(0, visiblePills);
  const hidden = groups.slice(visiblePills);
  const currentHidden = hidden.find((g) => g.name === current);
  const from = groups.find((g) => g.name === current)?.from ?? current;
  const items = useMemo(() => CATALOG[from]?.items ?? [], [from]);

  return (
    <Box data-register-mock={pills} sx={{ width: 1280, height: 800, display: 'flex', bgcolor: md3.surface, overflow: 'hidden', border: `1px solid ${md3.outlineVariant}` }}>
      {/* The nav strip, as in the app. */}
      <Stack alignItems="center" justifyContent="space-between" sx={{ width: 56, py: 2, borderRight: `1px solid ${md3.outlineVariant}`, bgcolor: '#fff', flexShrink: 0 }}>
        <Icon name="menu" size={22} color={md3.onSurfaceVariant} />
        <Icon name="shopping_cart" size={20} color={md3.onSurfaceVariant} />
      </Stack>

      <Stack sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="center" gap={1} sx={{ height: 56, px: 2, borderBottom: `1px solid ${md3.outlineVariant}`, bgcolor: '#fff', flexShrink: 0 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 800, flex: 1 }}>Championship · Register 1</Typography>
          <Box sx={{ height: 36, px: 1.75, display: 'flex', alignItems: 'center', gap: 0.75, borderRadius: 99, border: `1.5px solid ${md3.outlineVariant}`, fontSize: 13, fontWeight: 700 }}>
            <Icon name="add_circle" size={17} /> Open item
          </Box>
          <Box sx={{ height: 36, px: 1.75, display: 'flex', alignItems: 'center', gap: 0.75, borderRadius: 99, bgcolor: md3.onSurface, color: '#fff', fontSize: 13, fontWeight: 700 }}>
            <Icon name="golf_course" size={17} color="#fff" /> Tee sheet
          </Box>
        </Stack>

        <Box sx={{ px: 2, pt: 1.5, flexShrink: 0 }}>
          <Stack direction="row" alignItems="center" gap={1} sx={{ height: 44, px: 2, borderRadius: 99, bgcolor: md3.surfaceContainer, color: md3.outline, fontSize: 14 }}>
            <Icon name="search" size={18} color={md3.outline} /> Search items…
          </Stack>
        </Box>

        <Stack direction="row" role="group" aria-label="Product group" gap={0.75} sx={{ px: 2, py: 1.25, flexWrap: 'wrap', flexShrink: 0, borderBottom: `1px solid ${md3.outlineVariant}` }}>
          {shown.map((g) => (
            <GroupPill key={g.name} group={g} style={pills} on={g.name === current} onClick={() => setCurrent(g.name)} />
          ))}
          {hidden.length > 0 && (
            <ButtonBase
              data-more-groups={hidden.length}
              aria-pressed={Boolean(currentHidden)}
              onClick={(e) => setMoreAt(e.currentTarget)}
              sx={pillSx(Boolean(currentHidden))}
            >
              {currentHidden ? sentence(currentHidden.name) : `More · ${hidden.length}`}
              <Icon name="expand_more" size={17} />
            </ButtonBase>
          )}
          <Popover open={Boolean(moreAt)} anchorEl={moreAt} onClose={() => setMoreAt(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
            <Box sx={{ p: 1.5, width: 520, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0.75 }}>
              {hidden.map((g) => (
                <GroupPill
                  key={g.name}
                  group={g}
                  style={pills === 'image' ? 'dot' : pills}
                  on={g.name === current}
                  onClick={() => {
                    setCurrent(g.name);
                    setMoreAt(null);
                  }}
                />
              ))}
            </Box>
          </Popover>
        </Stack>

        <Stack direction="row" alignItems="baseline" gap={1} sx={{ px: 2, pt: 1.25, pb: 0.5, flexShrink: 0 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 800 }}>{sentence(current)}</Typography>
          <Typography data-items-shown sx={{ fontSize: 12, color: md3.onSurfaceVariant }}>
            {items.length} items
          </Typography>
        </Stack>
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            px: 2,
            pb: 2,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(156px, 1fr))',
            gridAutoRows: 'min-content',
            gap: '10px',
          }}
        >
          {items.map((it) => {
            const img = itemImage(it.n);
            const n = count[it.n] ?? 0;
            return (
              <ButtonBase
                key={it.n}
                data-mock-item={it.n}
                onClick={() => setCount((c) => ({ ...c, [it.n]: (c[it.n] ?? 0) + 1 }))}
                sx={{
                  position: 'relative',
                  borderRadius: `${radius.md}px`,
                  border: `1.5px solid ${n ? md3.primary : md3.outlineVariant}`,
                  bgcolor: '#fff',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  textAlign: 'left',
                }}
              >
                {img ? (
                  <Box component="img" src={img} alt="" loading="lazy" sx={{ display: 'block', width: '100%', height: 84, objectFit: 'contain', p: 0.75, borderBottom: `1px solid ${md3.outlineVariant}` }} />
                ) : (
                  <Stack alignItems="center" justifyContent="center" sx={{ height: 84, borderBottom: `1px solid ${md3.outlineVariant}`, bgcolor: md3.surfaceContainer }}>
                    <Icon name={CATEGORY_ICONS[from] ?? 'sell'} size={26} color={md3.outline} />
                  </Stack>
                )}
                <Box sx={{ p: '8px 10px 10px' }}>
                  <Typography sx={{ fontSize: 13, fontWeight: 800, lineHeight: 1.25, minHeight: 32 }}>{it.n}</Typography>
                  <Typography sx={{ fontSize: 13, fontWeight: 800, color: it.p < 0 ? md3.error : '#15803d', mt: 0.25 }}>{it.p === 0 ? 'Free' : money(it.p)}</Typography>
                </Box>
                {n > 0 && (
                  <Box sx={{ position: 'absolute', top: 6, right: 6, minWidth: 22, height: 22, px: 0.5, borderRadius: 99, bgcolor: md3.primary, color: '#fff', fontSize: 12, fontWeight: 800, display: 'grid', placeItems: 'center' }}>
                    {n}
                  </Box>
                )}
              </ButtonBase>
            );
          })}
        </Box>
      </Stack>
    </Box>
  );
}

const pillSx = (on: boolean) => ({
  minHeight: 44,
  px: 1.75,
  gap: 0.75,
  borderRadius: `${radius.xl}px`,
  border: `1.5px solid ${on ? md3.primary : md3.outlineVariant}`,
  bgcolor: on ? md3.primaryContainer : '#fff',
  color: on ? md3.onPrimaryContainer : md3.onSurfaceVariant,
  fontSize: 13.5,
  fontWeight: on ? 800 : 600,
  flexShrink: 0,
});

function GroupPill({ group, style, on, onClick }: { group: { name: string; from: string }; style: PillStyle; on: boolean; onClick: () => void }) {
  const color = CATALOG[group.from]?.color ?? md3.outline;
  const img = style === 'image' ? groupImage(group.from) : undefined;
  return (
    <ButtonBase
      data-group-pill={group.name}
      aria-pressed={on}
      onClick={onClick}
      sx={{ ...pillSx(on), ...(img && { pr: 0, overflow: 'hidden', minWidth: 150, justifyContent: 'flex-start' }) }}
    >
      {style !== 'plain' && !img && <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />}
      <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
        {sentence(group.name)}
      </Box>
      {img && (
        <Box sx={{ ml: 'auto', alignSelf: 'stretch', width: 52, position: 'relative', flexShrink: 0 }}>
          <Box component="img" src={img} alt="" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          {/* The word fades into the picture rather than butting against it. */}
          <Box sx={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg, ${on ? md3.primaryContainer : '#fff'} 0%, transparent 55%)` }} />
        </Box>
      )}
    </ButtonBase>
  );
}
