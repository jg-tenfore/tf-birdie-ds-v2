import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { CURRENT_EDITION } from '../../../pos/edition';
import { withEdition } from '../../edition-decorator';
import { Screen, atVenue } from '../../pos/screen-helpers';
import { CLUB_GROUPS, RegisterMock } from './RegisterMock';

/**
 * Reviews › Dec 15 — **1. Pro Shop like Quick Order.**
 *
 * The strongest ask in the Dec 11 catchup. Jarrette: "Why isn't Pro Shop like this? This looks way
 * better." The color-blocked group tiles take the top third of the screen and fit about eight items;
 * Jonathan: most tiles are "twice the size they need to be based on the text". Asked for:
 *
 * - The groups as Quick Order's **white pills**, always on screen, so changing group is one tap.
 * - **Smaller item images**, so a screen holds 12 or 18 items, not 8.
 * - **White tiles**, no khaki footer: "easy on the eyes".
 * - An **optional group picture** blended into the last quarter of its pill.
 * - Weston's open question: what happens with 20 or 40 groups?
 *
 * The first story is today's live register; the rest are mockups with the real catalog and photos at
 * the Clover Mini's 1280 × 800. Tap a pill or an item: they respond.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/1. Pro Shop like Quick Order',
  id: 'reviews-dec-15-1-pro-shop-like-quick-order',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** **Today.** The live register with Snacks open: twelve color tiles on top, five items a row below. */
export const Today: Story = {
  decorators: [withEdition('current-tablet')],
  parameters: { layout: 'fullscreen' },
  render: () => <Screen edition={CURRENT_EDITION.tablet} initialState={atVenue('eighteen', { view: 'pos', leftPanelCollapsed: true, currentCategory: 'SNACKS' })} />,
};

/**
 * **A · White pills with a color dot (recommended).** Quick Order's pills; each keeps its operator
 * color as a dot, so "golf balls is red" still reads at a glance. Items are white tiles, seven a row:
 * 21 on one screen (today's register shows about 8), so all eight snacks fit and the 27 golf balls
 * need one short scroll.
 */
export const WhitePillsWithADot: Story = {
  render: () => <RegisterMock pills="dot" />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-group-pill]').length).toBe(CLUB_GROUPS.length);
    const pill = canvasElement.querySelector<HTMLElement>('[data-group-pill="GOLF BALLS"]')!;
    await userEvent.click(pill);
    await expect(pill.getAttribute('aria-pressed')).toBe('true');
    await expect(within(canvasElement).getByText(/^\d+ items$/)).toBeTruthy();
  },
};

/** **B · Plain white pills.** Exactly Quick Order: no color at all. The calmest; the group color is gone. */
export const PlainWhitePills: Story = {
  render: () => <RegisterMock pills="plain" />,
};

/**
 * **C · Pills ending in the group's picture.** Jarrette's sketch: the last quarter of the pill is the
 * group's image, full height, the word fading into it. Optional per group. Wider pills, so fewer fit.
 */
export const PillsEndingInAPicture: Story = {
  render: () => <RegisterMock pills="image" />,
};

/** Forty groups: this club's eleven and twenty-nine more a large shop might carry, on the same items. */
const FORTY = [
  ...CLUB_GROUPS,
  ...[
    ['HEADWEAR', 'APPAREL'], ['GLOVES', 'ACCESSORIES'], ['BAGS', 'ACCESSORIES'], ['SHOES', 'APPAREL'], ['RAIN GEAR', 'APPAREL'],
    ['WOMENS APPAREL', 'APPAREL'], ['JUNIOR APPAREL', 'APPAREL'], ['OUTERWEAR', 'APPAREL'], ['TEES & MARKERS', 'ACCESSORIES'], ['TOWELS', 'ACCESSORIES'],
    ['PUTTERS', 'ACCESSORIES'], ['WEDGES', 'ACCESSORIES'], ['RANGE', 'RENTALS'], ['SIMULATOR', 'RENTALS'], ['CLUB RENTAL', 'RENTALS'],
    ['LESSONS', 'SERVICES'], ['CLUB REPAIR', 'SERVICES'], ['LOCKERS', 'SERVICES'], ['BEER', 'ALCOHOL'], ['WINE', 'ALCOHOL'],
    ['SPIRITS', 'ALCOHOL'], ['COFFEE', 'DRINKS'], ['SPORTS DRINKS', 'DRINKS'], ['CANDY', 'SNACKS'], ['GRAB & GO', 'SNACKS'],
    ['LEAGUE FEES', 'PACKAGES'], ['OUTINGS', 'PACKAGES'], ['TOURNAMENTS', 'PACKAGES'], ['TRAIL FEES', 'CHECK IN'],
  ].map(([name, from]) => ({ name, from })),
];

/**
 * **Forty groups.** Weston's question. The row holds 22 pills, three lines on a Clover Mini, and puts
 * the rest behind **More · 18**; picking one from there takes the More pill's place, so you always see
 * which group is open. The order of the pills is the shop's: its busiest groups first.
 */
export const FortyGroups: Story = {
  render: () => <RegisterMock pills="dot" groups={FORTY} visiblePills={22} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector<HTMLElement>('[data-more-groups]')!.dataset.moreGroups).toBe(String(FORTY.length - 22));
  },
};
