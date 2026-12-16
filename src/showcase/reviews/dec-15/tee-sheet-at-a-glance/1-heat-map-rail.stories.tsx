import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import { GlanceTeeSheet } from './GlanceTeeSheet';
import { HeatMapRail } from './HeatMapRail';

/**
 * Reviews › Dec 15 › Tee sheet at a glance — **A · Heat map rail.**
 *
 * The view the client said they can't switch without, on the right of Birdie's tee sheet. One
 * narrow column per nine and one for the short course, a cell for every seat, the whole day from
 * 6 AM to 7 PM with nothing to scroll. It is the sheet zoomed all the way out.
 *
 * - **Tap a cell** and the sheet jumps to that course and time, and the row flashes. A caller asks
 *   "anything at 4 on the short course?": one tap, no scrolling.
 * - **The time column is a scrollbar.** The dark thumb and the outlined box show the slice of the day
 *   the sheet is on; drag the column to move it. A wheel or trackpad over the map scrolls the sheet.
 * - **Crossover bands** on the nine that receives them sit between two black lines, tinted the
 *   color of the nine the groups come from. Dashed HOLD seats on the sheet are kept for turning
 *   groups and are staff only.
 * - **Familiar colors** switches to the client's current key (purple booked, yellow 18, green 9),
 *   so staff keep the habit while they learn the new sheet.
 * - **At a glance** in the toolbar hides the rail and gives the sheet its width back.
 *
 * Invented data on the Clover Mini’s 1280 × 800. Three nines on two rotations (Ponds → Valley,
 * Rolling → Ponds) and a short course on 10-minute times.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/Tee sheet at a glance/A · Heat map rail',
  id: 'reviews-dec-15-tee-sheet-at-a-glance-a-heat-map-rail',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const sheet = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-glance-sheet]')!;

/** **The day at a glance.** The rail is open; the outlined box is where the sheet is. Tap Valley at 4:32 PM to jump there. */
export const AtAGlance: Story = {
  render: () => <GlanceTeeSheet railTitle="At a glance" railIcon="view_column" railWidth={260} rail={(api) => <HeatMapRail api={api} />} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-heat-map]')).toBeTruthy();
    await userEvent.click(canvasElement.querySelector<SVGElement>('[data-heat-row="valley-992"]')! as unknown as HTMLElement);
    await waitFor(() => expect(sheet(canvasElement).dataset.focus).toBe('valley-992'));
    await waitFor(() => expect(canvasElement.querySelector('[data-cell="valley-992"][data-focused="true"]')).toBeTruthy());
  },
};

/** **The phone call.** "Anything at 4 on the short course?" One tap on the PAR 3 column switches the sheet to the short course and lands on 4:00 PM. */
export const ShortCourseCall: Story = {
  render: () => <GlanceTeeSheet railTitle="At a glance" railIcon="view_column" railWidth={260} rail={(api) => <HeatMapRail api={api} />} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(canvasElement.querySelector<SVGElement>('[data-heat-row="short-960"]')! as unknown as HTMLElement);
    await waitFor(() => expect(sheet(canvasElement).dataset.glanceView).toBe('short'));
    await waitFor(() => expect(sheet(canvasElement).dataset.focus).toBe('short-960'));
  },
};

/** **Familiar colors.** The client's current key on Birdie's map: purple booked, yellow checked in for 18, green for 9, blue blocks. */
export const FamiliarColors: Story = {
  render: () => <GlanceTeeSheet railTitle="At a glance" railIcon="view_column" railWidth={260} rail={(api) => <HeatMapRail api={api} defaultPalette="familiar" />} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-heat-map]')!.getAttribute('data-palette')).toBe('familiar');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-palette-option="birdie"]')!);
    await expect(canvasElement.querySelector('[data-heat-map]')!.getAttribute('data-palette')).toBe('birdie');
  },
};

/** **Rail closed.** At a glance off: the sheet gets its full width back. Tap the button to bring the map back. */
export const RailClosed: Story = {
  render: () => <GlanceTeeSheet defaultOpen={false} railTitle="At a glance" railIcon="view_column" railWidth={260} rail={(api) => <HeatMapRail api={api} />} />,
  play: async ({ canvasElement }) => {
    await expect(sheet(canvasElement).dataset.glanceOpen).toBe('false');
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-glance-toggle]')!);
    await waitFor(() => expect(canvasElement.querySelector('[data-heat-map]')).toBeTruthy());
  },
};
