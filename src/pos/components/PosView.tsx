import { useMemo, useState } from 'react';
import { Box, ButtonBase, InputBase, Paper, Popper, Typography } from '@mui/material';
import { elevation, grid, md3, radius } from '../../theme/tokens';
import {
  ALL_ITEMS,
  CATALOG,
  CATEGORY_ICONS,
  CAT_ROWS,
  CHECK_IN_ITEMS,
  MEMBER_ITEM_TYPES,
} from '../data/catalog';
import { LESSON_LINE_MINUTES } from '../data/credits';
import { itemImage } from '../data/item-images';
import * as cart from '../logic/cart';
import { usePos } from '../state/PosProvider';
import { venue } from '../data/venues';
import type { CatalogItem } from '../types';
import { EmptyState, Icon, SectionLabel } from './primitives';
import { Stack } from './Stack';
import { useStartWalkIn } from './use-start-walk-in';
import { useAlt, useV1V2 } from '../edition';
import { useTabletFrameClass, useTileColumns } from '../device-context';
import { COMBOS_CATEGORY } from '../data/combos';
import { ComboGrid, RegisterCategoryRow } from './RegisterExtras';
import { CategoryButton } from './CategoryButton';
import { isStocked } from '../data/stock';
import { stockBadge, stockLevel } from '../logic/stock-levels';
import { CategoryLayoutSwitch, RegisterCategories } from '../alt/register/RegisterCategories';
import { useCategoryLayout } from '../alt/register/category-layout';

/**
 * The POS catalog: search, colored category buttons, and the item grid.
 *
 * Categories are the primary navigation and they're colour-coded rather than
 * labelled by icon, because staff learn the grid by position and hue. Each
 * category's items inherit a 13%-alpha wash of that colour, so the grid stays
 * visually tied to the button that opened it.
 */
export function PosView() {
  const { state, dispatch, toast } = usePos();
  const holesLock = cart.cartHolesLock(state.cart);
  const hasCheckIn = state.cart.some((i) => i.isCheckIn);
  const walkIn = useStartWalkIn();
  const v1v2 = useV1V2();
  // Alt (Dec 17): categories always on screen, as a side rail or top pills (`../alt/register`).
  const alt = useAlt();
  const [catsLayout, setCatsLayout] = useCategoryLayout();

  /**
   * Route an item tap.
   *
   * Two kinds need interception before they can be priced: modifiers must target a
   * specific player, and member rates need a validated CRM lookup first.
   */
  const handleAdd = (item: CatalogItem) => {
    if (cart.isModifierItem(item.n)) {
      const itemIdx = state.cart.findIndex((i) => i.isCheckIn);
      if (itemIdx === -1) return toast('Add a round before applying a modifier');
      return dispatch({
        type: 'openModal',
        modal: { kind: 'playerModifier', itemIdx, playerIdx: 0 },
      });
    }
    if (MEMBER_ITEM_TYPES[item.n]) {
      return dispatch({
        type: 'openModal',
        modal: {
          kind: 'memberLookup',
          itemName: item.n,
          requiredType: MEMBER_ITEM_TYPES[item.n],
        },
      });
    }
    // Weston Edits: a round rung with nothing on the order is a walk-in — it goes to the
    // tee sheet as a reservation at that rate, not onto the order as a line.
    if (walkIn.routes && cart.isCheckInItem(item.n)) return void walkIn.start({ rate: { name: item.n, price: item.p } });
    // V1 → V2 (Nov 26): a lesson is rung up with its instructor, whose credits pay for it.
    if (state.buckCheckout && LESSON_LINE_MINUTES[item.n] != null) {
      return dispatch({ type: 'openModal', modal: { kind: 'pickInstructor', name: item.n, price: item.p } });
    }
    dispatch({ type: 'addItem', name: item.n, price: item.p });
    toast(`Added: ${item.n}`);
  };

  const { wide } = useTabletFrameClass();
  const categoryButton = (catName: string) => {
    const d = CATALOG[catName];
    const active = state.currentCategory === catName;
    return (
      <CategoryButton
        key={catName}
        label={catName}
        icon={CATEGORY_ICONS[catName] ?? 'sell'}
        color={d.color}
        tc={d.tc}
        active={active}
        onClick={() => dispatch({ type: 'setCategory', category: active ? null : catName })}
      />
    );
  };

  // Alt: the register's own tile, white with the group's color as a dot instead of a wash.
  const altTile = (item: CatalogItem, dot?: string) => {
    const locked = isHoleLocked(item.n, holesLock);
    return (
      <ItemTile
        key={item.n}
        item={item}
        image={itemImage(item.n)}
        bg={locked ? md3.surfaceContainer : '#fff'}
        border={md3.outlineVariant}
        isModifier={false}
        disabled={locked}
        onClick={() => handleAdd(item)}
        stockQty={isStocked(item.n) ? (state.stock[item.n] ?? 0) : undefined}
        dot={locked ? undefined : dot}
      />
    );
  };

  if (alt) {
    return (
      <Stack sx={{ flex: 1, minWidth: 0, height: '100%' }}>
        <PosTopBar layoutSwitch={<CategoryLayoutSwitch value={catsLayout} onChange={setCatsLayout} />} />
        <SearchRow onPick={handleAdd} stock={state.stock} />
        <RegisterCategories layout={catsLayout} renderTile={altTile} />
      </Stack>
    );
  }

  return (
    <Stack sx={{ flex: 1, minWidth: 0, height: '100%' }}>
      <PosTopBar />
      <SearchRow onPick={handleAdd} stock={v1v2 ? state.stock : undefined} />

      {/* ── Category buttons ── */}
      <Box
        sx={{
          p: '10px 18px 8px',
          bgcolor: md3.surface,
          flexShrink: 0,
          borderBottom: `1px solid ${md3.outlineVariant}`,
        }}
      >
        {wide ? (
          // The large display: the same buttons in the same order, six to a row instead of
          // five — two rows rather than three, and buttons that stay button-sized instead of
          // stretching to 300px. The rows' order is what staff learn, so it is kept; only the
          // wrap point moves.
          <Box data-category-grid="wide" sx={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: '5px 7px' }}>
            {CAT_ROWS.flatMap((row) => row.slice(0, 5)).map(categoryButton)}
            {v1v2 && <RegisterCategoryRow inline />}
          </Box>
        ) : (
          <>
            {CAT_ROWS.map((row, ri) => (
              <Box
                key={ri}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.min(row.length, 5)},1fr)`,
                  gap: '7px',
                  mb: ri === CAT_ROWS.length - 1 ? 0 : '5px',
                }}
              >
                {row.slice(0, 5).map(categoryButton)}
                {/* Keep the 5-column rhythm when a row is short. */}
                {row.length < 5 &&
                  ri === 0 &&
                  Array.from({ length: 5 - row.length }, (_, i) => <Box key={`pad${i}`} />)}
              </Box>
            ))}
            {/* V1 → V2: Combos and Gift card, a row of their own so the catalog's rows don't move. */}
            {v1v2 && <RegisterCategoryRow />}
          </>
        )}
      </Box>

      {/* ── Item grid ── */}
      <Box sx={{ flex: 1, overflowY: 'auto', p: '12px 18px 18px', minHeight: 0 }}>
        {!state.currentCategory ? (
          <EmptyState icon="sports_golf" label="Select a category" />
        ) : v1v2 && state.currentCategory === COMBOS_CATEGORY ? (
          <ComboGrid />
        ) : (
          <ItemGrid
            categoryName={state.currentCategory}
            holesLock={holesLock}
            hasCheckIn={hasCheckIn}
            onAdd={handleAdd}
            // V1 → V2, Wave 3: live stock, so a tile can say it is running out.
            stock={v1v2 ? state.stock : undefined}
          />
        )}
      </Box>
    </Stack>
  );
}

// ─── Top bar ────────────────────────────────────────────────────────────────

/**
 * Registers label on the left, view switch and open-item on the right. Alt adds the categories
 * layout switch (`layoutSwitch`) before them.
 */
function PosTopBar({ layoutSwitch }: { layoutSwitch?: React.ReactNode } = {}) {
  const { state, dispatch } = usePos();
  const v1v2 = useV1V2();
  return (
    <Stack
      direction="row"
      alignItems="center"
      sx={{
        px: 1.75,
        height: grid.topbarH,
        borderBottom: `1px solid ${md3.outlineVariant}`,
        bgcolor: '#fff',
        flexShrink: 0,
      }}
    >
      {/* Names the club, which is the only visible difference between the three
          published prototypes when the register is empty. */}
      <Typography sx={{ fontSize: 14, fontWeight: 700, flex: 1 }}>
        {/* V1 → V2: the club, then this register as Settings names it. */}
        {v1v2 ? `${venue(state.venueId).name.split(' · ')[0]} · ${state.terminalSettings.hardware.name}` : venue(state.venueId).name}
      </Typography>
      <Stack direction="row" alignItems="center" gap={0.75}>
        {layoutSwitch && <Box sx={{ mr: 1 }}>{layoutSwitch}</Box>}
        <SwitchButton
          icon="add_circle"
          onClick={() => dispatch({ type: 'openModal', modal: { kind: 'openItem' } })}
        >
          Open item
        </SwitchButton>
        <SwitchButton
          primary
          icon="golf_course"
          onClick={() => dispatch({ type: 'setView', view: 'tee' })}
        >
          Tee sheet
        </SwitchButton>
      </Stack>
    </Stack>
  );
}

/** The pill button used in both top bars. `primary` gives it the dark fill. */
export function SwitchButton({
  children,
  icon,
  primary,
  onClick,
}: {
  children: React.ReactNode;
  icon?: string;
  primary?: boolean;
  onClick?: () => void;
}) {
  return (
    <ButtonBase
      onClick={onClick}
      sx={{
        gap: 0.75,
        px: 1.75,
        py: 0.875,
        borderRadius: `${radius.xl}px`,
        border: `1.5px solid ${primary ? md3.scrim : md3.outlineVariant}`,
        bgcolor: primary ? md3.scrim : 'transparent',
        color: primary ? '#fff' : md3.onSurfaceVariant,
        fontSize: 13,
        fontWeight: 600,
        whiteSpace: 'nowrap',
        transition: 'all .13s',
        '&:hover': { bgcolor: primary ? '#2d302d' : md3.surfaceContainer },
      }}
    >
      {icon && <Icon name={icon} size={16} />}
      {children}
    </ButtonBase>
  );
}

// ─── Search ─────────────────────────────────────────────────────────────────

/** Type-ahead across the whole catalog; the top eight matches are offered. */
function SearchRow({ onPick, stock }: { onPick: (item: CatalogItem) => void; stock?: Record<string, number> }) {
  const [query, setQuery] = useState('');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return ALL_ITEMS.filter((i) => i.n.toLowerCase().includes(q)).slice(0, 8);
  }, [query]);

  return (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ p: '10px 18px', flexShrink: 0 }}>
      <Box ref={setAnchor} sx={{ flex: 1, position: 'relative' }}>
        <Icon
          name="search"
          size={20}
          color={md3.outline}
          sx={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)' }}
        />
        <InputBase
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search items…"
          sx={{
            width: '100%',
            pl: '42px',
            pr: 1.75,
            py: '11px',
            borderRadius: `${radius.xl}px`,
            border: `1.5px solid ${md3.outlineVariant}`,
            bgcolor: md3.surfaceContainer,
            fontSize: 14,
            transition: 'all .13s',
            '&.Mui-focused': {
              borderColor: md3.primary,
              bgcolor: '#fff',
              boxShadow: `0 0 0 3px rgba(23,163,74,.1)`,
            },
          }}
        />
        <Popper
          open={results.length > 0}
          anchorEl={anchor}
          placement="bottom-start"
          sx={{ zIndex: 100, width: anchor?.clientWidth }}
        >
          <Paper
            sx={{
              mt: '3px',
              border: `1.5px solid ${md3.outlineVariant}`,
              borderRadius: `${radius.md}px`,
              boxShadow: elevation.e3,
              overflow: 'hidden',
            }}
          >
            {results.map((item) => (
              <Stack
                key={`${item.cat}-${item.n}`}
                direction="row"
                alignItems="center"
                gap={1.25}
                onClick={() => {
                  onPick(item);
                  setQuery('');
                }}
                sx={{
                  p: '11px 14px',
                  cursor: 'pointer',
                  fontSize: 13,
                  borderBottom: `1px solid ${md3.surfaceContainer}`,
                  '&:last-of-type': { borderBottom: 'none' },
                  '&:hover': { bgcolor: md3.surfaceContainer },
                }}
              >
                <Box sx={{ flex: 1 }}>{item.n}</Box>
                {/* V1 → V2: the same low-stock badge the tile carries. */}
                {stock && isStocked(item.n) && <StockBadge qty={stock[item.n] ?? 0} />}
                <Typography sx={{ fontSize: 10, color: md3.outline }}>{item.cat}</Typography>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: md3.primary }}>
                  {cart.money(item.p)}
                </Typography>
              </Stack>
            ))}
          </Paper>
        </Popper>
      </Box>
    </Stack>
  );
}

// ─── Stock badge ────────────────────────────────────────────────────────────

/**
 * "3 left" or "Out" for a stocked item that is running low (V1 → V2, Wave 3) — nothing while there
 * is plenty. One badge for the tiles and the search results, so both say the same thing.
 */
function StockBadge({ qty, sx }: { qty: number; sx?: object }) {
  const badge = stockBadge(qty);
  if (!badge) return null;
  return (
    <Box
      component="span"
      data-stock-badge={stockLevel(qty)}
      sx={{
        px: 0.75,
        py: '2px',
        borderRadius: `${radius.xl}px`,
        fontSize: 9.5,
        fontWeight: 800,
        letterSpacing: '.3px',
        textTransform: 'none',
        whiteSpace: 'nowrap',
        bgcolor: qty <= 0 ? md3.error : '#fef3c7',
        color: qty <= 0 ? '#fff' : '#92400e',
        border: qty <= 0 ? 'none' : '1px solid #fcd34d',
        ...sx,
      }}
    >
      {badge}
    </Box>
  );
}

// ─── Item grid ──────────────────────────────────────────────────────────────

/** `#rrggbb` → `rgba(r,g,b,a)`, so a category colour can wash its item tiles. */
export function hexRgba(hex: string, a: number): string {
  let h = hex.replace('#', '');
  if (h.length === 3)
    h = h
      .split('')
      .map((c) => c + c)
      .join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/**
 * A round already on the order locks the hole count, so mixed 9/18 rates on one tee time are
 * impossible rather than merely discouraged.
 */
function isHoleLocked(name: string, holesLock: '9H' | '18H' | null): boolean {
  if (!holesLock || !CHECK_IN_ITEMS.has(name)) return false;
  if (holesLock === '9H' && name.includes('18')) return true;
  if (holesLock === '18H' && name.includes('9')) return true;
  return false;
}

function ItemGrid({
  categoryName,
  holesLock,
  hasCheckIn,
  onAdd,
  stock,
}: {
  categoryName: string;
  holesLock: '9H' | '18H' | null;
  hasCheckIn: boolean;
  onAdd: (item: CatalogItem) => void;
  /** V1 → V2 only: the shelf, for the low-stock badge. Absent in the other editions. */
  stock?: Record<string, number>;
}) {
  // Five to a row; seven on the large display, where five would stretch each tile to 300px.
  const columns = useTileColumns(5, 7);
  const d = CATALOG[categoryName];
  if (!d) return null;

  const bg = hexRgba(d.color, 0.13);
  const border = hexRgba(d.color, 0.3);
  // Near-black categories would render their label invisibly, so they keep the
  // literal colour rather than a derived tint.
  const labelColor = d.color === md3.scrim ? md3.scrim : d.color;

  return (
    <>
      <SectionLabel color={labelColor} rule sx={{ mb: 1 }}>
        {categoryName}
        <Box component="span" sx={{ fontWeight: 400, opacity: 0.6, fontSize: 9, textTransform: 'none', letterSpacing: 0 }}>
          {d.items.length} items
        </Box>
      </SectionLabel>

      <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${columns},1fr)`, gap: '7px' }}>
        {d.items.map((item) => {
          // A round already on the order locks the hole count, so mixed 9/18
          // rates on one tee time are impossible rather than merely discouraged.
          let locked = false;
          if (holesLock && CHECK_IN_ITEMS.has(item.n)) {
            const is18 = item.n.includes('18');
            const is9 = item.n.includes('9');
            if (holesLock === '9H' && is18) locked = true;
            if (holesLock === '18H' && is9) locked = true;
          }
          // Modifiers are meaningless without a round to attach them to.
          const dimmed = d.isModifier ? !hasCheckIn : locked;

          return (
            <ItemTile
              key={item.n}
              item={item}
              image={itemImage(item.n)}
              bg={dimmed && locked ? md3.surfaceContainer : bg}
              border={dimmed && locked ? md3.outlineVariant : border}
              isModifier={Boolean(d.isModifier)}
              disabled={dimmed}
              onClick={() => onAdd(item)}
              stockQty={stock && isStocked(item.n) ? (stock[item.n] ?? 0) : undefined}
            />
          );
        })}
      </Box>
    </>
  );
}

/**
 * One sellable tile.
 *
 * Two shapes, decided by whether the item has a photo:
 *
 *  - **With a photo** — a 1:1 image panel above the name and price. Physical goods get sold
 *    by sight, and a wall of near-identical ball-box names is genuinely hard to pick from.
 *  - **Without** — the original compact text tile. Rates, modifiers, memberships, services
 *    and promotions have nothing to photograph, so a blank image panel would read as missing
 *    content rather than as a deliberate treatment.
 *
 * The photo sits on white inside the tile rather than on the category tint, because the
 * source shots are cut out on white and a tinted backing would show as a grey halo.
 */
function ItemTile({
  item,
  image,
  bg,
  border,
  isModifier,
  disabled,
  onClick,
  stockQty,
  dot,
}: {
  item: CatalogItem;
  image?: string;
  bg: string;
  border: string;
  isModifier: boolean;
  disabled: boolean;
  onClick: () => void;
  /**
   * V1 → V2, Wave 3: how many are on the shelf, for a stocked item. The tile badges "3 left" or
   * "Out" at `LOW_STOCK` and below and says nothing otherwise. An item that is out still sells —
   * v1 had no stock at all and never blocked a sale, and the count may simply be behind the shelf.
   */
  stockQty?: number;
  /** Alt (Dec 17): the item's group color, as a dot in the tile's corner. */
  dot?: string;
}) {
  const badge = stockQty == null ? null : stockBadge(stockQty);
  const priceLabel = item.isDiscount
    ? cart.creditMoney(item.p)
    : item.isOverride || item.p === 0
      ? 'Free'
      : cart.money(item.p);
  const priceColor = item.p < 0 || item.isDiscount ? '#c0392b' : item.p === 0 ? md3.outline : 'inherit';

  return (
    <ButtonBase
      disabled={disabled}
      onClick={onClick}
      sx={{
        position: 'relative',
        minHeight: 64,
        pt: image ? 0 : isModifier ? '28px' : '10px',
        pb: image ? '8px' : '10px',
        px: image ? 0 : 1,
        borderRadius: `${radius.md}px`,
        border: `1.5px solid ${border}`,
        bgcolor: bg,
        boxShadow: elevation.e1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: image ? 'flex-start' : 'center',
        gap: 0.5,
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: '.4px',
        textTransform: 'uppercase',
        color: md3.onSurface,
        textAlign: 'center',
        lineHeight: 1.3,
        overflow: 'hidden',
        transition: 'all .12s',
        '&:hover': { transform: 'translateY(-1px)', filter: 'brightness(.94)' },
        '&.Mui-disabled': { opacity: disabled ? 0.4 : 1, color: md3.outline },
      }}
    >
      {image && (
        <Box
          sx={{
            width: '100%',
            aspectRatio: '1 / 1',
            bgcolor: '#fff',
            borderBottom: `1px solid ${border}`,
            // The image is positioned rather than flowed. An in-flow <img> contributes its
            // intrinsic height to the box, which overrides `aspect-ratio` — a portrait
            // product (a ball sleeve, a bottle) then made its panel taller than the square
            // and broke the row's rhythm. Taking it out of flow means the panel's height
            // comes only from the aspect ratio, whatever shape the photo is.
            position: 'relative',
            flexShrink: 0,
          }}
        >
          <Box
            component="img"
            src={image}
            alt=""
            loading="lazy"
            // `contain` so a tall sleeve and a wide box both show whole rather than being
            // cropped; the padding keeps either off the panel's edges.
            sx={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              p: 0.75,
              boxSizing: 'border-box',
            }}
          />
        </Box>
      )}
      {badge && <StockBadge qty={stockQty!} sx={{ position: 'absolute', top: 5, right: 5, zIndex: 1 }} />}
      {dot && (
        <Box
          component="span"
          data-tile-dot={dot}
          sx={{
            position: 'absolute',
            top: 7,
            left: 7,
            zIndex: 1,
            width: 10,
            height: 10,
            borderRadius: 99,
            bgcolor: dot,
            boxShadow: '0 0 0 2px #fff',
          }}
        />
      )}
      {isModifier && item.tag && (
        <Box
          component="span"
          sx={{
            position: 'absolute',
            top: 7,
            left: '50%',
            transform: 'translateX(-50%)',
            whiteSpace: 'nowrap',
            px: 1,
            py: '2px',
            borderRadius: '3px',
            fontSize: 9,
            fontWeight: 800,
            letterSpacing: '.5px',
            bgcolor: item.tagColor,
            color: '#fff',
          }}
        >
          {item.tag}
        </Box>
      )}
      <Box
        component="span"
        sx={{
          fontSize: isModifier ? 11 : 10,
          fontWeight: isModifier ? 600 : 700,
          px: image ? 0.75 : 0,
          pt: image ? 0.75 : 0,
          // Reserve three lines on image tiles. Names run from "Water" to "Callaway Chrome
          // Soft Sleeve", and letting the label height vary made a row with one long name
          // taller than its neighbours — the grid stretches every tile in a row to the
          // tallest. Three lines is what the longest names need; clamping to two instead
          // would truncate exactly the words that distinguish a sleeve from a box.
          ...(image && {
            minHeight: '32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }),
        }}
      >
        {item.n}
      </Box>
      <Box component="span" sx={{ fontSize: 10, fontWeight: 500, opacity: 0.72, color: priceColor }}>
        {priceLabel}
      </Box>
    </ButtonBase>
  );
}
