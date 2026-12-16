import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { CustomRegister } from './CustomRegister';
import { PAGE_LIBRARY } from './layout-data';

/**
 * Reviews › Dec 15 › Justin’s proposal — **A · Register pages.**
 *
 * Today’s register, with one change: the item grid becomes a page the club sets up. The live order
 * rail stays on the left, expanded and inert, exactly as the app draws it. The page list sits on the
 * right: Favorites, Check in, Golf shop, Snack bar, with All items at the bottom. Each page is a fixed
 * 5 × 4 grid. The pencil on the open page turns the register into layout setup: ✕ takes a tile off,
 * + adds one from the catalog, drag (mouse) or tap-then-tap (touch) moves it, and the right column
 * names the page, colors it and fills the empty slots from a product category. Up to seven pages; the
 * changes apply to this register only. Tapping a tile rings it into the live order. **Keypad**, at the
 * bottom of the page list, keys in a custom item, and the **Open item** tile opens the same keypad.
 *
 * The shortcut into setup: on the tablet, a long press on an empty slot opens layout setup with the
 * catalog open for that slot. The prototype stands in a double-click for the long press.
 *
 * Every item is the register’s real catalog item and photo, at the Clover Mini’s 1280 × 800.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/Justin’s proposal/A · Register pages',
  id: 'reviews-dec-15-justins-proposal-a-register-pages',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** **In use.** Favorites open: the counter’s everyday items, three actions on the last row. Tap a tile and it rings into the order on the left. */
export const InUse: Story = {
  render: () => <CustomRegister />,
  play: async ({ canvasElement }) => {
    const rail = () => canvasElement.querySelector<HTMLElement>('[data-live-order-rail]')!;
    await expect(rail().hasAttribute('inert')).toBe(true);
    await expect(rail().textContent).not.toContain('Water');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-tile="Water"]')!);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-tile="Water"]')!);
    await waitFor(() => expect(rail().textContent).toContain('Water'));
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-page="Snack bar"]')!);
    await expect(canvasElement.querySelector('[data-page-grid="Snack bar"]')).toBeTruthy();
  },
};

/**
 * **Keypad.** At the bottom of the page list, above All items: key in a custom item. Digits fill from
 * the right (5, 5, 0 is $5.50), the name is optional, and **Reports under** keeps it in a real product
 * category. It goes on the order as its own line, never merged with another custom item.
 */
export const Keypad: Story = {
  render: () => <CustomRegister />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const rail = () => canvasElement.querySelector<HTMLElement>('[data-live-order-rail]')!;
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-page="Keypad"]')!);
    for (const k of ['1', '2', '0', '0']) await userEvent.click(canvasElement.querySelector<HTMLElement>(`[data-key="${k}"]`)!);
    await expect(canvasElement.querySelector('[data-keypad-amount]')!.textContent).toBe('$12.00');
    await userEvent.type(c.getByRole('textbox', { name: 'Item name' }), 'Club cleaning');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-keypad-add]')!);
    await waitFor(() => expect(rail().textContent).toContain('Club cleaning'));
  },
};

/**
 * **Open item.** The Open item tile on a page opens the same keypad in a dialog, for the custom item
 * that comes up mid-sale without leaving the page.
 */
export const OpenItem: Story = {
  render: () => <CustomRegister />,
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument;
    const rail = () => canvasElement.querySelector<HTMLElement>('[data-live-order-rail]')!;
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-page-grid] [data-tile="Open item"]')!);
    await waitFor(() => expect(doc.querySelector('[data-open-item-dialog]')).toBeTruthy());
    const dlg = doc.querySelector<HTMLElement>('[data-open-item-dialog]')!;
    for (const k of ['8', '0', '0']) await userEvent.click(dlg.querySelector<HTMLElement>(`[data-key="${k}"]`)!);
    await userEvent.click(dlg.querySelector<HTMLElement>('[data-keypad-add]')!);
    await waitFor(() => expect(rail().textContent).toContain('Custom item'));
  },
};

/**
 * **Long press an empty slot.** On the tablet, a long press on any empty slot opens layout setup with the
 * catalog already open for that slot: pick an item and it lands right there. A plain tap still does
 * nothing, so a stray touch during a sale can't change the page. In this prototype, double-click an empty
 * slot to stand in for the long press.
 */
export const LongPressEmptySlot: Story = {
  name: 'Long press an empty slot',
  render: () => <CustomRegister />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const grid = () => canvasElement.querySelector('[data-page-grid]')!;
    await expect(canvasElement.querySelector('[data-custom-register="setup"]')).toBeNull();
    const slot = grid().querySelector<HTMLElement>('[data-empty-slot]')!;
    await userEvent.click(slot);
    await expect(canvasElement.querySelector('[data-custom-register="setup"]')).toBeNull();
    await userEvent.dblClick(slot);
    await waitFor(() => expect(canvasElement.querySelector('[data-custom-register="setup"]')).toBeTruthy());
    await userEvent.click(await body.findByRole('button', { name: /Coffee/ }));
    await waitFor(() => expect(grid().querySelector('[data-tile="Coffee"]')).toBeTruthy());
  },
};

/**
 * **Layout setup.** What the pencil opens. Take Beer off, add Coffee to an empty slot, move Hot Dog by
 * tapping it and then an empty slot, and Done.
 */
export const LayoutSetup: Story = {
  render: () => <CustomRegister startInSetup />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const grid = () => canvasElement.querySelector('[data-page-grid]')!;
    await expect(canvasElement.querySelector('[data-custom-register="setup"]')).toBeTruthy();

    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-remove="Beer Domestic"]')!);
    await expect(grid().querySelector('[data-tile="Beer Domestic"]')).toBeNull();

    await userEvent.click(grid().querySelector<HTMLElement>('[data-empty-slot]')!);
    await userEvent.click(await body.findByRole('button', { name: /Coffee/ }));
    await waitFor(() => expect(grid().querySelector('[data-tile="Coffee"]')).toBeTruthy());

    const hotDog = () => grid().querySelector<HTMLElement>('[data-tile="Hot Dog"]')!;
    const before = [...grid().children].findIndex((el) => el.contains(hotDog()));
    await userEvent.click(hotDog());
    await expect(hotDog().getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(grid().querySelector<HTMLElement>('[data-empty-slot]')!);
    const after = [...grid().children].findIndex((el) => el.contains(hotDog()));
    await expect(after).not.toBe(before);

    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-done]')!);
    await expect(canvasElement.querySelector('[data-custom-register="use"]')).toBeTruthy();
  },
};

/** **A new page.** Add page, name it, pick a color, and fill the empty slots from Drinks in one tap. */
export const NewPage: Story = {
  render: () => <CustomRegister startInSetup />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-add-page]')!);
    const name = c.getByLabelText('Page name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Turn');
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-page-color]')!);
    await userEvent.click(await body.findByRole('radio', { name: 'Teal' }));
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-fill-from]')!);
    await userEvent.click(await body.findByRole('button', { name: 'Drinks' }));
    await expect(canvasElement.querySelector('[data-page-grid="Turn"] [data-tile="Gatorade"]')).toBeTruthy();
    await expect(canvasElement.querySelector('[data-page="Turn"]')).toBeTruthy();
  },
};

/** **Every page the club has**, on one register: Favorites, Check in, Golf shop, Snack bar, Range, Beverage cart. */
export const SixPages: Story = {
  render: () => <CustomRegister pages={PAGE_LIBRARY} initialPage="golf-shop" />,
};

/** **No colors.** The same register for a club that wants it plain: no dots in the rail or on tiles. */
export const NoColors: Story = {
  render: () => <CustomRegister colorMode="none" initialPage="golf-shop" />,
};
