import { useEffect, useMemo, useState } from 'react';
import { Box, Button, ButtonBase, IconButton, InputBase, Snackbar, ThemeProvider, Typography } from '@mui/material';
import { mobileTheme } from '../../../../theme/mobile-theme';
import { md3, mobile, radius } from '../../../../theme/tokens';
import { money } from '../../../../pos/logic/cart';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { CURRENT_EDITION, EditionProvider } from '../../../../pos/edition';
import { PosProvider, usePos } from '../../../../pos/state/PosProvider';
import { pricingOf } from '../../../../pos/state/checkout';
import { BottomSheet, MobileFrame, MobileScreen, NavigationBar, TopAppBar } from '../../../../pos/mobile/chrome';
import { MobileNavProvider, TABS, createNavState, useMobileNav } from '../../../../pos/mobile/navigation';
import { orderLines, orderMoney } from '../../../../pos/mobile/screens/register/parts';
import { CustomItemPad, type CustomLine } from './CustomItemPad';
import { Chip, RegisterTile } from './RegisterParts';
import { LIBRARY, PAGE_LIBRARY, PRODUCT_CATEGORIES, findItem, sentence, type ColorMode, type LayoutPage } from './layout-data';

/**
 * **D · Handheld terminal** (Justin's proposal, Reviews › Dec 15).
 *
 * The register's custom pages, honored on the handheld. The phone app's own scaffolding (top app bar,
 * navigation bar, bottom sheet) with three ways to ring a sale across the top:
 *
 * - **Pages**: the same pages the counter register uses, in the same order. A phone is three tiles
 *   wide, so a page is read row by row from the register's 5 × 4 grid and its empty slots close up.
 *   Pages are set up on the register (or in the back office); the handheld follows them.
 * - **Library**: search, or browse the product categories down to an item.
 * - **Keypad**: a custom item keyed in, with a name and the category it reports under.
 *
 * **Review sale** opens the current sale as a sheet. Tap a line to change its quantity; removing it
 * takes two taps (Remove item, then Confirm remove), because a thumb on a moving cart slips.
 */
export type HandheldTab = 'pages' | 'library' | 'keypad';

export interface HandheldRegisterProps {
  pages?: LayoutPage[];
  registerName?: string;
  colorMode?: ColorMode;
  /** Show the Library tab. */
  library?: boolean;
  /** Show the Keypad tab. */
  keypad?: boolean;
  startTab?: HandheldTab;
  /** Open the current sale on load. */
  startInReview?: boolean;
  order?: { name: string; price: number; qty: number }[];
}

export function HandheldRegister(props: HandheldRegisterProps) {
  return (
    <ThemeProvider theme={mobileTheme}>
      <EditionProvider edition={CURRENT_EDITION.mobile}>
        <PosProvider initialState={{ venueId: 'eighteen', view: 'pos', cart: props.order ?? [] }}>
          <MobileNavProvider initial={createNavState('register')}>
            <MobileFrame>
              <Shell {...props} />
            </MobileFrame>
          </MobileNavProvider>
        </PosProvider>
      </EditionProvider>
    </ThemeProvider>
  );
}

function Shell(props: HandheldRegisterProps) {
  const nav = useMobileNav();
  const { state } = usePos();
  const lines = orderLines(state.cart).length;
  return (
    <Box data-handheld-register sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ flex: 1, minHeight: 0 }}>{nav.tab === 'register' ? <Register {...props} /> : <OtherTab />}</Box>
      <NavigationBar badges={{ register: lines }} />
    </Box>
  );
}

/** Every other destination is today's phone app, which this prototype doesn't repeat. */
function OtherTab() {
  const nav = useMobileNav();
  const label = TABS.find((t) => t.id === nav.tab)?.label ?? 'This tab';
  return (
    <MobileScreen topBar={<TopAppBar title={label} leading="none" />}>
      <Stack alignItems="center" gap={1.5} sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="body2" sx={{ color: md3.onSurfaceVariant }}>
          {label} is today’s phone app. This prototype only changes the Register.
        </Typography>
        <Button variant="outlined" onClick={() => nav.selectTab('register')}>
          Back to Register
        </Button>
      </Stack>
    </MobileScreen>
  );
}

function Register({
  pages = PAGE_LIBRARY.slice(0, 4),
  registerName = 'Pro shop handheld',
  colorMode = 'dot',
  library = true,
  keypad = true,
  startTab = 'pages',
  startInReview = false,
}: HandheldRegisterProps) {
  const { state, dispatch } = usePos();
  const [tab, setTab] = useState<HandheldTab>(startTab);
  const [pageId, setPageId] = useState(pages[0]?.id);
  const [review, setReview] = useState(startInReview);
  const [toast, setToast] = useState<string | null>(null);
  const page = pages.find((p) => p.id === pageId) ?? pages[0];
  const tabs = (['pages', 'library', 'keypad'] as HandheldTab[]).filter((t) => (t === 'library' ? library : t === 'keypad' ? keypad : pages.length > 0));
  const counts = useMemo(() => Object.fromEntries(state.cart.map((l) => [l.name, l.qty])), [state.cart]);
  const lines = orderLines(state.cart);
  const m = orderMoney(state.cart, pricingOf(state));
  const itemCount = lines.reduce((n, l) => n + l.qty, 0);

  const ring = (name: string) => {
    if (name === 'Open item') return void setTab('keypad');
    const it = findItem(name);
    if (!it || it.action) return void setToast(`${name} works as it does on the register today.`);
    dispatch({ type: 'addItem', name: it.name, price: it.price ?? 0 });
  };
  const addCustom = (l: CustomLine) => {
    dispatch({ type: 'addRawItem', item: { name: l.name, price: l.price, qty: 1 } });
    setToast(`${l.name} · ${money(l.price)} added`);
  };

  return (
    <MobileScreen
      topBar={
        <TopAppBar title="Register" subtitle={registerName} leading="none">
          {tabs.length > 1 && <Segmented tabs={tabs} value={tab} onChange={setTab} />}
        </TopAppBar>
      }
      bottomBar={
        <Box sx={{ px: 2, py: 1.25, bgcolor: md3.surface, borderTop: `1px solid ${md3.outlineVariant}` }}>
          <ButtonBase
            data-review-sale
            disabled={!lines.length}
            onClick={() => setReview(true)}
            sx={{ width: '100%', height: 52, borderRadius: 99, bgcolor: lines.length ? md3.primary : md3.surfaceContainer, color: lines.length ? '#fff' : md3.onSurfaceVariant, flexDirection: 'column', lineHeight: 1.15 }}
          >
            <Typography sx={{ fontSize: 15, fontWeight: 800, color: 'inherit' }}>{lines.length ? 'Review sale' : 'No items yet'}</Typography>
            {lines.length > 0 && (
              <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: 'inherit', opacity: 0.9 }}>
                {itemCount} {itemCount === 1 ? 'item' : 'items'} · {money(m.total)}
              </Typography>
            )}
          </ButtonBase>
        </Box>
      }
    >
      {tab === 'pages' && page && (
        <PagesTab pages={pages} page={page} onPage={setPageId} colorMode={colorMode} counts={counts} onRing={ring} />
      )}
      {tab === 'library' && <LibraryTab counts={counts} onRing={ring} />}
      {tab === 'keypad' && (
        <Box sx={{ px: 2, pt: 0.5, pb: 1.5 }}>
          <CustomItemPad size="phone" addLabel="Add to sale" onAdd={addCustom} />
        </Box>
      )}

      <ReviewSheet open={review} onClose={() => setReview(false)} onCharge={() => {
        setReview(false);
        setToast('Charge goes on to today’s handheld checkout: tip, then the card reader.');
      }} />
      <Snackbar
        open={Boolean(toast)}
        message={toast ?? ''}
        autoHideDuration={2200}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{ position: 'absolute', bottom: 88 }}
      />
    </MobileScreen>
  );
}

/** MD3 segmented buttons: Pages · Library · Keypad. */
function Segmented({ tabs, value, onChange }: { tabs: HandheldTab[]; value: HandheldTab; onChange: (t: HandheldTab) => void }) {
  const label: Record<HandheldTab, string> = { pages: 'Pages', library: 'Library', keypad: 'Keypad' };
  return (
    <Stack direction="row" role="tablist" sx={{ mx: 2, mb: 1.5, height: 40, borderRadius: 99, border: `1px solid ${md3.outline}`, overflow: 'hidden' }}>
      {tabs.map((t, i) => {
        const on = t === value;
        return (
          <ButtonBase
            key={t}
            role="tab"
            aria-selected={on}
            data-handheld-tab={t}
            onClick={() => onChange(t)}
            sx={{ flex: 1, gap: 0.5, fontSize: 14, fontWeight: 700, borderLeft: i ? `1px solid ${md3.outline}` : 'none', bgcolor: on ? mobile.secondaryContainer : 'transparent', color: on ? mobile.onSecondaryContainer : md3.onSurface }}
          >
            {on && <Icon name="check" size={16} />}
            {label[t]}
          </ButtonBase>
        );
      })}
    </Stack>
  );
}

function PagesTab({
  pages,
  page,
  onPage,
  colorMode,
  counts,
  onRing,
}: {
  pages: LayoutPage[];
  page: LayoutPage;
  onPage: (id: string) => void;
  colorMode: ColorMode;
  counts: Record<string, number>;
  onRing: (name: string) => void;
}) {
  // The register's grid, read row by row; empty slots close up on a three-wide screen.
  const items = page.slots.filter((n): n is string => Boolean(n));
  const dot = (c: string | null) => (colorMode === 'dot' ? c : null);
  return (
    <>
      {pages.length > 1 && (
        <Stack direction="row" gap={0.75} sx={{ px: 2, pt: 0.5, pb: 1.25, overflowX: 'auto', '&::-webkit-scrollbar': { display: 'none' } }}>
          {pages.map((p) => (
            <Box key={p.id} data-handheld-page={p.name} sx={{ flexShrink: 0 }}>
              <Chip label={p.name} on={p.id === page.id} dot={dot(p.color)} onClick={() => onPage(p.id)} />
            </Box>
          ))}
        </Stack>
      )}
      <Box data-handheld-grid={page.name} sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: 128, gap: 1, px: 2, pb: 2 }}>
        {items.map((n, i) => (
          <RegisterTile key={`${n}-${i}`} name={n} dense count={counts[n]} colorDot={dot(page.color)} onClick={() => onRing(n)} />
        ))}
      </Box>
    </>
  );
}

function LibraryTab({ counts, onRing }: { counts: Record<string, number>; onRing: (name: string) => void }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(null), 1200);
    return () => clearTimeout(t);
  }, [added]);

  const q = query.trim().toLowerCase();
  const list = q ? LIBRARY.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 30) : cat ? LIBRARY.filter((i) => i.cat === cat) : [];
  const pick = (n: string) => {
    onRing(n);
    setAdded(n);
  };

  return (
    <Box>
      <Stack direction="row" alignItems="center" gap={1} sx={{ mx: 2, mb: 1, height: 52, px: 2, borderRadius: `${radius.xl}px`, bgcolor: md3.surfaceHigh }}>
        <Icon name="search" size={22} color={md3.onSurfaceVariant} />
        <InputBase value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search all items" inputProps={{ 'aria-label': 'Search all items' }} sx={{ flex: 1, fontSize: 16 }} />
        {query && (
          <IconButton aria-label="Clear search" onClick={() => setQuery('')} sx={{ mr: -1.5 }}>
            <Icon name="close" size={20} />
          </IconButton>
        )}
      </Stack>

      {!q && cat && (
        <ButtonBase data-library-back onClick={() => setCat(null)} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1, px: 2, height: 44, color: md3.primary, fontWeight: 700, fontSize: 14 }}>
          <Icon name="arrow_back" size={18} color={md3.primary} /> All categories
        </ButtonBase>
      )}

      {!q && !cat
        ? PRODUCT_CATEGORIES.map((c) => (
            <ButtonBase key={c} data-library-cat={c} onClick={() => setCat(c)} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 2, height: 56, borderBottom: `1px solid ${md3.surfaceHigh}` }}>
              <Box sx={{ width: 40, height: 40, borderRadius: `${radius.sm}px`, bgcolor: mobile.secondaryContainer, display: 'grid', placeItems: 'center' }}>
                <Icon name={LIBRARY.find((i) => i.cat === c)?.icon ?? 'sell'} size={22} color={mobile.onSecondaryContainer} />
              </Box>
              <Typography sx={{ flex: 1, textAlign: 'left', fontSize: 15.5, fontWeight: 600 }}>{sentence(c)}</Typography>
              <Typography sx={{ fontSize: 13, color: md3.onSurfaceVariant }}>{LIBRARY.filter((i) => i.cat === c).length}</Typography>
              <Icon name="chevron_right" size={20} color={md3.onSurfaceVariant} />
            </ButtonBase>
          ))
        : list.map((it) => (
            <ButtonBase key={it.name} data-library-item={it.name} onClick={() => pick(it.name)} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, px: 2, height: 60, borderBottom: `1px solid ${md3.surfaceHigh}` }}>
              <Box sx={{ width: 40, height: 40, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                {it.image ? <Box component="img" src={it.image} alt="" sx={{ maxWidth: 40, maxHeight: 40, objectFit: 'contain' }} /> : <Icon name={it.icon} size={22} color={md3.outline} />}
              </Box>
              <Typography sx={{ flex: 1, textAlign: 'left', fontSize: 15, fontWeight: 600 }}>
                {it.name}
                {counts[it.name] ? <Box component="span" sx={{ color: md3.primary, fontWeight: 800 }}> · {counts[it.name]}</Box> : null}
              </Typography>
              <Typography sx={{ fontSize: 14, fontWeight: 700, color: added === it.name ? md3.primary : md3.onSurfaceVariant }}>
                {added === it.name ? 'Added' : money(it.price ?? 0)}
              </Typography>
            </ButtonBase>
          ))}
      {q && !list.length && <Typography sx={{ p: 3, textAlign: 'center', color: md3.onSurfaceVariant }}>No items match “{query}”.</Typography>}
    </Box>
  );
}

/** The current sale, as a bottom sheet: lines, totals, Charge. A line opens its editor in place. */
function ReviewSheet({ open, onClose, onCharge }: { open: boolean; onClose: () => void; onCharge: () => void }) {
  const { state, dispatch } = usePos();
  const [edit, setEdit] = useState<number | null>(null);
  const lines = state.cart.map((l, index) => ({ l, index })).filter(({ l }) => !l.isSubItem);
  const m = orderMoney(state.cart, pricingOf(state));
  const close = () => {
    setEdit(null);
    onClose();
  };
  const editing = edit !== null ? state.cart[edit] : undefined;

  return (
    <BottomSheet open={open} onClose={close} title={editing ? undefined : `Current sale (${lines.length})`}>
      {editing ? (
        <LineEditor
          key={edit}
          name={editing.name}
          price={editing.price}
          qty={editing.qty}
          onBack={() => setEdit(null)}
          onSave={(qty) => {
            if (qty !== editing.qty) dispatch({ type: 'changeQty', index: edit!, delta: qty - editing.qty });
            setEdit(null);
          }}
          onRemove={() => {
            dispatch({ type: 'removeItem', index: edit! });
            setEdit(null);
            if (lines.length <= 1) onClose();
          }}
        />
      ) : (
        <Box data-review-sheet>
          {lines.map(({ l, index }) => (
            <ButtonBase key={`${l.name}-${index}`} data-sale-line={l.name} onClick={() => setEdit(index)} sx={{ width: '100%', px: 3, py: 1.25, justifyContent: 'flex-start', gap: 1 }}>
              <Typography sx={{ flex: 1, textAlign: 'left', fontSize: 15, fontWeight: 600, color: md3.primary }}>
                {l.name}
                {l.qty > 1 && <Box component="span" sx={{ color: md3.onSurfaceVariant, fontWeight: 500 }}> × {l.qty}</Box>}
              </Typography>
              <Typography sx={{ fontSize: 15 }}>{money(l.price * l.qty)}</Typography>
            </ButtonBase>
          ))}
          <Box sx={{ mx: 3, my: 1, borderTop: `1px solid ${md3.outlineVariant}` }} />
          <Stack sx={{ px: 3, gap: 0.5 }}>
            <Row label="Subtotal" value={money(m.subtotal)} />
            <Row label="Tax" value={money(m.tax)} />
          </Stack>
          <Box sx={{ px: 2, pt: 2 }}>
            <ButtonBase data-charge onClick={onCharge} sx={{ width: '100%', height: 52, borderRadius: 99, bgcolor: md3.primary, color: '#fff', fontSize: 16, fontWeight: 800 }}>
              Charge {money(m.total)}
            </ButtonBase>
          </Box>
        </Box>
      )}
    </BottomSheet>
  );
}

function LineEditor({
  name,
  price,
  qty: startQty,
  onBack,
  onSave,
  onRemove,
}: {
  name: string;
  price: number;
  qty: number;
  onBack: () => void;
  onSave: (qty: number) => void;
  onRemove: () => void;
}) {
  const [qty, setQty] = useState(startQty);
  const [confirm, setConfirm] = useState(false);
  return (
    <Box data-line-editor={name} sx={{ px: 2 }}>
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ mb: 1.5 }}>
        <IconButton aria-label="Back to the sale" onClick={onBack}>
          <Icon name="arrow_back" size={22} />
        </IconButton>
        <Typography variant="h6" sx={{ flex: 1 }}>
          {name} · {money(price)}
        </Typography>
        <Button variant="text" onClick={() => onSave(qty)}>
          Save
        </Button>
      </Stack>
      <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: md3.outline, px: 1, mb: 0.75 }}>QUANTITY</Typography>
      <Stack direction="row" alignItems="center" sx={{ mx: 1, height: 56, borderRadius: `${radius.md}px`, border: `1px solid ${md3.outlineVariant}` }}>
        <IconButton aria-label="Less" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)} sx={{ width: 64 }}>
          <Icon name="remove" size={22} />
        </IconButton>
        <Typography data-line-qty sx={{ flex: 1, textAlign: 'center', fontSize: 20, fontWeight: 700 }}>
          {qty}
        </Typography>
        <IconButton aria-label="More" onClick={() => setQty((q) => q + 1)} sx={{ width: 64 }}>
          <Icon name="add" size={22} />
        </IconButton>
      </Stack>
      <Box sx={{ px: 1, pt: 2.5 }}>
        <ButtonBase
          data-remove-line={confirm ? 'confirm' : 'first'}
          onClick={() => (confirm ? onRemove() : setConfirm(true))}
          sx={{ width: '100%', height: 48, borderRadius: 99, fontSize: 15, fontWeight: 800, bgcolor: confirm ? md3.error : md3.surfaceContainer, color: confirm ? '#fff' : md3.error }}
        >
          {confirm ? 'Confirm remove' : 'Remove item'}
        </ButtonBase>
      </Box>
    </Box>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" justifyContent="space-between">
      <Typography sx={{ fontSize: 14, color: md3.onSurfaceVariant }}>{label}</Typography>
      <Typography sx={{ fontSize: 14 }}>{value}</Typography>
    </Stack>
  );
}
