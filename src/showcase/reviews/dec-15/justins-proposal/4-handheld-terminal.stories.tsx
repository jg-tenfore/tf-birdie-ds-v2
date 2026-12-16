import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Box } from '@mui/material';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { md3 } from '../../../../theme/tokens';
import { HandheldRegister } from './HandheldRegister';
import { pagesById } from './layout-data';

/**
 * Reviews › Dec 15 › Justin’s proposal — **D · Handheld terminal.**
 *
 * The custom pages, honored on the handheld. Built from the phone app’s own top app bar, navigation
 * bar and bottom sheet, at the 402 × 797 phone canvas (the **Device** toolbar sizes it to a Quest or a
 * Clover Flex).
 *
 * - **Pages** is the register’s pages, same order. A phone is three tiles wide, so each page is read row
 *   by row from the register’s 5 × 4 grid and the empty slots close up. Pages are set up on the counter
 *   register or in the back office; the handheld follows. There is no layout setup on the phone.
 * - **Library** searches the whole catalog, or browses product categories down to an item.
 * - **Keypad** keys in a custom item: amount, an optional name, and the category it reports under.
 * - **Review sale** opens the current sale. Tap a line for quantity; removing takes two taps.
 *
 * Only the Register changes. Tee Sheet, People and More are today’s phone app.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/Justin’s proposal/D · Handheld terminal',
  id: 'reviews-dec-15-justins-proposal-d-handheld-terminal',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const OnScrim = ({ children }: { children: ReactNode }) => (
  <Box sx={{ minHeight: '100vh', bgcolor: md3.scrim, display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2 }}>{children}</Box>
);

/** **Pages.** The pro shop handheld with the counter’s four pages. Tap a tile and it’s on the sale; the chips switch pages. */
export const Pages: Story = {
  render: () => (
    <OnScrim>
      <HandheldRegister />
    </OnScrim>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByRole('button', { name: 'No items yet' })).toBeDisabled();
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-handheld-grid] [data-tile="Water"]')!);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-handheld-grid] [data-tile="Water"]')!);
    await waitFor(() => expect(canvasElement.querySelector('[data-review-sale]')!.textContent).toContain('2 items'));
    await userEvent.click(within(canvasElement.querySelector<HTMLElement>('[data-handheld-page="Snack bar"]')!).getByRole('button'));
    await expect(canvasElement.querySelector('[data-handheld-grid="Snack bar"]')).toBeTruthy();
  },
};

/** **Library.** Search the whole catalog; a tapped row says “Added” for a moment. Or browse a category. */
export const Library: Story = {
  render: () => (
    <OnScrim>
      <HandheldRegister startTab="library" />
    </OnScrim>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.type(c.getByRole('textbox', { name: 'Search all items' }), 'Gat');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-library-item="Gatorade"]')!);
    await expect(canvasElement.querySelector('[data-library-item="Gatorade"]')!.textContent).toContain('Added');
    await waitFor(() => expect(canvasElement.querySelector('[data-review-sale]')!.textContent).toContain('1 item'));
  },
};

/** **Keypad.** A custom item: 5, 5, 0 is $5.50; a name for the receipt; the category it reports under. */
export const Keypad: Story = {
  render: () => (
    <OnScrim>
      <HandheldRegister startTab="keypad" />
    </OnScrim>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    for (const k of ['5', '5', '0']) await userEvent.click(canvasElement.querySelector<HTMLElement>(`[data-key="${k}"]`)!);
    await expect(canvasElement.querySelector('[data-keypad-amount]')!.textContent).toBe('$5.50');
    await userEvent.type(c.getByRole('textbox', { name: 'Item name' }), 'Ball retrieval');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-keypad-add]')!);
    await waitFor(() => expect(canvasElement.querySelector('[data-review-sale]')!.textContent).toContain('1 item'));
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-review-sale]')!);
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText('Ball retrieval')).toBeTruthy();
  },
};

/** **Review sale.** The current sale as a sheet. Tap a line, Remove item, then Confirm remove. */
export const ReviewSale: Story = {
  render: () => (
    <OnScrim>
      <HandheldRegister
        startInReview
        order={[
          { name: 'Water', price: 2.5, qty: 1 },
          { name: 'Hot Dog', price: 5, qty: 1 },
          { name: 'Beer Domestic', price: 5, qty: 2 },
        ]}
      />
    </OnScrim>
  ),
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument;
    await waitFor(() => expect(doc.querySelector('[data-sale-line="Water"]')).toBeTruthy());
    await userEvent.click(doc.querySelector<HTMLElement>('[data-sale-line="Water"]')!);
    await userEvent.click(doc.querySelector<HTMLElement>('[data-remove-line="first"]')!);
    await userEvent.click(doc.querySelector<HTMLElement>('[data-remove-line="confirm"]')!);
    await waitFor(() => expect(doc.querySelector('[data-sale-line="Water"]')).toBeNull());
    await expect(doc.querySelector('[data-sale-line="Hot Dog"]')).toBeTruthy();
  },
};

/** **The beverage cart.** One page, no colors: no page chips, just the cart’s ten items and Open item, with the library and the keypad. */
export const BeverageCart: Story = {
  render: () => (
    <OnScrim>
      <HandheldRegister pages={pagesById(['beverage-cart'])} registerName="Beverage cart" colorMode="none" />
    </OnScrim>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-handheld-page]')).toBeNull();
    await expect(canvasElement.querySelector('[data-handheld-grid="Beverage cart"]')).toBeTruthy();
  },
};
