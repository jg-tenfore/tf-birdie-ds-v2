import { useMemo, useState } from 'react';
import { Box, ButtonBase, Dialog, IconButton, InputBase, Popover, Typography } from '@mui/material';
import { md3, radius } from '../../../../theme/tokens';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { LeftPanel } from '../../../../pos/components/LeftPanel';
import { CURRENT_EDITION, EditionProvider } from '../../../../pos/edition';
import { PosProvider, usePos } from '../../../../pos/state/PosProvider';
import { withRetailOrder } from '../../../../pos/state/scenarios';
import { Chip, ColorSwatches, EmptySlot, ItemPicker, RegisterTile } from './RegisterParts';
import { CustomItemPad, type CustomLine } from './CustomItemPad';
import { COLS, LIBRARY, MAX_PAGES, PAGE_LIBRARY, PRODUCT_CATEGORIES, ROWS, SLOTS, findItem, page, sentence, type ColorMode, type LayoutPage } from './layout-data';

/**
 * **A · Register pages** (Justin's proposal, Reviews › Dec 15).
 *
 * The register as it is today on the left: the live **order rail**, expanded and inert, exactly as
 * the app draws it. The item grid in the middle is a **page**: a fixed 5 × 4 set of slots the club
 * fills with what it actually rings. The page list sits on the **right**: Favorites, Check in, Golf
 * shop, Snack bar, with All items at the bottom.
 *
 * The pencil on the open page turns the register into **layout setup**:
 *
 * - every tile gets a ✕ to take it off the page, and every empty slot becomes a + that opens the catalog;
 * - drag a tile onto another slot to move it (mouse), or tap it and then tap where it goes (touch);
 * - the right column names the page, colors it, and can fill the empty slots from a product category;
 * - up to seven pages per register, and the changes apply to this register only.
 *
 * The shortcut in: on the tablet, a **long press on an empty slot** opens layout setup with the catalog
 * already open for that slot. The prototype doesn't simulate a long press; a double-click stands in.
 *
 * Tapping a tile rings it into the live order on the left, through the app's own `addItem`. **Keypad**
 * (bottom of the page list) and the **Open item** tile key in a custom item (`CustomItemPad`), added as
 * its own line so two custom amounts never merge.
 */
export interface CustomRegisterProps {
  pages?: LayoutPage[];
  initialPage?: string;
  registerName?: string;
  startInSetup?: boolean;
  /** Show "All items" at the end of the page list. */
  allItems?: boolean;
  /** Show each page's club color as a dot in the page list and on tiles. */
  colorMode?: ColorMode;
  /** Hide the page list when there is only one page and no All items (a single-station register). */
  autoHideRail?: boolean;
  /** Show "Keypad" at the end of the page list: key in a custom item. */
  keypad?: boolean;
  /** The order on the left. Defaults to the app's retail order (balls, gloves, a range bucket). */
  order?: { name: string; price: number; qty: number }[];
}

const ALL = '__all__';
const KEYPAD = '__keypad__';
const PAGE_RAIL_W = 220;

/** The register with the app's live order rail; taps ring into that order. */
export function CustomRegister(props: CustomRegisterProps) {
  return (
    <EditionProvider edition={CURRENT_EDITION.tablet}>
      <PosProvider initialState={withRetailOrder({ venueId: 'eighteen', leftPanelCollapsed: false, ...(props.order ? { cart: props.order } : {}) })}>
        <LiveRegister {...props} />
      </PosProvider>
    </EditionProvider>
  );
}

function LiveRegister(props: CustomRegisterProps) {
  const { state, dispatch } = usePos();
  const ring = (name: string) => {
    const it = findItem(name);
    if (!it || it.action) return;
    dispatch({ type: 'addItem', name: it.name, price: it.price ?? 0 });
  };
  // A keyed-in line never merges with another: two "Custom item"s at different prices stay two lines.
  const addCustom = (l: CustomLine) => dispatch({ type: 'addRawItem', item: { name: l.name, price: l.price, qty: 1 } });
  const counts = useMemo(() => Object.fromEntries(state.cart.map((l) => [l.name, l.qty])), [state.cart]);
  return <RegisterBody {...props} onRing={ring} onAddCustom={addCustom} counts={counts} />;
}

function RegisterBody({
  pages: initialPages = PAGE_LIBRARY.slice(0, 4),
  initialPage,
  registerName = 'Championship · Register 1',
  startInSetup = false,
  allItems = true,
  colorMode = 'dot',
  autoHideRail = true,
  keypad = true,
  onRing,
  onAddCustom,
  counts,
}: CustomRegisterProps & { onRing: (name: string) => void; onAddCustom: (line: CustomLine) => void; counts: Record<string, number> }) {
  const [pages, setPages] = useState<LayoutPage[]>(() => initialPages.map((p) => ({ ...p, slots: [...p.slots] })));
  const [currentId, setCurrentId] = useState(initialPage ?? initialPages[0]?.id ?? ALL);
  const [setup, setSetup] = useState(startInSetup);
  const [selected, setSelected] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const [pickerSlot, setPickerSlot] = useState<number | null>(null);
  const [allCat, setAllCat] = useState(PRODUCT_CATEGORIES[0]);
  const [colorAt, setColorAt] = useState<HTMLElement | null>(null);
  const [fillAt, setFillAt] = useState<HTMLElement | null>(null);
  const [openItem, setOpenItem] = useState(false);

  const current = pages.find((p) => p.id === currentId);
  const showRail = !(autoHideRail && pages.length === 1 && !allItems && !keypad && !setup);
  const dot = (c: string | null) => (colorMode === 'dot' ? c : null);

  const updateCurrent = (fn: (p: LayoutPage) => LayoutPage) => setPages((ps) => ps.map((p) => (p.id === currentId ? fn(p) : p)));
  const setSlots = (fn: (s: (string | null)[]) => (string | null)[]) => updateCurrent((p) => ({ ...p, slots: fn([...p.slots]) }));
  const move = (from: number, to: number) =>
    setSlots((s) => {
      [s[from], s[to]] = [s[to], s[from]];
      return s;
    });

  const tapSlot = (i: number) => {
    if (!current) return;
    if (!setup) {
      const n = current.slots[i];
      if (n === 'Open item') setOpenItem(true);
      else if (n) onRing(n);
      return;
    }
    if (selected !== null) {
      if (selected !== i) move(selected, i);
      setSelected(null);
      return;
    }
    if (current.slots[i]) setSelected(i);
    else setPickerSlot(i);
  };

  const dragProps = (i: number) =>
    setup
      ? {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            e.dataTransfer.effectAllowed = 'move';
            setDragFrom(i);
          },
          onDragOver: (e: React.DragEvent) => {
            e.preventDefault();
            setDragOver(i);
          },
          onDragLeave: () => setDragOver((o) => (o === i ? null : o)),
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            if (dragFrom !== null && dragFrom !== i) move(dragFrom, i);
            setDragFrom(null);
            setDragOver(null);
          },
          onDragEnd: () => {
            setDragFrom(null);
            setDragOver(null);
          },
        }
      : undefined;

  const addPage = () => {
    if (pages.length >= MAX_PAGES) return;
    const id = `page-${Date.now()}`;
    setPages((ps) => [...ps, page(id, `Page ${ps.length + 1}`, null, [])]);
    setCurrentId(id);
    setSelected(null);
  };
  const deletePage = () => {
    const rest = pages.filter((p) => p.id !== currentId);
    setPages(rest);
    setCurrentId(rest[0]?.id ?? ALL);
  };
  const fillFrom = (cat: string) =>
    setSlots((s) => {
      const have = new Set(s.filter(Boolean));
      const queue = LIBRARY.filter((i) => i.cat === cat && !have.has(i.name)).map((i) => i.name);
      return s.map((n) => n ?? queue.shift() ?? null);
    });

  const allList = useMemo(() => LIBRARY.filter((i) => i.cat === allCat), [allCat]);

  return (
    <Box data-custom-register={setup ? 'setup' : 'use'} sx={{ width: 1280, height: 800, display: 'flex', bgcolor: md3.surface, overflow: 'hidden', border: `1px solid ${md3.outlineVariant}`, position: 'relative' }}>
      {/* Left: the app's order rail, as it is today. Expanded, and inert: it shows the order, nothing more. */}
      <Box component="div" inert data-live-order-rail sx={{ display: 'flex', flexShrink: 0, height: '100%', position: 'relative' }}>
        <LeftPanel />
      </Box>

      {/* Middle: header and the page grid (or the whole catalog). */}
      <Stack sx={{ flex: 1, minWidth: 0 }}>
        {setup ? (
          <Stack direction="row" alignItems="center" gap={1.25} sx={{ height: 56, px: 2, bgcolor: md3.primary, color: '#fff', flexShrink: 0 }}>
            <Icon name="dashboard_customize" size={20} color="#fff" />
            <Typography sx={{ fontSize: 15, fontWeight: 800, flex: 1 }}>Layout setup · {registerName.split(' · ').pop()}</Typography>
            <Typography sx={{ fontSize: 13, opacity: 0.9 }}>Changes apply to this register only</Typography>
          </Stack>
        ) : (
          <Stack direction="row" alignItems="center" gap={1} sx={{ height: 56, px: 2, borderBottom: `1px solid ${md3.outlineVariant}`, bgcolor: '#fff', flexShrink: 0 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 800, flex: 1 }}>{registerName}</Typography>
            <Box sx={{ height: 36, px: 1.75, display: 'flex', alignItems: 'center', gap: 0.75, borderRadius: 99, border: `1.5px solid ${md3.outlineVariant}`, fontSize: 13, fontWeight: 700 }}>
              <Icon name="search" size={17} /> Search
            </Box>
            <Box sx={{ height: 36, px: 1.75, display: 'flex', alignItems: 'center', gap: 0.75, borderRadius: 99, bgcolor: md3.onSurface, color: '#fff', fontSize: 13, fontWeight: 700 }}>
              <Icon name="golf_course" size={17} color="#fff" /> Tee sheet
            </Box>
          </Stack>
        )}

        {currentId === KEYPAD ? (
          <Box data-keypad-page sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', placeItems: 'center', p: 3 }}>
            <CustomItemPad onAdd={onAddCustom} />
          </Box>
        ) : currentId === ALL || !current ? (
          <>
            <Stack direction="row" gap={0.75} sx={{ px: 2, py: 1.25, flexWrap: 'wrap', borderBottom: `1px solid ${md3.outlineVariant}` }}>
              {PRODUCT_CATEGORIES.map((c) => (
                <Chip key={c} label={sentence(c)} on={c === allCat} onClick={() => setAllCat(c)} />
              ))}
            </Stack>
            <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 2, display: 'grid', gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridAutoRows: 150, gap: '10px' }}>
              {allList.map((it) => (
                <RegisterTile key={it.name} name={it.name} count={counts[it.name]} onClick={() => onRing(it.name)} />
              ))}
            </Box>
          </>
        ) : (
          <Box data-page-grid={current.name} sx={{ flex: 1, minHeight: 0, p: 2, display: 'grid', gridTemplateColumns: `repeat(${COLS}, 1fr)`, gridTemplateRows: `repeat(${ROWS}, 1fr)`, gap: '12px' }}>
            {current.slots.map((n, i) =>
              n ? (
                <Box key={`${n}-${i}`} sx={{ minHeight: 0, opacity: dragFrom === i ? 0.4 : 1, outline: dragOver === i && dragFrom !== i ? `2px solid ${md3.primary}` : 'none', borderRadius: `${radius.md}px` }}>
                  <RegisterTile
                    name={n}
                    setup={setup}
                    selected={selected === i}
                    count={counts[n]}
                    colorDot={dot(current.color)}
                    onClick={() => tapSlot(i)}
                    onRemove={() => setSlots((s) => ((s[i] = null), s))}
                    dragProps={dragProps(i)}
                  />
                </Box>
              ) : (
                <Box key={`empty-${i}`} sx={{ minHeight: 0 }}>
                  <EmptySlot
                    setup={setup}
                    highlight={(selected !== null && setup) || dragOver === i}
                    onClick={() => tapSlot(i)}
                    onOpenSetup={() => {
                      setSetup(true);
                      setPickerSlot(i);
                    }}
                    dragProps={dragProps(i)}
                  />
                </Box>
              ),
            )}
          </Box>
        )}
        {setup && (
          <Stack direction="row" alignItems="center" gap={1} sx={{ height: 44, px: 2, bgcolor: md3.primaryContainer, color: md3.onPrimaryContainer, flexShrink: 0 }}>
            <Icon name="info" size={18} color={md3.onPrimaryContainer} />
            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
              {selected !== null ? `Now tap where ${current?.slots[selected]} goes.` : 'Drag a tile to move it, or tap it and then tap where it goes. Tap + to add an item.'}
            </Typography>
          </Stack>
        )}
      </Stack>

      {/* Right: the register's pages. In setup, the open page's settings sit under the list. */}
      {showRail && (
        <Stack data-page-rail sx={{ width: PAGE_RAIL_W, flexShrink: 0, borderLeft: `1px solid ${md3.outlineVariant}`, bgcolor: '#fff' }}>
          <Stack direction="row" alignItems="center" sx={{ height: 56, px: 2, borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
            <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: md3.outline, flex: 1 }}>PAGES</Typography>
            {setup && (
              <Typography sx={{ fontSize: 12, color: md3.outline }}>
                {pages.length} of {MAX_PAGES}
              </Typography>
            )}
          </Stack>
          <Stack sx={{ py: 1, flexShrink: 0 }}>
            {pages.map((p) => {
              const on = p.id === currentId;
              return (
                <ButtonBase
                  key={p.id}
                  data-page={p.name}
                  aria-current={on ? 'page' : undefined}
                  onClick={() => {
                    setCurrentId(p.id);
                    setSelected(null);
                  }}
                  sx={{
                    mx: 1,
                    mb: 0.5,
                    minHeight: setup ? 44 : 52,
                    px: 1.5,
                    gap: 1,
                    justifyContent: 'flex-start',
                    borderRadius: `${radius.md}px`,
                    bgcolor: on ? md3.primaryContainer : 'transparent',
                    color: on ? md3.onPrimaryContainer : md3.onSurface,
                    fontSize: 14.5,
                    fontWeight: on ? 800 : 600,
                    textAlign: 'left',
                  }}
                >
                  {dot(p.color) && <Box sx={{ width: 10, height: 10, borderRadius: 99, bgcolor: p.color!, flexShrink: 0 }} />}
                  <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.name}
                  </Box>
                  {on && !setup && (
                    <Box
                      component="span"
                      role="button"
                      aria-label={`Edit ${p.name}`}
                      data-edit-layout
                      onClick={(e) => {
                        e.stopPropagation();
                        setSetup(true);
                      }}
                      sx={{ display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: 99, '&:hover': { bgcolor: 'rgba(0,0,0,.06)' } }}
                    >
                      <Icon name="edit" size={17} color={md3.onPrimaryContainer} />
                    </Box>
                  )}
                </ButtonBase>
              );
            })}
            {setup && (
              <ButtonBase
                data-add-page
                disabled={pages.length >= MAX_PAGES}
                onClick={addPage}
                sx={{ mx: 1, minHeight: 44, px: 1.5, gap: 1, justifyContent: 'flex-start', borderRadius: `${radius.md}px`, border: `1.5px dashed ${md3.outlineVariant}`, color: md3.primary, fontSize: 14, fontWeight: 700, '&.Mui-disabled': { opacity: 0.5 } }}
              >
                <Icon name="add" size={18} color={md3.primary} /> Add page
              </ButtonBase>
            )}
          </Stack>

          {setup && current ? (
            <Stack data-page-settings gap={1.25} sx={{ px: 1.5, pt: 1.5, flex: 1, minHeight: 0, borderTop: `1px solid ${md3.outlineVariant}` }}>
              <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: md3.outline }}>THIS PAGE</Typography>
              <Stack direction="row" gap={0.75}>
                <InputBase
                  value={current.name}
                  onChange={(e) => updateCurrent((p) => ({ ...p, name: e.target.value }))}
                  inputProps={{ 'aria-label': 'Page name', maxLength: 18 }}
                  sx={{ flex: 1, minWidth: 0, height: 42, px: 1.25, borderRadius: `${radius.md}px`, border: `1.5px solid ${md3.outlineVariant}`, fontSize: 14, fontWeight: 700, '&.Mui-focused': { borderColor: md3.primary } }}
                />
                <ButtonBase
                  data-page-color
                  aria-label="Page color"
                  onClick={(e) => setColorAt(e.currentTarget)}
                  sx={{ width: 42, height: 42, borderRadius: `${radius.md}px`, border: `1.5px solid ${md3.outlineVariant}`, flexShrink: 0 }}
                >
                  <Box sx={{ width: 20, height: 20, borderRadius: 99, bgcolor: current.color ?? 'transparent', border: current.color ? 'none' : `1.5px dashed ${md3.outline}` }} />
                </ButtonBase>
              </Stack>
              <ButtonBase
                data-fill-from
                onClick={(e) => setFillAt(e.currentTarget)}
                sx={{ height: 40, px: 1.5, gap: 0.75, justifyContent: 'space-between', borderRadius: 99, border: `1.5px solid ${md3.outlineVariant}`, fontSize: 13, fontWeight: 700 }}
              >
                Fill empty slots from… <Icon name="expand_more" size={18} />
              </ButtonBase>
              <Stack direction="row" gap={0.75}>
                <ButtonBase onClick={() => setSlots((s) => s.map(() => null))} sx={{ flex: 1, height: 38, borderRadius: 99, border: `1.5px solid ${md3.outlineVariant}`, fontSize: 12.5, fontWeight: 700 }}>
                  Clear
                </ButtonBase>
                <ButtonBase data-delete-page disabled={pages.length <= 1} onClick={deletePage} sx={{ flex: 1, height: 38, borderRadius: 99, border: `1.5px solid ${md3.outlineVariant}`, color: md3.error, fontSize: 12.5, fontWeight: 700, '&.Mui-disabled': { opacity: 0.5 } }}>
                  Delete
                </ButtonBase>
              </Stack>
              <Typography sx={{ fontSize: 11.5, color: md3.outline, lineHeight: 1.45 }}>
                {current.slots.filter(Boolean).length} of {SLOTS} slots used. Reports don’t change: a page only decides where items sit.
              </Typography>
              <Box sx={{ flex: 1 }} />
              <ButtonBase
                data-done
                onClick={() => {
                  setSetup(false);
                  setSelected(null);
                }}
                sx={{ mb: 1.5, height: 50, borderRadius: 99, bgcolor: md3.primary, color: '#fff', fontSize: 16, fontWeight: 800, flexShrink: 0 }}
              >
                Done
              </ButtonBase>
            </Stack>
          ) : (
            <>
              <Box sx={{ flex: 1 }} />
              {keypad && (
                <ButtonBase
                  data-page="Keypad"
                  aria-current={currentId === KEYPAD ? 'page' : undefined}
                  onClick={() => setCurrentId(KEYPAD)}
                  sx={{ mx: 1, mb: 0.5, minHeight: 48, px: 1.5, gap: 1, justifyContent: 'flex-start', borderRadius: `${radius.md}px`, bgcolor: currentId === KEYPAD ? md3.primaryContainer : 'transparent', fontSize: 14, fontWeight: currentId === KEYPAD ? 800 : 600, color: md3.onSurfaceVariant }}
                >
                  <Icon name="dialpad" size={18} /> Keypad
                </ButtonBase>
              )}
              {allItems && (
                <ButtonBase
                  data-page="All items"
                  aria-current={currentId === ALL ? 'page' : undefined}
                  onClick={() => setCurrentId(ALL)}
                  sx={{ mx: 1, mb: 1, minHeight: 48, px: 1.5, gap: 1, justifyContent: 'flex-start', borderRadius: `${radius.md}px`, bgcolor: currentId === ALL ? md3.primaryContainer : 'transparent', fontSize: 14, fontWeight: currentId === ALL ? 800 : 600, color: md3.onSurfaceVariant }}
                >
                  <Icon name="inventory_2" size={18} /> All items
                </ButtonBase>
              )}
            </>
          )}
        </Stack>
      )}

      <Popover open={Boolean(colorAt)} anchorEl={colorAt} onClose={() => setColorAt(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ p: 1.5, width: 252 }}>
          <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: md3.onSurfaceVariant, mb: 1 }}>Club color</Typography>
          <ColorSwatches
            value={current?.color ?? null}
            onChange={(hex) => {
              updateCurrent((p) => ({ ...p, color: hex }));
              setColorAt(null);
            }}
          />
        </Box>
      </Popover>
      <Popover open={Boolean(fillAt)} anchorEl={fillAt} onClose={() => setFillAt(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Box sx={{ p: 1.5, width: 300 }}>
          <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: md3.onSurfaceVariant, mb: 1 }}>Fill the empty slots from</Typography>
          <Stack direction="row" gap={0.5} sx={{ flexWrap: 'wrap' }}>
            {PRODUCT_CATEGORIES.map((c) => (
              <Chip
                key={c}
                label={sentence(c)}
                on={false}
                onClick={() => {
                  fillFrom(c);
                  setFillAt(null);
                }}
              />
            ))}
          </Stack>
        </Box>
      </Popover>

      <Dialog open={openItem} onClose={() => setOpenItem(false)} slotProps={{ paper: { sx: { borderRadius: `${radius.lg}px`, width: 480 } } }}>
        <Stack direction="row" alignItems="center" sx={{ px: 2.5, pt: 2 }}>
          <Typography sx={{ fontSize: 18, fontWeight: 800, flex: 1 }}>Open item</Typography>
          <IconButton aria-label="Close" onClick={() => setOpenItem(false)}>
            <Icon name="close" size={20} />
          </IconButton>
        </Stack>
        <Box data-open-item-dialog sx={{ px: 2.5, pb: 2.5, pt: 1 }}>
          <CustomItemPad
            onAdd={(l) => {
              onAddCustom(l);
              setOpenItem(false);
            }}
          />
        </Box>
      </Dialog>

      <ItemPicker
        open={pickerSlot !== null}
        title={`Add to ${current?.name ?? 'page'} · slot ${(pickerSlot ?? 0) + 1}`}
        placed={current?.slots.filter((n): n is string => Boolean(n)) ?? []}
        onClose={() => setPickerSlot(null)}
        onPick={([n]) => {
          const at = pickerSlot!;
          setSlots((s) => ((s[at] = n), s));
        }}
      />
    </Box>
  );
}
