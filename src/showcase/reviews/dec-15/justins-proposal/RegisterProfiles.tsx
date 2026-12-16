import { useState } from 'react';
import { Box, ButtonBase, Switch, Typography } from '@mui/material';
import { md3, radius } from '../../../../theme/tokens';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { CustomRegister } from './CustomRegister';
import { HandheldRegister } from './HandheldRegister';
import { Chip } from './RegisterParts';
import { PAGE_LIBRARY, REGISTER_PROFILES, findItem, pagesById, type ColorMode, type RegisterProfile } from './layout-data';

/**
 * **C · Register profiles** (Justin's proposal, Reviews › Dec 15).
 *
 * The Dec 15 idea in Justin's words: the snack bar associate "would see all 10 of her items just like
 * kind of listed out", the golf shop sees gloves, balls and apparel. Set up once per register, the way
 * tables are assigned today: pick which pages a register shows and in what order, which one it opens
 * on, whether it shows club colors, and whether staff can reach the whole catalog.
 *
 * Pages come from the club's page library (option A), so a page built once can go on several registers.
 * The preview on the right is the real register, at a smaller scale: tap it, it rings.
 */
export interface RegisterProfilesProps {
  profiles?: RegisterProfile[];
  initialProfile?: string;
}

const PREVIEW_SCALE = 0.475;

export function RegisterProfiles({ profiles: initial = REGISTER_PROFILES, initialProfile }: RegisterProfilesProps) {
  const [profiles, setProfiles] = useState<RegisterProfile[]>(() => initial.map((p) => ({ ...p, pages: [...p.pages] })));
  const [selId, setSelId] = useState(initialProfile ?? initial[0].id);
  const sel = profiles.find((p) => p.id === selId) ?? profiles[0];
  const update = (fn: (p: RegisterProfile) => RegisterProfile) => setProfiles((ps) => ps.map((p) => (p.id === sel.id ? fn(p) : p)));

  const togglePage = (id: string) =>
    update((p) => {
      if (p.pages.includes(id)) return p.pages.length > 1 ? { ...p, pages: p.pages.filter((x) => x !== id) } : p;
      return { ...p, pages: [...p.pages, id] };
    });
  const shift = (id: string, by: -1 | 1) =>
    update((p) => {
      const a = [...p.pages];
      const i = a.indexOf(id);
      const j = i + by;
      if (j < 0 || j >= a.length) return p;
      [a[i], a[j]] = [a[j], a[i]];
      return { ...p, pages: a };
    });

  return (
    <Box data-register-profiles={sel.id} sx={{ width: 1280, height: 800, display: 'flex', flexDirection: 'column', bgcolor: md3.surface, overflow: 'hidden', border: `1px solid ${md3.outlineVariant}` }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ height: 64, px: 2.5, bgcolor: '#fff', borderBottom: `1px solid ${md3.outlineVariant}`, flexShrink: 0 }}>
        <ButtonBase aria-label="Back" sx={{ width: 40, height: 40, borderRadius: 99 }}>
          <Icon name="arrow_back" size={22} />
        </ButtonBase>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontSize: 17, fontWeight: 800 }}>Registers</Typography>
          <Typography sx={{ fontSize: 12.5, color: md3.onSurfaceVariant }}>Choose what each register shows. Set it once, like assigning tables; staff see only their own items.</Typography>
        </Box>
      </Stack>

      <Stack direction="row" sx={{ flex: 1, minHeight: 0 }}>
        {/* Registers. */}
        <Stack sx={{ width: 272, flexShrink: 0, borderRight: `1px solid ${md3.outlineVariant}`, bgcolor: '#fff', p: 1 }} gap={0.5}>
          {profiles.map((p) => {
            const on = p.id === sel.id;
            return (
              <ButtonBase
                key={p.id}
                data-profile={p.name}
                aria-current={on ? 'true' : undefined}
                onClick={() => setSelId(p.id)}
                sx={{ p: 1.25, gap: 1.25, justifyContent: 'flex-start', alignItems: 'flex-start', borderRadius: `${radius.md}px`, bgcolor: on ? md3.primaryContainer : 'transparent', textAlign: 'left' }}
              >
                <Stack alignItems="center" justifyContent="center" sx={{ width: 36, height: 36, borderRadius: `${radius.sm}px`, bgcolor: on ? '#fff' : md3.surfaceContainer, flexShrink: 0 }}>
                  <Icon name={p.device === 'tablet' ? 'tablet' : 'smartphone'} size={20} color={md3.onSurfaceVariant} />
                </Stack>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 14.5, fontWeight: on ? 800 : 700 }}>{p.name}</Typography>
                  <Typography sx={{ fontSize: 12.5, color: md3.onSurfaceVariant }}>{p.where}</Typography>
                  <Typography sx={{ fontSize: 12, color: md3.outline, mt: 0.25 }}>
                    {p.pages.length === 1 ? pagesById(p.pages)[0]?.name : `${p.pages.length} pages`} · {p.colorMode === 'dot' ? 'colors' : 'no colors'}
                  </Typography>
                </Box>
              </ButtonBase>
            );
          })}
        </Stack>

        {/* Settings for the selected register. */}
        <Stack sx={{ width: 360, flexShrink: 0, borderRight: `1px solid ${md3.outlineVariant}`, p: 2, overflowY: 'auto' }} gap={2}>
          <Box>
            <Typography sx={{ fontSize: 16, fontWeight: 800 }}>{sel.name}</Typography>
            <Typography sx={{ fontSize: 12.5, color: md3.onSurfaceVariant }}>
              {sel.where} · {sel.device === 'tablet' ? 'Tablet' : 'Handheld'}
            </Typography>
          </Box>
          <Box>
            <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: md3.onSurfaceVariant, mb: 0.75 }}>Pages on this register, in order</Typography>
            <Stack gap={0.5} data-profile-pages>
              {[...sel.pages, ...PAGE_LIBRARY.map((pg) => pg.id).filter((id) => !sel.pages.includes(id))].map((id) => {
                const pg = PAGE_LIBRARY.find((x) => x.id === id)!;
                const on = sel.pages.includes(id);
                const idx = sel.pages.indexOf(id);
                return (
                  <Stack key={id} direction="row" alignItems="center" gap={1} sx={{ minHeight: 46, pl: 0.5, pr: 0.5, borderRadius: `${radius.md}px`, bgcolor: on ? '#fff' : 'transparent', border: `1px solid ${on ? md3.outlineVariant : 'transparent'}` }}>
                    <ButtonBase data-toggle-page={pg.name} role="checkbox" aria-checked={on} onClick={() => togglePage(id)} sx={{ width: 36, height: 36, borderRadius: 99 }}>
                      <Icon name={on ? 'check_box' : 'check_box_outline_blank'} size={21} color={on ? md3.primary : md3.outline} />
                    </ButtonBase>
                    {pg.color && <Box sx={{ width: 9, height: 9, borderRadius: 99, bgcolor: pg.color, flexShrink: 0 }} />}
                    <Typography sx={{ flex: 1, fontSize: 14, fontWeight: on ? 700 : 500, color: on ? md3.onSurface : md3.onSurfaceVariant }}>{pg.name}</Typography>
                    <Typography sx={{ fontSize: 12, color: md3.outline }}>{pg.slots.filter(Boolean).length} tiles</Typography>
                    {on && (
                      <>
                        <ButtonBase aria-label={`Move ${pg.name} up`} disabled={idx === 0} onClick={() => shift(id, -1)} sx={{ width: 30, height: 30, borderRadius: 99, '&.Mui-disabled': { opacity: 0.3 } }}>
                          <Icon name="arrow_upward" size={17} />
                        </ButtonBase>
                        <ButtonBase aria-label={`Move ${pg.name} down`} disabled={idx === sel.pages.length - 1} onClick={() => shift(id, 1)} sx={{ width: 30, height: 30, borderRadius: 99, '&.Mui-disabled': { opacity: 0.3 } }}>
                          <Icon name="arrow_downward" size={17} />
                        </ButtonBase>
                      </>
                    )}
                  </Stack>
                );
              })}
            </Stack>
            <Typography sx={{ fontSize: 12, color: md3.outline, mt: 0.75 }}>Opens on the first page. Pages are built once and can go on any register.</Typography>
          </Box>
          <Box>
            <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: md3.onSurfaceVariant, mb: 0.75 }}>Club colors</Typography>
            <Stack direction="row" gap={0.75}>
              {(['dot', 'none'] as ColorMode[]).map((m) => (
                <Chip key={m} label={m === 'dot' ? 'Show as dots' : 'Off'} on={sel.colorMode === m} onClick={() => update((p) => ({ ...p, colorMode: m }))} />
              ))}
            </Stack>
          </Box>
          <Stack direction="row" alignItems="center" gap={1}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700 }}>All items</Typography>
              <Typography sx={{ fontSize: 12.5, color: md3.onSurfaceVariant }}>Let staff reach the whole catalog from this register.</Typography>
            </Box>
            <Switch data-all-items checked={sel.allItems} onChange={(e) => update((p) => ({ ...p, allItems: e.target.checked }))} slotProps={{ input: { 'aria-label': 'All items' } }} />
          </Stack>
          <Stack direction="row" alignItems="center" gap={1}>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700 }}>Keypad</Typography>
              <Typography sx={{ fontSize: 12.5, color: md3.onSurfaceVariant }}>Let staff key in a custom item, with the category it reports under.</Typography>
            </Box>
            <Switch data-keypad-switch checked={sel.keypad} onChange={(e) => update((p) => ({ ...p, keypad: e.target.checked }))} slotProps={{ input: { 'aria-label': 'Keypad' } }} />
          </Stack>
        </Stack>

        {/* Preview: the real register, scaled. */}
        <Stack sx={{ flex: 1, minWidth: 0, p: 2, bgcolor: md3.surfaceContainer }} gap={1}>
          <Typography sx={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', color: md3.outline }}>WHAT {sel.name.toUpperCase()} SEES</Typography>
          {sel.device === 'tablet' ? (
            <Box data-profile-preview sx={{ width: 1280 * PREVIEW_SCALE, height: 800 * PREVIEW_SCALE, overflow: 'hidden', borderRadius: `${radius.md}px`, boxShadow: '0 2px 8px rgba(0,0,0,.12)' }}>
              <Box sx={{ transform: `scale(${PREVIEW_SCALE})`, transformOrigin: 'top left' }}>
                <CustomRegister
                  key={JSON.stringify(sel)}
                  pages={pagesById(sel.pages)}
                  registerName={`Championship · ${sel.name}`}
                  allItems={sel.allItems}
                  keypad={sel.keypad}
                  colorMode={sel.colorMode}
                  order={stationOrder(sel.pages)}
                />
              </Box>
            </Box>
          ) : (
            <HandheldPreview profile={sel} />
          )}
          <Typography sx={{ fontSize: 12.5, color: md3.onSurfaceVariant, mt: 0.5 }}>
            {sel.device === 'handheld' ? 'The handheld shows the same pages, three tiles wide; Library and Keypad follow the switches. Tap a tile and it’s on the sale (D · Handheld terminal has the whole flow).' : sel.pages.length === 1 && !sel.allItems && !sel.keypad ? 'One page, no All items, no keypad: the page list goes away and the grid takes its space. The order stays on the left.' : 'Tap an item in the preview and it rings, as on the register.'}
          </Typography>
        </Stack>
      </Stack>
    </Box>
  );
}

/** The same pages on a handheld: page chips on top, the slots as a list. */
function HandheldPreview({ profile }: { profile: RegisterProfile }) {
  const scale = 0.62;
  return (
    <Box data-handheld-preview sx={{ width: 402 * scale, height: 797 * scale, overflow: 'hidden', borderRadius: '20px', boxShadow: '0 0 0 6px #222623, 0 6px 16px rgba(0,0,0,.18)' }}>
      <Box sx={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <HandheldRegister
          key={JSON.stringify(profile)}
          pages={pagesById(profile.pages)}
          registerName={profile.name}
          colorMode={profile.colorMode}
          library={profile.allItems}
          keypad={profile.keypad}
        />
      </Box>
    </Box>
  );
}

/** A believable order for the station: the first three priced items on its first page. */
function stationOrder(pageIds: string[]) {
  const first = pagesById(pageIds)[0];
  const priced = (first?.slots ?? []).map((n) => (n ? findItem(n) : undefined)).filter((it) => it && it.price != null).slice(0, 3);
  return priced.length ? priced.map((it, i) => ({ name: it!.name, price: it!.price!, qty: i === 1 ? 2 : 1 })) : undefined;
}
