import type { ReactNode } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { md3, radius } from '../../../theme/tokens';
import { CATALOG } from '../../data/catalog';
import { COMBOS, COMBOS_CATEGORY } from '../../data/combos';
import { itemImage } from '../../data/item-images';
import { useTabletFrameClass, useTileColumns } from '../../device-context';
import { usePos } from '../../state/PosProvider';
import type { CatalogItem } from '../../types';
import { ComboGrid } from '../../components/RegisterExtras';
import { Icon, SectionLabel } from '../../components/primitives';
import { Stack } from '../../components/Stack';
import { CATEGORY_LAYOUTS } from './category-layout';
import type { CategoryLayout } from './category-layout';
import {
  FAVORITES,
  FAVORITES_BY_REGISTER,
  FAVORITES_COLOR,
  KEYPAD,
  OPEN_REGISTER,
  REGISTER_GROUPS,
  favoriteItems,
  groupCount,
  groupTarget,
  itemDot,
  resolveSelection,
  subgroupLabel,
} from './register-groups';
import type { RegisterGroup } from './register-groups';
import { RegisterKeypad } from './RegisterKeypad';

/**
 * Alt (Dec 17): the register's catalog with its categories always on screen.
 *
 * Replaces the current register's wall of colour blocks (`PosView`, Current) in Alt only. The
 * groups sit in a side rail on the right, or as pills across the top (`layout`); the open
 * group's subgroups are a row of chips above its items; Favorites comes first. Every group is one
 * tap from anywhere, so going from "golf shop, range balls" to "snack bar, candy" is one tap,
 * not back, back, back.
 *
 * Tiles are the register's own (`renderTile`, from `PosView`), so pricing, the hole-count lock,
 * stock badges and what a tap does are exactly Current's. Only their dress changes: white, with
 * the group's color as a dot instead of a wash.
 */
export function RegisterCategories({
  layout,
  renderTile,
}: {
  layout: CategoryLayout;
  renderTile: (item: CatalogItem, dot?: string) => ReactNode;
}) {
  const { state, dispatch } = usePos();
  const sel = resolveSelection(state.currentCategory);
  const columns = useTileColumns(5, 7);
  const select = (key: string) => dispatch({ type: 'setCategory', category: key });
  const openGiftCard = () => dispatch({ type: 'openModal', modal: { kind: 'giftCard' } });
  const activeGroup = sel.kind === 'group' ? sel.group.id : sel.kind === 'favorites' ? FAVORITES : sel.kind === 'keypad' ? KEYPAD : null;

  const grid = (items: { item: CatalogItem; dot?: string }[]) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${columns},1fr)`, gap: '7px' }}>
      {items.map(({ item, dot }) => (
        <Box key={item.n} sx={{ display: 'contents' }}>
          {renderTile(item, dot)}
        </Box>
      ))}
    </Box>
  );

  const catalogSection = (cat: string, dot: string | undefined, heading: boolean) => {
    if (cat === COMBOS_CATEGORY) return <ComboGrid key={cat} />;
    const d = CATALOG[cat];
    if (!d) return null;
    return (
      <Box key={cat} data-alt-subgroup-section={cat} sx={{ '&:not(:last-of-type)': { mb: 2.25 } }}>
        {heading && <Heading dot={dot} label={subgroupLabel(cat)} count={d.items.length} />}
        {grid(d.items.map((item) => ({ item, dot })))}
      </Box>
    );
  };

  let content: ReactNode;
  if (sel.kind === 'keypad') {
    content = <RegisterKeypad />;
  } else if (sel.kind === 'favorites') {
    const set = FAVORITES_BY_REGISTER[OPEN_REGISTER];
    const favs = favoriteItems(OPEN_REGISTER);
    content = (
      <>
        <Heading icon="star" dot={FAVORITES_COLOR} label="Favorites" count={favs.length} note={set.label} />
        {/* Two runs, so a row never mixes a 64px rate tile with a photo tile and stretches it. */}
        {[favs.filter((f) => !itemImage(f.item.n)), favs.filter((f) => itemImage(f.item.n))].map((run, i) =>
          run.length ? (
            <Box key={i} sx={{ '&:not(:last-of-type)': { mb: '7px' } }}>
              {grid(run.map(({ item, cat }) => ({ item, dot: itemDot(cat) })))}
            </Box>
          ) : null,
        )}
      </>
    );
  } else if (sel.kind === 'group') {
    const { group, subgroup } = sel;
    content = subgroup
      ? catalogSection(subgroup, group.color, subgroup !== COMBOS_CATEGORY)
      : group.subgroups.map((c) => catalogSection(c, group.color, true));
  } else {
    content = catalogSection(sel.category, undefined, true);
  }

  const showSubgroups = sel.kind === 'group' && sel.group.subgroups.length > 1;
  const body = (
    <Stack sx={{ flex: 1, minWidth: 0, minHeight: 0 }}>
      {showSubgroups && (
        <SubgroupBar group={sel.group} active={sel.subgroup} onPick={select} />
      )}
      <Box data-alt-items sx={{ flex: 1, overflowY: 'auto', p: '12px 18px 18px', minHeight: 0 }}>
        {content}
      </Box>
    </Stack>
  );

  return layout === 'pills' ? (
    <Stack data-alt-categories="pills" sx={{ flex: 1, minHeight: 0 }}>
      <GroupPills active={activeGroup} onPick={select} onGiftCard={openGiftCard} />
      {body}
    </Stack>
  ) : (
    <Stack data-alt-categories="rail" direction="row" sx={{ flex: 1, minHeight: 0 }}>
      {body}
      <GroupRail active={activeGroup} onPick={select} onGiftCard={openGiftCard} />
    </Stack>
  );
}

// ─── The switch ──────────────────────────────────────────────────────────────

/** "Categories: Side rail | Top pills", in the register's top bar. */
export function CategoryLayoutSwitch({ value, onChange }: { value: CategoryLayout; onChange: (l: CategoryLayout) => void }) {
  return (
    <Stack direction="row" alignItems="center" gap={0.75} data-alt-category-switch>
      <Typography sx={{ fontSize: 12, fontWeight: 600, color: md3.outline }}>Categories</Typography>
      <Stack
        direction="row"
        role="radiogroup"
        aria-label="Categories"
        sx={{ p: '3px', borderRadius: `${radius.xl}px`, bgcolor: md3.surfaceContainer, border: `1px solid ${md3.outlineVariant}` }}
      >
        {CATEGORY_LAYOUTS.map((l) => {
          const on = l.id === value;
          return (
            <ButtonBase
              key={l.id}
              role="radio"
              aria-checked={on}
              data-cats={l.id}
              onClick={() => onChange(l.id)}
              sx={{
                height: 30,
                px: 1.5,
                borderRadius: `${radius.xl}px`,
                fontSize: 12.5,
                fontWeight: on ? 800 : 600,
                color: on ? md3.onSurface : md3.onSurfaceVariant,
                bgcolor: on ? '#fff' : 'transparent',
                boxShadow: on ? '0 1px 2px rgba(0,0,0,.12)' : 'none',
                transition: 'all 100ms linear',
              }}
            >
              {l.label}
            </ButtonBase>
          );
        })}
      </Stack>
    </Stack>
  );
}

// ─── Groups: rail and pills ──────────────────────────────────────────────────

interface EntryProps {
  active: string | null;
  onPick: (key: string) => void;
  onGiftCard: () => void;
}

/** Favorites, the groups, and Gift card — the same entries in both layouts. */
function entries(): { key: string; label: string; icon: string; color: string; count: number; target: string }[] {
  return [
    { key: FAVORITES, label: 'Favorites', icon: 'star', color: FAVORITES_COLOR, count: favoriteItems(OPEN_REGISTER).length, target: FAVORITES },
    ...REGISTER_GROUPS.map((g) => ({
      key: g.id,
      label: g.id,
      icon: g.icon,
      color: g.color,
      count: groupCount(g, COMBOS.length),
      target: groupTarget(g),
    })),
  ];
}

/** A color dot, or Favorites' star in its color. */
function Mark({ entryKey, color, size = 10 }: { entryKey: string; color: string; size?: number }) {
  return entryKey === FAVORITES ? (
    <Icon name="star" size={size + 6} color={color} />
  ) : (
    <Box data-alt-dot={color} sx={{ width: size, height: size, borderRadius: 99, bgcolor: color, flexShrink: 0 }} />
  );
}

/** The side rail, on the right of the items (the order rail keeps the left). */
function GroupRail({ active, onPick, onGiftCard }: EntryProps) {
  const { wide } = useTabletFrameClass();
  return (
    <Stack
      component="nav"
      aria-label="Categories"
      data-alt-rail
      gap={0.5}
      sx={{
        width: wide ? 210 : 168,
        flexShrink: 0,
        p: 1,
        borderLeft: `1px solid ${md3.outlineVariant}`,
        bgcolor: md3.surface,
        overflowY: 'auto',
      }}
    >
      {entries().map((e) => {
        const on = e.key === active;
        return (
          <ButtonBase
            key={e.key}
            data-alt-group={e.key}
            aria-current={on ? 'true' : undefined}
            onClick={() => onPick(e.target)}
            sx={{
              minHeight: wide ? 60 : 52,
              px: 1.5,
              gap: 1.25,
              justifyContent: 'flex-start',
              borderRadius: `${radius.md}px`,
              bgcolor: on ? md3.primaryContainer : 'transparent',
              color: on ? md3.onPrimaryContainer : md3.onSurface,
              textAlign: 'left',
              transition: 'background-color 100ms linear',
              '&:hover': { bgcolor: on ? md3.primaryContainer : md3.surfaceContainer },
            }}
          >
            <Box sx={{ width: 16, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
              <Mark entryKey={e.key} color={e.color} size={wide ? 12 : 10} />
            </Box>
            <Typography sx={{ flex: 1, minWidth: 0, fontSize: wide ? 15 : 14, fontWeight: on ? 800 : 600, lineHeight: 1.2 }}>
              {e.label}
            </Typography>
            <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: md3.outline }}>{e.count}</Typography>
          </ButtonBase>
        );
      })}
      <Box sx={{ height: '1px', bgcolor: md3.outlineVariant, mx: 1, my: 0.75 }} />
      <ButtonBase
        data-alt-group={KEYPAD}
        data-alt-keypad-entry
        aria-current={active === KEYPAD ? 'true' : undefined}
        onClick={() => onPick(KEYPAD)}
        sx={{
          minHeight: wide ? 56 : 48,
          px: 1.5,
          gap: 1.25,
          justifyContent: 'flex-start',
          borderRadius: `${radius.md}px`,
          bgcolor: active === KEYPAD ? md3.primaryContainer : 'transparent',
          color: active === KEYPAD ? md3.onPrimaryContainer : md3.onSurface,
          fontSize: wide ? 15 : 14,
          fontWeight: active === KEYPAD ? 800 : 600,
          '&:hover': { bgcolor: active === KEYPAD ? md3.primaryContainer : md3.surfaceContainer },
        }}
      >
        <Icon name="dialpad" size={18} color={active === KEYPAD ? md3.primary : md3.onSurfaceVariant} />
        Keypad
      </ButtonBase>
      <ButtonBase
        data-alt-gift-card
        onClick={onGiftCard}
        sx={{
          minHeight: wide ? 56 : 48,
          px: 1.5,
          gap: 1.25,
          justifyContent: 'flex-start',
          borderRadius: `${radius.md}px`,
          color: md3.onSurfaceVariant,
          fontSize: wide ? 15 : 14,
          fontWeight: 600,
          '&:hover': { bgcolor: md3.surfaceContainer },
        }}
      >
        <Icon name="redeem" size={18} color={md3.outline} />
        Gift card
      </ButtonBase>
    </Stack>
  );
}

/** The groups as pills across the top, under search. */
function GroupPills({ active, onPick, onGiftCard }: EntryProps) {
  const { wide } = useTabletFrameClass();
  return (
    <Stack
      component="nav"
      aria-label="Categories"
      data-alt-pills
      direction="row"
      alignItems="center"
      gap={0.75}
      sx={{ px: '18px', pb: 1.25, flexShrink: 0, flexWrap: 'wrap', borderBottom: `1px solid ${md3.outlineVariant}` }}
    >
      {entries().map((e) => {
        const on = e.key === active;
        return (
          <ButtonBase
            key={e.key}
            data-alt-group={e.key}
            aria-current={on ? 'true' : undefined}
            onClick={() => onPick(e.target)}
            sx={{
              height: wide ? 48 : 44,
              px: wide ? 2 : 1.5,
              gap: 0.875,
              borderRadius: `${radius.xl}px`,
              border: `1.5px solid ${on ? md3.primary : md3.outlineVariant}`,
              bgcolor: on ? md3.primaryContainer : '#fff',
              color: on ? md3.onPrimaryContainer : md3.onSurface,
              fontSize: wide ? 15 : 13.5,
              fontWeight: on ? 800 : 600,
              whiteSpace: 'nowrap',
              transition: 'all 100ms linear',
            }}
          >
            <Mark entryKey={e.key} color={e.color} />
            {e.label}
          </ButtonBase>
        );
      })}
      <ButtonBase
        data-alt-group={KEYPAD}
        data-alt-keypad-entry
        aria-current={active === KEYPAD ? 'true' : undefined}
        onClick={() => onPick(KEYPAD)}
        sx={{
          height: wide ? 48 : 44,
          px: wide ? 2 : 1.5,
          gap: 0.75,
          ml: 'auto',
          borderRadius: `${radius.xl}px`,
          border: `1.5px solid ${active === KEYPAD ? md3.primary : md3.outlineVariant}`,
          bgcolor: active === KEYPAD ? md3.primaryContainer : '#fff',
          color: active === KEYPAD ? md3.onPrimaryContainer : md3.onSurface,
          fontSize: wide ? 15 : 13.5,
          fontWeight: active === KEYPAD ? 800 : 600,
          whiteSpace: 'nowrap',
          transition: 'all 100ms linear',
        }}
      >
        <Icon name="dialpad" size={17} color={active === KEYPAD ? md3.primary : md3.onSurfaceVariant} />
        Keypad
      </ButtonBase>
      <ButtonBase
        data-alt-gift-card
        onClick={onGiftCard}
        sx={{
          height: wide ? 48 : 44,
          px: wide ? 2 : 1.5,
          gap: 0.75,
          borderRadius: `${radius.xl}px`,
          border: `1.5px dashed ${md3.outlineVariant}`,
          color: md3.onSurfaceVariant,
          fontSize: wide ? 15 : 13.5,
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}
      >
        <Icon name="redeem" size={17} color={md3.outline} />
        Gift card
      </ButtonBase>
    </Stack>
  );
}

// ─── Subgroups ───────────────────────────────────────────────────────────────

/** The open group's subgroups as chips above its items: All, then each product category. */
function SubgroupBar({ group, active, onPick }: { group: RegisterGroup; active: string | null; onPick: (key: string) => void }) {
  const chips = [
    { key: group.id, label: `All ${group.id.toLowerCase()}`, count: groupCount(group, COMBOS.length), on: active == null },
    ...group.subgroups.map((c) => ({
      key: c,
      label: subgroupLabel(c),
      count: c === COMBOS_CATEGORY ? COMBOS.length : (CATALOG[c]?.items.length ?? 0),
      on: active === c,
    })),
  ];
  return (
    <Stack
      data-alt-subgroups={group.id}
      direction="row"
      alignItems="center"
      gap={0.75}
      sx={{ px: '18px', pt: 1.25, flexShrink: 0, flexWrap: 'wrap' }}
    >
      <Box sx={{ width: 10, height: 10, borderRadius: 99, bgcolor: group.color, mr: 0.5, flexShrink: 0 }} />
      {chips.map((c) => (
        <ButtonBase
          key={c.key}
          data-alt-subgroup={c.key}
          aria-pressed={c.on}
          onClick={() => onPick(c.key)}
          sx={{
            height: 40,
            px: 1.5,
            gap: 0.75,
            borderRadius: `${radius.xl}px`,
            border: `1.5px solid ${c.on ? md3.scrim : md3.outlineVariant}`,
            bgcolor: c.on ? md3.scrim : '#fff',
            color: c.on ? '#fff' : md3.onSurfaceVariant,
            fontSize: 13,
            fontWeight: c.on ? 700 : 600,
            whiteSpace: 'nowrap',
            transition: 'all 100ms linear',
          }}
        >
          {c.label}
          <Box component="span" sx={{ fontWeight: 500, opacity: 0.65 }}>
            {c.count}
          </Box>
        </ButtonBase>
      ))}
    </Stack>
  );
}

/** A heading over a run of tiles: the dot (or star), the name, the count. */
function Heading({ dot, icon, label, count, note }: { dot?: string; icon?: string; label: string; count: number; note?: string }) {
  return (
    <SectionLabel rule sx={{ mb: 1, color: md3.onSurfaceVariant }}>
      {icon ? (
        <Icon name={icon} size={15} color={dot} />
      ) : (
        dot && <Box component="span" sx={{ width: 8, height: 8, borderRadius: 99, bgcolor: dot, flexShrink: 0 }} />
      )}
      {label}
      <Box component="span" sx={{ fontWeight: 400, opacity: 0.7, fontSize: 9, textTransform: 'none', letterSpacing: 0 }}>
        {count} items{note ? `, ${note}` : ''}
      </Box>
    </SectionLabel>
  );
}
