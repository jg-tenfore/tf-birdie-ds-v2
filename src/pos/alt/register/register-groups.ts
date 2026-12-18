import { registerGroupColors } from '../../../theme/tokens';
import { CATALOG } from '../../data/catalog';
import { COMBOS_CATEGORY } from '../../data/combos';
import type { CatalogItem } from '../../types';

/**
 * Alt (Dec 17, 2026): the register's categories, from Weston's feedback on the real register.
 *
 * Today the register is a wall of fourteen colour blocks, one per product category, and each opens
 * a grid of its own. Weston's pain point was the trip between them: into a group, into a subgroup,
 * then "back, back, back" to reach another one. Alt keeps the categories on screen the whole time:
 *
 * - **Top-level groups** (Golf, Golf shop, Snack bar, …) are always visible, as a side rail or as a
 *   row of pills (`CategoryLayout`). Any one of them is a single tap from anywhere.
 * - **Subgroups** are the catalog's own product categories (Golf balls, Apparel, …). They show
 *   inline above the items, so opening one never hides the groups.
 * - **Favorites** comes first: what this register rings most, on one page.
 *
 * Nothing changes for reports. A group only decides where an item sits on the register; every
 * item still reports under its product category (Weston, Dec 15: "I don't think we'd want to
 * introduce another layer"). That is why subgroups *are* the product categories, not a copy of them.
 *
 * Color is a dot (Weston, Dec 17), not a tint: each group has one color, shown as a small dot on its
 * rail entry or pill and on every one of its items' tiles, so staff spot "the snack bar's things"
 * without reading every button, and the dot costs no room.
 */

/** A top-level register group. */
export interface RegisterGroup {
  /**
   * What `state.currentCategory` holds when the whole group is open, and the group's name on
   * screen. Sentence case on purpose: catalog keys are ALL CAPS, so the two never collide and a
   * deep link reads plainly (`#/register/Golf%20shop`).
   */
  id: string;
  icon: string;
  color: string;
  /** Catalog keys (`CATALOG`), in the order they show. */
  subgroups: string[];
}

/** `state.currentCategory` for Favorites. Alt opens on it, and `null` means it too. */
export const FAVORITES = 'FAVORITES';

export const FAVORITES_COLOR = registerGroupColors.favorites;

/**
 * `state.currentCategory` for the keypad (Dec 17): a custom amount, keyed where the items sit.
 * Sentence case like the groups, so its deep link reads `#/register/Keypad`.
 */
export const KEYPAD = 'Keypad';

export const REGISTER_GROUPS: RegisterGroup[] = [
  { id: 'Golf', icon: 'golf_course', color: registerGroupColors.golf, subgroups: ['CHECK IN', 'PACKAGES', 'MEMBERSHIP'] },
  {
    id: 'Golf shop',
    icon: 'storefront',
    color: registerGroupColors.golfShop,
    subgroups: ['GOLF BALLS', 'ACCESSORIES', 'APPAREL', 'RENTALS', 'SERVICES'],
  },
  { id: 'Snack bar', icon: 'lunch_dining', color: registerGroupColors.snackBar, subgroups: ['SNACKS', 'DRINKS', 'ALCOHOL'] },
  { id: 'High speed', icon: 'speed', color: registerGroupColors.highSpeed, subgroups: ['HIGH SPEED'] },
  // V1 → V2's combos keep their own tiles (`ComboGrid`); here they are a group like the others.
  { id: 'Combos', icon: 'fastfood', color: registerGroupColors.combos, subgroups: [COMBOS_CATEGORY] },
];

/**
 * Left out on purpose, as the current register leaves them out: Modifiers belong on a round's
 * line, not on a page, and Promotions are discounts, which checkout applies.
 */
export const UNGROUPED = ['MODIFIERS', 'PROMOTIONS'];

/** The group a catalog key sits in. */
export const groupOfCategory = (cat: string): RegisterGroup | undefined =>
  REGISTER_GROUPS.find((g) => g.subgroups.includes(cat));

/** What tapping a group sets: a one-subgroup group opens straight onto it. */
export const groupTarget = (g: RegisterGroup): string => (g.subgroups.length === 1 ? g.subgroups[0] : g.id);

/** "GOLF BALLS" → "Golf balls". */
export const subgroupLabel = (cat: string): string =>
  cat === COMBOS_CATEGORY ? 'Combos' : cat.charAt(0) + cat.slice(1).toLowerCase();

/** What the register is showing, read from `state.currentCategory`. */
export type RegisterSelection =
  | { kind: 'favorites' }
  | { kind: 'keypad' }
  /** A group, with one of its subgroups or (`null`) all of them under headings. */
  | { kind: 'group'; group: RegisterGroup; subgroup: string | null }
  /** A catalog key no group holds (an old link to Promotions): shown on its own. */
  | { kind: 'category'; category: string };

export function resolveSelection(current: string | null): RegisterSelection {
  if (current == null || current === FAVORITES) return { kind: 'favorites' };
  if (current === KEYPAD) return { kind: 'keypad' };
  const byId = REGISTER_GROUPS.find((g) => g.id === current);
  if (byId) return { kind: 'group', group: byId, subgroup: byId.subgroups.length === 1 ? byId.subgroups[0] : null };
  const parent = groupOfCategory(current);
  if (parent) return { kind: 'group', group: parent, subgroup: current };
  if (CATALOG[current]) return { kind: 'category', category: current };
  return { kind: 'favorites' };
}

/** How many things a group sells, for its count. */
export const groupCount = (g: RegisterGroup, comboCount: number): number =>
  g.subgroups.reduce((n, c) => n + (c === COMBOS_CATEGORY ? comboCount : (CATALOG[c]?.items.length ?? 0)), 0);

/** The color dot an item wears: its group's. */
export function itemDot(cat: string): string | undefined {
  return groupOfCategory(cat)?.color;
}

// ─── Favorites ───────────────────────────────────────────────────────────────

/**
 * Favorites are per register: each register profile has its own set (the Dec 15 review's register
 * profiles: Pro shop, Snack bar, Range, Beverage cart). The prototype opens as **Register 1 at the
 * pro shop counter**, so that is the set it shows. The others are listed so the direction is
 * concrete: the snack bar's favorites are its whole menu's top sellers, the range window's are
 * buckets and bay time, and the beverage cart's are cold drinks and packaged snacks. Picking the
 * set by the register's profile (Settings › Hardware names the register) is the next step, not
 * built here, and nor is editing a set on the register.
 */
export type RegisterProfileId = 'pro-shop' | 'snack-bar' | 'range' | 'beverage-cart';

/** Invented sets: what each counter rings most, in the order staff reach for it. */
export const FAVORITES_BY_REGISTER: Record<RegisterProfileId, { label: string; items: string[] }> = {
  'pro-shop': {
    label: 'Register 1, pro shop counter',
    items: [
      // Rounds first: ringing a round is the first thing the counter does.
      'Guest Rate 18 Holes',
      'Guest Rate 9 Holes',
      'Replay 18',
      'Replay 9',
      'Walking Only',
      'Range Bucket Large',
      'Range Bucket Small',
      'Titleist Pro V1 Sleeve',
      'Logo Ball Single',
      'Golf Glove Mens',
      'Golf Glove Ladies',
      'Tee Pack 50ct',
      'Water',
      'Gatorade',
      'Hot Dog',
    ],
  },
  'snack-bar': {
    label: 'Snack bar, halfway house',
    items: ['Hot Dog', 'Hamburger', 'Pretzel', 'Chips', 'Candy Bar', 'Water', 'Gatorade', 'Soda', 'Coffee', 'Beer Domestic'],
  },
  range: {
    label: 'Range window',
    items: ['Range Bucket Small', 'Range Bucket Large', 'Golf Simulator 1hr', 'Launch Monitor 1hr', 'Water', 'Gatorade'],
  },
  'beverage-cart': {
    label: 'Beverage cart',
    items: ['Water', 'Gatorade', 'Soda', 'Energy Drink', 'Beer Domestic', 'Beer Craft', 'Seltzer', 'Chips', 'Candy Bar'],
  },
};

/** The register the prototype opens as. */
export const OPEN_REGISTER: RegisterProfileId = 'pro-shop';

const BY_NAME = new Map<string, { item: CatalogItem; cat: string }>(
  Object.entries(CATALOG).flatMap(([cat, d]) => d.items.map((item) => [item.n, { item, cat }] as const)),
);

/** A favorites set as catalog items, each with the category it reports under. */
export function favoriteItems(register: RegisterProfileId = OPEN_REGISTER): { item: CatalogItem; cat: string }[] {
  return FAVORITES_BY_REGISTER[register].items.flatMap((n) => {
    const hit = BY_NAME.get(n);
    return hit ? [hit] : [];
  });
}
