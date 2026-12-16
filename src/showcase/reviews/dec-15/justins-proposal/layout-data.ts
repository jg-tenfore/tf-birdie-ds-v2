import { CATALOG, CATEGORY_ICONS } from '../../../../pos/data/catalog';
import { itemImage } from '../../../../pos/data/item-images';

/**
 * Justin's proposal (Reviews › Dec 15): data for the custom register setup mockups.
 *
 * Everything sold comes from the register's real catalog. A **page** or a **register category** only
 * decides what staff see and where; each item keeps its product category for reports and accounting.
 */

/** Something that can sit in a register slot: a catalog item or a register action. */
export interface SlotItem {
  name: string;
  /** Price, for catalog items. Actions have none. */
  price?: number;
  /** The product category it reports under (catalog key, e.g. 'GOLF BALLS'). */
  cat?: string;
  /** Material Symbols icon for actions and photo-less items. */
  icon: string;
  image?: string;
  action?: boolean;
}

/** Register actions that can be placed like items. */
export const ACTIONS: SlotItem[] = [
  { name: 'Open item', icon: 'add_circle', action: true },
  { name: 'Discount', icon: 'percent', action: true },
  { name: 'Gift card', icon: 'card_giftcard', action: true },
  { name: 'Punch card', icon: 'confirmation_number', action: true },
];

/** The catalog, minus round modifiers (those live on the check-in line, not on a page). */
export const LIBRARY: SlotItem[] = Object.entries(CATALOG)
  .filter(([cat]) => cat !== 'MODIFIERS')
  .flatMap(([cat, d]) => d.items.map((i) => ({ name: i.n, price: i.p, cat, icon: CATEGORY_ICONS[cat] ?? 'sell', image: itemImage(i.n) })));

/** Product categories in catalog order, for the picker's filter pills. */
export const PRODUCT_CATEGORIES = [...new Set(LIBRARY.map((i) => i.cat!))];

const BY_NAME = new Map([...LIBRARY, ...ACTIONS].map((i) => [i.name, i]));
export const findItem = (name: string): SlotItem | undefined => BY_NAME.get(name);

/** "GOLF BALLS" → "Golf balls". */
export const sentence = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/**
 * The club's palette: calm, mid-tone colors that read as a dot or a light tint on white, never as a
 * full block. `null` is "no color", for clubs that want the register plain.
 */
export const CLUB_PALETTE: { name: string; hex: string | null }[] = [
  { name: 'No color', hex: null },
  { name: 'Green', hex: '#2e9e62' },
  { name: 'Teal', hex: '#1b9488' },
  { name: 'Blue', hex: '#3578c0' },
  { name: 'Indigo', hex: '#5b5fc7' },
  { name: 'Purple', hex: '#9255bf' },
  { name: 'Rose', hex: '#c9506f' },
  { name: 'Red', hex: '#c0453b' },
  { name: 'Orange', hex: '#dc7633' },
  { name: 'Gold', hex: '#c9a019' },
  { name: 'Slate', hex: '#66727f' },
];

/** A light tint of a palette color, for tinted pills. */
export const tint = (hex: string, alpha = 0.14) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
};

/* ─────────────────────────── A · Register pages ─────────────────────────── */

export const COLS = 5;
export const ROWS = 4;
export const SLOTS = COLS * ROWS;
export const MAX_PAGES = 7;

export interface LayoutPage {
  id: string;
  name: string;
  color: string | null;
  /** Item names by slot, row by row; null is an empty slot. Always SLOTS long. */
  slots: (string | null)[];
}

/** Lay items into a page's slots in order; actions go to the end of the last row. */
export const page = (id: string, name: string, color: string | null, items: string[], actions: string[] = []): LayoutPage => {
  const slots: (string | null)[] = Array.from({ length: SLOTS }, (_, i) => items[i] ?? null);
  actions.forEach((a, i) => (slots[SLOTS - COLS + i] = a));
  return { id, name, color, slots };
};

/** The pages this club starts with, each a station's everyday items. */
export const PAGE_LIBRARY: LayoutPage[] = [
  page('favorites', 'Favorites', null, ['Guest Rate 18 Holes', 'Guest Rate 9 Holes', 'Replay 18', 'Range Bucket Large', 'Range Bucket Small', 'Riding Cart 18', 'Pull Cart', 'Club Rental Full Set', 'Titleist Pro V1 Sleeve', 'Golf Glove Mens', 'Tee Pack 50ct', 'Water', 'Gatorade', 'Hot Dog', 'Beer Domestic'], ['Open item', 'Discount', 'Gift card']),
  page('check-in', 'Check in', '#66727f', ['Guest Rate 18 Holes', 'Guest Rate 9 Holes', 'Replay 18', 'Replay 9', 'Walking Only', 'Annual Member 18 Holes', 'Annual Member 9 Holes', 'Senior Member 18 Holes', 'Senior Member 9 Holes', 'Student Member 18 Holes', 'Golf & Cart 18', 'Golf & Cart 9', 'Twilight Package', 'Junior Package'], ['Open item', 'Discount', 'Punch card']),
  page('golf-shop', 'Golf shop', '#c0453b', ['Titleist Pro V1 Box', 'Titleist Pro V1 Sleeve', 'Callaway Chrome Soft Sleeve', 'TaylorMade TP5 Sleeve', 'Logo Ball Single', 'Golf Glove Mens', 'Golf Glove Ladies', 'Tee Pack 50ct', 'Ball Marker', 'Divot Tool', 'Golf Hat Structured', 'Visor', 'Towel Course Logo', 'Golf Polo Course Logo', 'Rain Poncho'], ['Open item', 'Discount', 'Gift card']),
  page('snack-bar', 'Snack bar', '#1b9488', ['Hot Dog', 'Hamburger', 'Pretzel', 'Chips', 'Candy Bar', 'Water', 'Gatorade', 'Soda', 'Coffee', 'Beer Domestic'], ['Open item', 'Discount']),
  page('range', 'Range', '#2e9e62', ['Range Bucket Small', 'Range Bucket Large', 'Golf Simulator 1hr', 'Launch Monitor 1hr', 'Lesson 30 Min', 'Lesson 60 Min', 'Club Rental Half Set', 'Water'], ['Open item', 'Punch card']),
  page('beverage-cart', 'Beverage cart', '#3578c0', ['Water', 'Gatorade', 'Soda', 'Energy Drink', 'Beer Domestic', 'Beer Craft', 'Seltzer', 'Chips', 'Candy Bar', 'Granola Bar'], ['Open item']),
];

export const pagesById = (ids: string[]) => ids.map((id) => PAGE_LIBRARY.find((p) => p.id === id)!).filter(Boolean);

/* ─────────────────────────── B · Club categories ─────────────────────────── */

export interface RegisterCategory {
  id: string;
  name: string;
  color: string | null;
  items: string[];
}

/** The club's own register categories: grouped the way the counter sells, not the way inventory counts. */
export const CLUB_CATEGORIES: RegisterCategory[] = [
  { id: 'check-in', name: 'Check in', color: '#66727f', items: ['Guest Rate 18 Holes', 'Guest Rate 9 Holes', 'Replay 18', 'Replay 9', 'Walking Only', 'Golf & Cart 18', 'Twilight Package'] },
  { id: 'range', name: 'Range', color: '#2e9e62', items: ['Range Bucket Small', 'Range Bucket Large', 'Golf Simulator 1hr', 'Launch Monitor 1hr'] },
  { id: 'golf-balls', name: 'Golf balls', color: '#c0453b', items: ['Titleist Pro V1 Box', 'Titleist Pro V1 Sleeve', 'Callaway Chrome Soft Sleeve', 'TaylorMade TP5 Sleeve', 'Srixon Soft Feel Box', 'Logo Ball Single'] },
  { id: 'gloves-tees', name: 'Gloves & tees', color: '#dc7633', items: ['Golf Glove Mens', 'Golf Glove Ladies', 'Tee Pack 50ct', 'Ball Marker', 'Divot Tool'] },
  { id: 'turn', name: 'At the turn', color: '#1b9488', items: ['Hot Dog', 'Hamburger', 'Pretzel', 'Chips', 'Gatorade', 'Water', 'Beer Domestic'] },
  { id: 'drinks', name: 'Drinks', color: '#3578c0', items: ['Water', 'Gatorade', 'Soda', 'Coffee', 'Iced Tea', 'Energy Drink'] },
  { id: 'bar', name: 'Beer & wine', color: '#5b5fc7', items: ['Beer Domestic', 'Beer Craft', 'Seltzer', 'Wine Glass'] },
  { id: 'apparel', name: 'Apparel', color: '#c9a019', items: ['Golf Polo Course Logo', 'Golf Hat Structured', 'Visor', 'Windbreaker'] },
];

/* ─────────────────────────── C · Register profiles ─────────────────────────── */

export type ColorMode = 'dot' | 'none';

export interface RegisterProfile {
  id: string;
  name: string;
  where: string;
  device: 'tablet' | 'handheld';
  pages: string[];
  colorMode: ColorMode;
  allItems: boolean;
  /** The keypad, for a custom item keyed in. */
  keypad: boolean;
}

export const REGISTER_PROFILES: RegisterProfile[] = [
  { id: 'pro-1', name: 'Register 1', where: 'Pro shop counter', device: 'tablet', pages: ['favorites', 'check-in', 'golf-shop', 'snack-bar'], colorMode: 'dot', allItems: true, keypad: true },
  { id: 'pro-2', name: 'Register 2', where: 'Pro shop counter', device: 'tablet', pages: ['check-in', 'golf-shop'], colorMode: 'dot', allItems: true, keypad: true },
  { id: 'snack', name: 'Snack bar', where: 'Halfway house', device: 'tablet', pages: ['snack-bar'], colorMode: 'none', allItems: false, keypad: false },
  { id: 'range', name: 'Range', where: 'Range kiosk window', device: 'tablet', pages: ['range'], colorMode: 'none', allItems: false, keypad: false },
  { id: 'cart', name: 'Beverage cart', where: 'On the course', device: 'handheld', pages: ['beverage-cart'], colorMode: 'none', allItems: false, keypad: true },
];
