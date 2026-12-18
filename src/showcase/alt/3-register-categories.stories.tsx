import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { CategoryLayoutProvider } from '../../pos/alt/register/category-layout';
import type { CategoryLayout } from '../../pos/alt/register/category-layout';
import { FAVORITES, KEYPAD } from '../../pos/alt/register/register-groups';
import { withEdition } from '../edition-decorator';
import { DEMO_BOOKINGS, Screen, screenParams, withRetailOrder } from '../pos/screen-helpers';

/**
 * Prototypes / Alt / Register categories
 *
 * **Weston's Dec 17 feedback on the real register, in Alt.** The current Birdie (V1 → V2) is
 * untouched: it keeps its wall of colour blocks.
 *
 * - **Categories always on screen.** The top-level groups (Favorites, Golf, Golf shop, Snack bar,
 *   High speed, Combos, then Gift card) sit in a side rail on the right, or as pills across the
 *   top. Going from "golf shop, range balls" to "snack bar, candy" is one tap, not back, back,
 *   back. The open group's subgroups (its product categories) are chips above its items.
 * - **Color as a dot.** Each group has one color, shown as a dot on its rail entry or pill and on
 *   every one of its items' tiles. Tiles are white instead of a colour wash.
 * - **Favorites first.** What this register rings most: Register 1 at the pro shop counter. Each
 *   register profile would have its own set (`FAVORITES_BY_REGISTER`); only this one is wired.
 * - **Keypad.** Below the groups (or at the end of the pills): key a custom amount where the items
 *   sit, pick the group it rings under, and add it to the order. `#/register/Keypad`.
 * - **The switch.** Register top bar › Categories: Side rail | Top pills (default Side rail). In a
 *   link: `?cats=rail` or `?cats=pills`.
 *
 * Reports don't change: every item still reports under its product category.
 */
const meta = {
  title: 'Prototypes/Alt/Register categories',
  decorators: [withEdition('alt')],
  parameters: { ...screenParams },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** Pins the categories layout for a story (the prototype reads `?cats=` instead). */
const withLayout =
  (layout: CategoryLayout): Decorator =>
  (Story) => (
    <CategoryLayoutProvider layout={layout}>
      <Story />
    </CategoryLayoutProvider>
  );

const groupEntry = (root: HTMLElement, key: string) => root.querySelector<HTMLElement>(`[data-alt-group="${key}"]`)!;

export const SideRailFavorites: Story = {
  name: 'Side rail with Favorites open',
  globals: { device: 'clover-mini' },
  decorators: [withLayout('rail')],
  parameters: {
    docs: {
      description: {
        story:
          'The register opens on Favorites, the 15 things the pro shop counter rings most, with every group in a rail on the right instead of the wall of colour blocks. Each tile carries its group’s color as a dot.',
      },
    },
  },
  render: () => <Screen initialState={{ bookings: DEMO_BOOKINGS, view: 'pos', currentCategory: FAVORITES }} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('[data-alt-rail]')).not.toBeNull());
    await expect(groupEntry(canvasElement, FAVORITES)).toHaveAttribute('aria-current', 'true');
    await expect(canvasElement.querySelectorAll('[data-tile-dot]').length).toBe(15);
  },
};

export const SideRailSubgroup: Story = {
  name: 'Side rail inside a subgroup',
  globals: { device: 'clover-mini' },
  decorators: [withLayout('rail')],
  parameters: {
    docs: {
      description: {
        story:
          'Golf shop › Golf balls, with an order on the rail. The rest of Golf shop is one chip away above the items, and Snack bar is one tap away in the rail: no going back first.',
      },
    },
  },
  render: () => <Screen initialState={withRetailOrder({ currentCategory: 'GOLF BALLS' })} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(groupEntry(canvasElement, 'Golf shop')).toHaveAttribute('aria-current', 'true'));
    await expect(canvasElement.querySelector('[data-alt-subgroup="GOLF BALLS"]')).toHaveAttribute('aria-pressed', 'true');
    // One tap to another group, from inside a subgroup.
    await userEvent.click(groupEntry(canvasElement, 'Snack bar'));
    await waitFor(() => expect(canvas.getByText('Candy Bar')).toBeVisible());
    await expect(groupEntry(canvasElement, 'Snack bar')).toHaveAttribute('aria-current', 'true');
    // And back where it was, one tap again.
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-alt-subgroup="DRINKS"]')!);
    await waitFor(() => expect(canvas.getByText('Gatorade')).toBeVisible());
  },
};

export const TopPills: Story = {
  name: 'Top pills',
  globals: { device: 'clover-mini' },
  decorators: [withLayout('pills')],
  parameters: {
    docs: {
      description: {
        story:
          'The same groups as pills across the top, for clubs that would rather give the items the full width. Snack bar is open with all of its subgroups under headings.',
      },
    },
  },
  render: () => <Screen initialState={{ bookings: DEMO_BOOKINGS, view: 'pos', currentCategory: 'Snack bar' }} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('[data-alt-pills]')).not.toBeNull());
    await expect(canvasElement.querySelector('[data-alt-rail]')).toBeNull();
    await expect(canvasElement.querySelectorAll('[data-alt-subgroup-section]').length).toBe(3);
  },
};

export const Keypad: Story = {
  name: 'Keypad',
  globals: { device: 'clover-mini' },
  decorators: [withLayout('rail')],
  parameters: {
    docs: {
      description: {
        story:
          'The keypad, one tap from the rail: key a custom order where the items sit instead of opening a dialog. Cents first, like every amount on the terminal, so 1, 2, 5, 0 reads $12.50. Ring it under a group to name the line, set a quantity, and add it to the order.',
      },
    },
  },
  render: () => <Screen initialState={{ bookings: DEMO_BOOKINGS, view: 'pos', currentCategory: 'Snack bar' }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(groupEntry(canvasElement, 'Snack bar')).toHaveAttribute('aria-current', 'true'));
    await userEvent.click(groupEntry(canvasElement, KEYPAD));
    await waitFor(() => expect(canvasElement.querySelector('[data-alt-keypad]')).not.toBeNull());
    await expect(groupEntry(canvasElement, KEYPAD)).toHaveAttribute('aria-current', 'true');
    for (const k of ['1', '2', '5', '0']) await userEvent.click(canvasElement.querySelector<HTMLElement>(`[data-alt-keypad] [data-key="${k}"]`)!);
    await expect(canvasElement.querySelector('[data-keypad-readout]')).toHaveTextContent('$12.50');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-keypad-group="Snack bar"]')!);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-keypad-add]')!);
    await waitFor(() => expect(canvas.getAllByText('Snack bar · custom').length).toBeGreaterThan(0));
    await expect(canvasElement.querySelector('[data-keypad-readout]')).toHaveTextContent('$0.00');
  },
};

export const LargeDisplay: Story = {
  name: 'Large display',
  globals: { device: 'large-display' },
  decorators: [withLayout('rail')],
  parameters: {
    docs: {
      description: {
        story:
          'On the 1920×1080 display the rail and its entries grow and the tiles go seven to a row, so a whole group fits without scrolling far.',
      },
    },
  },
  render: () => <Screen initialState={withRetailOrder({ currentCategory: 'Golf shop' })} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(groupEntry(canvasElement, 'Golf shop')).toHaveAttribute('aria-current', 'true'));
    await expect(canvasElement.querySelectorAll('[data-alt-subgroup-section]').length).toBe(5);
  },
};
