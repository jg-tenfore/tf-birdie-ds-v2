import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import { GlanceTeeSheet } from './GlanceTeeSheet';
import { DensityRail } from './DensityRail';

/**
 * Reviews › Dec 15 › Tee sheet at a glance — **B · Busy by hour.**
 *
 * The same rail, one level further out. One block per hour per course, shaded by how full it is,
 * with the number written in, so it reads on a small screen and answers the manager's question:
 * where is the day busy, and where is there room?
 *
 * - **The week strip** is the client's day header (% booked for each day of the week); tap a day.
 * - **% booked / Open seats** switches what the blocks say.
 * - **Tap a block** and the sheet jumps to the first open time in that hour on that course.
 * - **Most room left** jumps straight to the emptiest hour still to come.
 * - **The outlined box** is where the sheet is; drag the hour column, or wheel over the grid, to move it.
 *
 * Seats held for crossovers are left out of both numbers, since they can't be sold online or over the phone.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/Tee sheet at a glance/B · Busy by hour',
  id: 'reviews-dec-15-tee-sheet-at-a-glance-b-busy-by-hour',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const sheet = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-glance-sheet]')!;
const render = (mode: 'share' | 'open' = 'share') => () => <GlanceTeeSheet railTitle="Busy by hour" railIcon="bar_chart" railWidth={300} rail={(api) => <DensityRail api={api} defaultMode={mode} />} />;

/** **% booked.** Each hour on each course, shaded by how full it is. Tap Valley at 5 PM to jump to its first open time. */
export const PercentBooked: Story = {
  render: render(),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-density]')).toBeTruthy();
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-density-cell="valley-17"]')!);
    await waitFor(() => expect(sheet(canvasElement).dataset.focus).toMatch(/^valley-10(20|2[0-9]|[3-7][0-9])$/));
  },
};

/** **Open seats.** The same grid counting seats left instead: the number the phone call needs. */
export const OpenSeats: Story = {
  render: render('open'),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-density]')!.getAttribute('data-density-mode')).toBe('open');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-density-option="share"]')!);
    await expect(canvasElement.querySelector('[data-density]')!.getAttribute('data-density-mode')).toBe('share');
  },
};

/** **Another day.** Tap Mon on the week strip: the sheet and the rail load that day. */
export const AnotherDay: Story = {
  render: render(),
  play: async ({ canvasElement }) => {
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-week-day="Mon"]')!);
    await waitFor(() => expect(canvasElement.querySelector('[data-week-day="Mon"]')!.getAttribute('aria-pressed')).toBe('true'));
    await expect(canvasElement.textContent).toContain('Mon, May 18, 2026');
  },
};
