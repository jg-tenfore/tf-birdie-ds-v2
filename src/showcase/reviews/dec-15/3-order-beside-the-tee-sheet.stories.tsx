import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { SpaceBudget } from './SpaceBudget';
import { TeeSheetMock } from './TeeSheetMock';

/**
 * Reviews › Dec 15 — **3. The order beside the tee sheet.**
 *
 * Weston showed building an order on the tee sheet without leaving it: add a player, pay, the next one.
 * Everyone liked how it looks ("so much better than what we have now"). The debate was room:
 *
 * - Jarrette: "Horizontal real estate is so important on this tee sheet"; clubs have asked for more
 *   tee times and uncut names for eleven years. Overlay the order rather than squeeze the sheet.
 * - Weston: covering groups loses what is actually on the sheet.
 * - Jarrette again: the reservation panel sliding over from the right is right (you are focused on one
 *   group); for the order "you kind of need both".
 * - Agreed: the order is **off until something is on it**, because a clerk mostly works the sheet.
 *
 * The table works the numbers with the app's own widths, for each device and course count.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/3. The order beside the tee sheet',
  id: 'reviews-dec-15-3-the-order-beside-the-tee-sheet',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/**
 * **How much sheet is left.** With an 18-hole course the order can push on every device. Two courses
 * on an iPad, or three nines on a Clover Mini, cut names, so there the order should overlay instead.
 */
export const HowMuchSheetIsLeft: Story = {
  render: () => <SpaceBudget />,
  play: async ({ canvasElement }) => {
    const proposal = (row: string) => canvasElement.querySelector<HTMLElement>(`[data-budget-row="${row}"]`)!.dataset.proposal;
    await expect(proposal('1280-1')).toBe('push');
    await expect(proposal('1280-3')).toBe('overlay');
    await expect(proposal('1180-2')).toBe('overlay');
    await expect(proposal('1920-3')).toBe('push');
  },
};

/** **18 holes: the order pushes (as today).** Slots stay wide enough for every name, and no group is covered. */
export const EighteenHolesPushes: Story = {
  render: () => <TeeSheetMock palette="calm" courses={['Championship · Front 9']} order="push" />,
};

/** **Three nines, pushing: names cut off.** What Jarrette and Jonathan are worried about. */
export const ThreeNinesPushing: Story = {
  render: () => <TeeSheetMock palette="calm" courses={['Ponds', 'Front Valley', 'Rolling']} order="push" />,
};

/** **Three nines: the order overlays (proposal).** The sheet keeps its width; the order sits on top until it is paid. */
export const ThreeNinesOverlays: Story = {
  render: () => <TeeSheetMock palette="calm" courses={['Ponds', 'Front Valley', 'Rolling']} order="overlay" />,
};
