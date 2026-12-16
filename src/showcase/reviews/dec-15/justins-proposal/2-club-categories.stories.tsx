import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { CategoryBuilder } from './CategoryBuilder';

/**
 * Reviews › Dec 15 › Justin’s proposal — **B · Club categories.**
 *
 * The club defines its register categories up front, grouped the way the counter sells: “At the turn”
 * holds a hot dog, a sports drink and a beer. Name, color from the club palette, the items in order.
 * The preview is the register every station gets. Display only: every item still reports under its
 * product category, so accounting doesn’t change (Weston’s “another layer” worry).
 *
 * The color switch covers the Dec 11 split: Dot (Justin), Tint (Jonathan’s softer fill), Off (Jarrette).
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/Justin’s proposal/B · Club categories',
  id: 'reviews-dec-15-justins-proposal-b-club-categories',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** **Dot.** The club’s eight categories; color survives as a dot on the pill and the price. */
export const ColorAsADot: Story = {
  render: () => <CategoryBuilder initialSelected="turn" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-new-category]')!);
    const name = c.getByLabelText('Category name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Rain gear');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-swatch="Blue"]')!);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-add-items]')!);
    await userEvent.click(await body.findByRole('button', { name: /Rain Poncho/ }));
    await userEvent.click(await body.findByRole('button', { name: /Umbrella/ }));
    await userEvent.click(body.getByRole('button', { name: 'Add 2' }));
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-category-items] [data-tile]').length).toBe(2));
    await expect(canvasElement.querySelector('[data-preview-pill="Rain gear"]')).toBeTruthy();
  },
};

/** **Tint.** Jonathan’s softer fill: each pill a light wash of its color, no blocks. */
export const ColorAsATint: Story = {
  render: () => <CategoryBuilder initialColorMode="tint" initialSelected="golf-balls" />,
};

/** **Off.** Exactly Quick Order: white pills, no color anywhere. */
export const NoColor: Story = {
  render: () => <CategoryBuilder initialColorMode="none" initialSelected="gloves-tees" />,
};
