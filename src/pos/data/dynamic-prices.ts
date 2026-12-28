import type { TimeRowPrice } from '../types';
import { DEMO_TODAY } from './bookings';
import { timeRowKey } from '../logic/rates';

/**
 * Dynamic prices for the demo day — Alt, from the Dec 23 call.
 *
 * A pricing partner sets these and the backend passes them on; Birdie only shows and charges
 * them. The amounts are invented. They change from one tee time to the next, which is why a
 * caller's price can't be read off the day's rate card.
 */
const ROWS: [h: number, m: number, p18: number, p9: number][] = [
  [15, 4, 46, 29],
  [15, 12, 45, 28],
  [15, 20, 45, 28],
  [15, 28, 44, 27],
  [15, 36, 40, 25],
  [15, 44, 38, 24],
  [15, 52, 38, 24],
];

export const DYNAMIC_LABEL = 'Dynamic price';

export const dynamicPrices = (): Record<string, TimeRowPrice> =>
  Object.fromEntries(
    ROWS.map(([h, m, fee, fee9]) => [timeRowKey(DEMO_TODAY(), h * 60 + m), { label: DYNAMIC_LABEL, fee, fee9, dynamic: true }]),
  );
