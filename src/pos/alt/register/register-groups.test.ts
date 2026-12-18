import { describe, expect, it } from 'vitest';
import { CATALOG, CAT_ROWS } from '../../data/catalog';
import { COMBOS_CATEGORY } from '../../data/combos';
import { layoutFromSearch, withCatsParam } from './category-layout';
import {
  FAVORITES,
  FAVORITES_BY_REGISTER,
  REGISTER_GROUPS,
  UNGROUPED,
  favoriteItems,
  groupOfCategory,
  groupTarget,
  KEYPAD,
  resolveSelection,
} from './register-groups';

describe('Alt register groups', () => {
  it('every subgroup is a real product category, in exactly one group', () => {
    const all = REGISTER_GROUPS.flatMap((g) => g.subgroups);
    expect(new Set(all).size).toBe(all.length);
    for (const c of all) expect(c === COMBOS_CATEGORY || Boolean(CATALOG[c])).toBe(true);
  });

  it('nothing the current register sells is lost: every category is grouped or deliberately left out', () => {
    const grouped = new Set(REGISTER_GROUPS.flatMap((g) => g.subgroups));
    for (const c of Object.keys(CATALOG)) expect(grouped.has(c) || UNGROUPED.includes(c)).toBe(true);
    for (const c of CAT_ROWS.flat().filter((c) => !UNGROUPED.includes(c))) expect(groupOfCategory(c)).toBeDefined();
  });

  it('group ids never collide with catalog keys, so a deep link names one thing', () => {
    for (const g of REGISTER_GROUPS) expect(CATALOG[g.id]).toBeUndefined();
    expect(CATALOG[FAVORITES]).toBeUndefined();
  });

  it('reads the selection from currentCategory', () => {
    expect(resolveSelection(null)).toEqual({ kind: 'favorites' });
    expect(resolveSelection(FAVORITES)).toEqual({ kind: 'favorites' });
    expect(resolveSelection(KEYPAD)).toEqual({ kind: 'keypad' });
    const shop = resolveSelection('Golf shop');
    expect(shop.kind === 'group' && shop.group.id === 'Golf shop' && shop.subgroup === null).toBe(true);
    const balls = resolveSelection('GOLF BALLS');
    expect(balls.kind === 'group' && balls.group.id === 'Golf shop' && balls.subgroup === 'GOLF BALLS').toBe(true);
    expect(resolveSelection('PROMOTIONS')).toEqual({ kind: 'category', category: 'PROMOTIONS' });
    expect(resolveSelection('NOT A THING')).toEqual({ kind: 'favorites' });
  });

  it('a one-subgroup group opens straight onto it', () => {
    const combos = REGISTER_GROUPS.find((g) => g.id === 'Combos')!;
    expect(groupTarget(combos)).toBe(COMBOS_CATEGORY);
    const golf = REGISTER_GROUPS.find((g) => g.id === 'Golf')!;
    expect(groupTarget(golf)).toBe('Golf');
  });

  it('every favorite, for every register, is a real catalog item', () => {
    for (const [id, set] of Object.entries(FAVORITES_BY_REGISTER)) {
      expect(favoriteItems(id as keyof typeof FAVORITES_BY_REGISTER).length, id).toBe(set.items.length);
    }
  });
});

describe('Alt category layout in the URL', () => {
  it('reads ?cats=', () => {
    expect(layoutFromSearch('?cats=pills')).toBe('pills');
    expect(layoutFromSearch('?edition=alt&cats=rail')).toBe('rail');
    expect(layoutFromSearch('?cats=grid')).toBeNull();
    expect(layoutFromSearch('')).toBeNull();
  });

  it('writes ?cats= and keeps the rest of the link', () => {
    expect(withCatsParam('http://x/?edition=alt#/register/Golf', 'pills')).toBe('http://x/?edition=alt&cats=pills#/register/Golf');
    expect(withCatsParam('http://x/?cats=pills&venue=eighteen', 'rail')).toBe('http://x/?cats=rail&venue=eighteen');
  });
});
