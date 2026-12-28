import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test';
import { TimeSelectMock } from './TimeSelectMock';

/**
 * Reviews › Dec 28 — **Selecting several times.**
 *
 * On the Dec 23 call Weston asked for options for picking several tee times at once, such as 3:12,
 * 3:20 and 3:28. Birdie does it with a long press today, and Buck has checkboxes, which suit a
 * tablet less well. These are three ways to do it on the same part of the sheet. Try each one here
 * with a mouse, or on a tablet with a finger: pick a few rows, then press **Block**, **Add note** or
 * **Override price** and the rows change. **Start over** clears them.
 *
 * **Recommended: A.** It is what staff already do, it needs no new button, and the row menu has
 * the same thing written out for anyone who doesn't know to hold. **A is also live in
 * the Alt prototype**, on the whole tee sheet: see Prototypes › Alt › Selecting several times.
 */
const meta = {
  title: 'Reviews/Dec 28 – Feedback from the Dec 23 call/Selecting several times',
  id: 'reviews-dec-28-selecting-several-times',
  component: TimeSelectMock,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof TimeSelectMock>;

export default meta;
type Story = StoryObj<typeof meta>;

const count = (el: HTMLElement) => el.querySelector('[data-time-count]')?.textContent;

/**
 * **A · Hold a time, then tap the others (recommended).** Right-click starts it too, so a mouse and
 * a finger work the same way. A normal tap still opens the row menu, which has **Select several
 * times** in it. The cost: holding has to be learned, or found in the menu.
 */
export const HoldThenTap: Story = {
  name: 'A · Hold, then tap',
  args: { mode: 'hold' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    fireEvent.contextMenu(c.getByRole('button', { name: '3:12 PM' }));
    await userEvent.click(await c.findByRole('button', { name: '3:20 PM' }));
    await userEvent.click(c.getByRole('button', { name: '3:28 PM' }));
    await expect(count(canvasElement)).toBe('3 times');
    await userEvent.click(c.getByRole('button', { name: 'Block' }));
    // Three times on two courses, less the one cell that has a party in it.
    await expect(c.getAllByText('Blocked')).toHaveLength(5);
  },
};

/**
 * **B · A Select times button.** The easiest to find, and nothing to learn. The cost: one more
 * control on a toolbar that was just simplified, and one more press every time.
 */
export const SelectButton: Story = {
  name: 'B · Select times button',
  args: { mode: 'button' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: 'Select times' }));
    for (const t of ['3:12 PM', '3:20 PM', '3:28 PM']) await userEvent.click(c.getByRole('button', { name: t }));
    await expect(count(canvasElement)).toBe('3 times');
  },
};

/**
 * **C · Drag down the times.** The fastest for times in a row. The costs: on a touchscreen the time
 * column can no longer be used to scroll, and times that aren't next to each other still have to be
 * tapped afterwards.
 */
export const DragDown: Story = {
  name: 'C · Drag down the times',
  args: { mode: 'drag' },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const from = c.getByRole('button', { name: '3:12 PM' });
    const to = c.getByRole('button', { name: '3:28 PM' }).getBoundingClientRect();
    fireEvent.pointerDown(from, { button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(from, { clientX: to.left + 10, clientY: to.top + 10 });
    fireEvent.pointerUp(from);
    await waitFor(() => expect(count(canvasElement)).toBe('3 times'));
  },
};
