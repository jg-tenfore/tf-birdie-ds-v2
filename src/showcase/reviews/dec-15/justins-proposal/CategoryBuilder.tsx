import { useState } from 'react';
import { Box, ButtonBase, InputBase, Typography } from '@mui/material';
import { md3, radius } from '../../../../theme/tokens';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { ColorSwatches, ItemPicker, RegisterTile } from './RegisterParts';
import { CLUB_CATEGORIES, findItem, sentence, tint, type RegisterCategory } from './layout-data';

/**
 * **B · Club categories** (Justin's proposal, Reviews › Dec 15).
 *
 * The club defines its **register categories** up front, the way its counter sells rather than the way
 * inventory counts: "At the turn" can hold a hot dog, a sports drink and a beer. For each one the club
 * picks a name, a color from its palette, and the items, in order. The preview on the right is the
 * register every station gets.
 *
 * Answers Weston's "we don't want another layer": a register category is display only. Every item still
 * reports under its product category, and one item can sit in several register categories.
 *
 * The color setting covers both sides of Dec 11: **Dot** keeps color as a cue (Justin), **Tint** is
 * the softer fill Jonathan offered, **Off** is Quick Order exactly (Jarrette).
 */
export type CategoryColorMode = 'dot' | 'tint' | 'none';

export interface CategoryBuilderProps {
  categories?: RegisterCategory[];
  initialColorMode?: CategoryColorMode;
  initialSelected?: string;
}

export function CategoryBuilder({ categories: initial = CLUB_CATEGORIES, initialColorMode = 'dot', initialSelected }: CategoryBuilderProps) {
  const [cats, setCats] = useState<RegisterCategory[]>(() => initial.map((c) => ({ ...c, items: [...c.items] })));
  const [selId, setSelId] = useState(initialSelected ?? initial[0].id);
  const [mode, setMode] = useState<CategoryColorMode>(initialColorMode);
  const [picker, setPicker] = useState(false);
  const [dragCat, setDragCat] = useState<number | null>(null);
  const [dragItem, setDragItem] = useState<number | null>(null);
  const sel = cats.find((c) => c.id === selId) ?? cats[0];

  const update = (fn: (c: RegisterCategory) => RegisterCategory) => setCats((cs) => cs.map((c) => (c.id === sel.id ? fn(c) : c)));
  const moveIn = <T,>(arr: T[], from: number, to: number) => {
    const a = [...arr];
    const [x] = a.splice(from, 1);
    a.splice(to, 0, x);
    return a;
  };
  const newCategory = () => {
    const id = `cat-${Date.now()}`;
    setCats((cs) => [...cs, { id, name: 'New category', color: null, items: [] }]);
    setSelId(id);
  };

  return (
    <Box data-category-builder={mode} sx={{ width: 1280, height: 800, display: 'flex', flexDirection: 'column', bgcolor: md3.surface, overflow: 'hidden', border: `1px solid ${md3.outlineVariant}` }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ height: 64, px: 2.5, bgcolor: '#fff', borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
        <ButtonBase aria-label="Back" sx={{ width: 40, height: 40, borderRadius: 99 }}>
          <Icon name="arrow_back" size={22} />
        </ButtonBase>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontSize: 17, fontWeight: 800 }}>Register categories</Typography>
          <Typography sx={{ fontSize: 12.5, color: md3.onSurfaceVariant }}>Championship · shared by every register</Typography>
        </Box>
        <Typography sx={{ fontSize: 13, fontWeight: 700, color: md3.onSurfaceVariant }}>Color on the register</Typography>
        <Stack direction="row" role="radiogroup" aria-label="Color on the register" sx={{ p: 0.5, borderRadius: 99, bgcolor: md3.surfaceContainer }}>
          {(['dot', 'tint', 'none'] as const).map((m) => (
            <ButtonBase
              key={m}
              role="radio"
              aria-checked={mode === m}
              data-color-mode={m}
              onClick={() => setMode(m)}
              sx={{ height: 34, px: 1.75, borderRadius: 99, fontSize: 13, fontWeight: 700, bgcolor: mode === m ? '#fff' : 'transparent', boxShadow: mode === m ? '0 1px 2px rgba(0,0,0,.12)' : 'none' }}
            >
              {m === 'dot' ? 'Dot' : m === 'tint' ? 'Tint' : 'Off'}
            </ButtonBase>
          ))}
        </Stack>
      </Stack>

      <Stack direction="row" sx={{ flex: 1, minHeight: 0 }}>
        {/* Category list. */}
        <Stack sx={{ width: 280, flexShrink: 0, borderRight: `1px solid ${md3.outlineVariant}`, bgcolor: '#fff' }}>
          <Typography sx={{ px: 2, pt: 1.75, pb: 1, fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: md3.outline }}>
            {cats.length} CATEGORIES · DRAG TO ORDER
          </Typography>
          <Stack sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 1 }} gap={0.5}>
            {cats.map((c, i) => {
              const on = c.id === sel.id;
              return (
                <ButtonBase
                  key={c.id}
                  data-category={c.name}
                  aria-current={on ? 'true' : undefined}
                  draggable
                  onDragStart={() => setDragCat(i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragCat !== null && dragCat !== i) setCats((cs) => moveIn(cs, dragCat, i));
                    setDragCat(null);
                  }}
                  onClick={() => setSelId(c.id)}
                  sx={{ minHeight: 52, px: 1.25, gap: 1.25, justifyContent: 'flex-start', borderRadius: `${radius.md}px`, bgcolor: on ? md3.primaryContainer : 'transparent', textAlign: 'left', opacity: dragCat === i ? 0.4 : 1 }}
                >
                  <Icon name="drag_indicator" size={18} color={md3.outline} />
                  <Box sx={{ width: 12, height: 12, borderRadius: 99, bgcolor: c.color ?? 'transparent', border: c.color ? 'none' : `1.5px dashed ${md3.outline}`, flexShrink: 0 }} />
                  <Typography sx={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: on ? 800 : 600 }} noWrap>
                    {c.name}
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: md3.outline }}>{c.items.length}</Typography>
                </ButtonBase>
              );
            })}
          </Stack>
          <Box sx={{ p: 1.5 }}>
            <ButtonBase data-new-category onClick={newCategory} sx={{ width: '100%', height: 44, borderRadius: 99, border: `1.5px solid ${md3.primary}`, color: md3.primary, gap: 0.75, fontSize: 14, fontWeight: 800 }}>
              <Icon name="add" size={18} color={md3.primary} /> New category
            </ButtonBase>
          </Box>
        </Stack>

        {/* Editor. */}
        <Stack sx={{ flex: 1, minWidth: 0, p: 2.5, overflowY: 'auto' }} gap={2.25}>
          <Stack direction="row" gap={2} alignItems="flex-end">
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: md3.onSurfaceVariant, mb: 0.75 }}>Name</Typography>
              <InputBase
                value={sel.name}
                onChange={(e) => update((c) => ({ ...c, name: e.target.value }))}
                inputProps={{ 'aria-label': 'Category name', maxLength: 20 }}
                sx={{ width: '100%', height: 46, px: 1.5, borderRadius: `${radius.md}px`, border: `1.5px solid ${md3.outlineVariant}`, bgcolor: '#fff', fontSize: 15, fontWeight: 700, '&.Mui-focused': { borderColor: md3.primary } }}
              />
            </Box>
            <ButtonBase
              data-delete-category
              disabled={cats.length <= 1}
              onClick={() => {
                const rest = cats.filter((c) => c.id !== sel.id);
                setCats(rest);
                setSelId(rest[0].id);
              }}
              sx={{ height: 46, px: 2, borderRadius: 99, border: `1.5px solid ${md3.outlineVariant}`, color: md3.error, fontSize: 13, fontWeight: 700, '&.Mui-disabled': { opacity: 0.5 } }}
            >
              Delete
            </ButtonBase>
          </Stack>
          <Box>
            <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: md3.onSurfaceVariant, mb: 0.75 }}>Color</Typography>
            <ColorSwatches value={sel.color} onChange={(hex) => update((c) => ({ ...c, color: hex }))} />
          </Box>
          <Box>
            <Stack direction="row" alignItems="baseline" sx={{ mb: 0.75 }}>
              <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: md3.onSurfaceVariant, flex: 1 }}>Items, in the order staff see them</Typography>
              <Typography sx={{ fontSize: 12, color: md3.outline }}>Drag to reorder</Typography>
            </Stack>
            <Box data-category-items sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gridAutoRows: 118, gap: '12px' }}>
              {sel.items.map((n, i) => (
                <Box key={n} sx={{ opacity: dragItem === i ? 0.4 : 1, minHeight: 0 }}>
                  <RegisterTile
                    name={n}
                    setup
                    dense
                    onRemove={() => update((c) => ({ ...c, items: c.items.filter((x) => x !== n) }))}
                    dragProps={{
                      draggable: true,
                      onDragStart: () => setDragItem(i),
                      onDragOver: (e: React.DragEvent) => e.preventDefault(),
                      onDrop: () => {
                        if (dragItem !== null && dragItem !== i) update((c) => ({ ...c, items: moveIn(c.items, dragItem, i) }));
                        setDragItem(null);
                      },
                    }}
                  />
                </Box>
              ))}
              <ButtonBase
                data-add-items
                onClick={() => setPicker(true)}
                sx={{ borderRadius: `${radius.md}px`, border: `1.5px dashed ${md3.outlineVariant}`, bgcolor: md3.surfaceContainer, flexDirection: 'column', gap: 0.5, color: md3.primary, fontSize: 13, fontWeight: 800 }}
              >
                <Icon name="add" size={26} color={md3.primary} />
                Add items
              </ButtonBase>
            </Box>
          </Box>
          <Stack direction="row" gap={1.25} sx={{ p: 1.75, borderRadius: `${radius.md}px`, bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}` }}>
            <Icon name="receipt_long" size={20} color={md3.onSurfaceVariant} />
            <Typography sx={{ fontSize: 13, color: md3.onSurfaceVariant, lineHeight: 1.5 }}>
              Reports don’t change. Each item still reports under its product category
              {sel.items[0] ? ` (${sel.items[0]}: ${sentence(findItem(sel.items[0])?.cat ?? '')})` : ''}. A register category only decides what staff see, and in what order, and one item can be in several.
            </Typography>
          </Stack>
        </Stack>

        {/* Live preview. */}
        <Stack sx={{ width: 380, flexShrink: 0, borderLeft: `1px solid ${md3.outlineVariant}`, bgcolor: md3.surfaceContainer, p: 2 }} gap={1.25}>
          <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: md3.outline }}>REGISTER PREVIEW</Typography>
          <Box data-preview sx={{ flex: 1, minHeight: 0, borderRadius: `${radius.lg}px`, bgcolor: '#fff', border: `1px solid ${md3.outlineVariant}`, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <Stack direction="row" gap={0.5} sx={{ p: 1.25, flexWrap: 'wrap', borderBottom: `1px solid ${md3.outlineVariant}` }}>
              {cats.map((c) => (
                <PreviewPill key={c.id} cat={c} on={c.id === sel.id} mode={mode} onClick={() => setSelId(c.id)} />
              ))}
            </Stack>
            <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', p: 1.25, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridAutoRows: 112, gap: '8px', alignContent: 'start' }}>
              {sel.items.map((n) => (
                <RegisterTile key={n} name={n} dense colorDot={mode === 'dot' ? sel.color : null} />
              ))}
              {sel.items.length === 0 && <Typography sx={{ gridColumn: '1 / -1', fontSize: 13, color: md3.outline, p: 1 }}>No items yet. Add some to see them here.</Typography>}
            </Box>
          </Box>
        </Stack>
      </Stack>

      <ItemPicker
        open={picker}
        multiple
        withActions={false}
        title={`Add items to ${sel.name}`}
        placed={sel.items}
        onClose={() => setPicker(false)}
        onPick={(names) => update((c) => ({ ...c, items: [...c.items, ...names.filter((n) => !c.items.includes(n))] }))}
      />
    </Box>
  );
}

function PreviewPill({ cat, on, mode, onClick }: { cat: RegisterCategory; on: boolean; mode: CategoryColorMode; onClick: () => void }) {
  const tinted = mode === 'tint' && cat.color;
  return (
    <ButtonBase
      data-preview-pill={cat.name}
      aria-pressed={on}
      onClick={onClick}
      sx={{
        minHeight: 32,
        px: 1.25,
        gap: 0.6,
        borderRadius: `${radius.xl}px`,
        border: `1.5px solid ${on ? (tinted ? cat.color! : md3.primary) : tinted ? 'transparent' : md3.outlineVariant}`,
        bgcolor: tinted ? tint(cat.color!, on ? 0.28 : 0.14) : on ? md3.primaryContainer : '#fff',
        color: on ? md3.onPrimaryContainer : md3.onSurfaceVariant,
        fontSize: 12,
        fontWeight: on ? 800 : 600,
      }}
    >
      {mode === 'dot' && cat.color && <Box sx={{ width: 8, height: 8, borderRadius: 99, bgcolor: cat.color }} />}
      {cat.name}
    </ButtonBase>
  );
}
