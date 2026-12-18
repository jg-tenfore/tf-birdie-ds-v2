import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import { withEdition } from '../edition-decorator';
import { Screen, atVenue } from '../pos/screen-helpers';
import { DEFAULT_SETUP, SAME_SETUP, type TeeSetup } from '../../pos/alt/twenty-seven/day27';
import { TwentySevenOptionsProvider } from '../../pos/alt/twenty-seven/options';

/**
 * Alt, Dec 17, 2026: **the 27-hole tee sheet**, from Weston's feedback on the Dec 15 review
 * (Tee sheet at a glance), built so he can send it to a client.
 *
 * - **All three nines side by side, each on its own tee times.** Ponds every 8 minutes from 6:00,
 *   Valley every 10 from 6:00, Rolling every 8 from 6:30. The sheet is drawn to one clock, so the same
 *   time sits at the same height on every nine; each row shows its own tee time.
 * - **The rotation, in words.** The strip under the toolbar lists the day's rotations and marks the
 *   one in force; each nine's header says what that nine is doing at the top of the view
 *   ("Turning to Valley · until 9:52 AM") and what comes next.
 * - **Turning groups, crossovers and holds you can tell apart.** A turning 18 has a striped tab in the
 *   color of the nine it turns to and says when (→ VAL 8:10). Crossovers are solid stripes in the color
 *   of the nine they come from, boxed between two dark lines; held seats are hatched and say HOLD.
 * - **Tee times** in the toolbar sets each nine's interval and first tee time. In the prototype it goes
 *   into the link: `?intervals=8,10,8&starts=6:00,6:00,6:30`.
 * - **At a glance** opens the heat-map rail (Dec 15, option A); tap a cell to jump the sheet there.
 *
 * Alt only, at the three-nines club: the current prototype and every other club keep the standard
 * tee sheet. Invented data on the Clover Mini.
 */
const meta = {
  title: 'Prototypes/Alt/27-hole tee sheet',
  parameters: { layout: 'fullscreen' },
  decorators: [withEdition('alt')],
  globals: { device: 'clover-mini' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const sheet27 = (setup: TeeSetup, startAt?: number) => (
  <TwentySevenOptionsProvider value={{ setup, startAt, railOpen: true }}>
    <Screen initialState={atVenue('three-nines')} />
  </TwentySevenOptionsProvider>
);

const root = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-twenty-seven]')!;
const phaseOf = (el: HTMLElement, nine: string) => el.querySelector<HTMLElement>(`[data-course-head27="${nine}"] [data-phase]`)!;

/** The day just after 1 PM on 8, 10 and 8-minute tee times. Ponds is taking Rolling's crossovers; tap the Ponds to Valley card to see the morning rotation. */
export const DefaultDay: Story = {
  name: 'Default day',
  render: () => sheet27(DEFAULT_SETUP),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(root(canvasElement)).toBeTruthy());
    await expect(root(canvasElement).dataset.setup).toBe('8,10,8|6:00,6:00,6:30');
    await expect(canvasElement.querySelector('[data-heat-map]')).toBeTruthy();
    await expect(phaseOf(canvasElement, 'ponds').dataset.phaseLabel).toMatch(/^Crossovers from Rolling/);
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-rotation-card="ponds-valley"]')!);
    await waitFor(() => expect(root(canvasElement).dataset.focus).toBe('ponds-360'));
    await waitFor(() => expect(phaseOf(canvasElement, 'ponds').dataset.phaseLabel).toBe('Turning to Valley · until 9:52 AM'));
    // A 6:08 Ponds group lands on Valley's 8:20 tee time (6:08 + 2 h 08 = 8:16, next 10-minute time).
    await expect(canvasElement.querySelector('[data-row27="valley-500"]')!.getAttribute('data-band')).toBe('ponds');
  },
};

/** At a glance open at 3:30 PM. Every nine's header now reads 9 holes only from 3:00 PM, and the morning rotations in the strip have faded. */
export const LateInTheDay: Story = {
  name: 'Late in the day',
  render: () => sheet27(DEFAULT_SETUP, 15 * 60 + 30),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(root(canvasElement)).toBeTruthy());
    for (const nine of ['ponds', 'valley', 'rolling']) await expect(phaseOf(canvasElement, nine).dataset.phaseLabel).toBe('9 holes only from 3:00 PM');
    await expect(canvasElement.querySelector<HTMLElement>('[data-rotation-card="nine-only"]')!.dataset.state).toBe('now');
    await expect(canvasElement.querySelector<HTMLElement>('[data-rotation-card="ponds-valley"]')!.dataset.state).toBe('past');
  },
};

/** For comparison, every nine on 8-minute tee times from 6:00, like the Dec 15 review. The rows line up across the nines again. */
export const SameIntervals: Story = {
  name: 'Same intervals',
  render: () => sheet27(SAME_SETUP),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(root(canvasElement)).toBeTruthy());
    await expect(root(canvasElement).dataset.setup).toBe('8,8,8|6:00,6:00,6:00');
    const top = (id: string) => canvasElement.querySelector<HTMLElement>(`[data-row27="${id}"]`)!.style.top || getComputedStyle(canvasElement.querySelector<HTMLElement>(`[data-row27="${id}"]`)!).top;
    await expect(top('ponds-784')).toBe(top('valley-784'));
    await expect(top('valley-784')).toBe(top('rolling-784'));
  },
};
