import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import { GlanceTeeSheet } from './GlanceTeeSheet';
import { OpenSlotFinder } from './OpenSlotFinder';

/**
 * Reviews › Dec 15 › Tee sheet at a glance — **C · Find an opening.**
 *
 * The rail starts from the phone call instead of the picture: "four of us, 18 holes, around 10?"
 * Staff set players, 9 or 18, and a time, and the rail lists the closest openings, already checked
 * against the club's rules: 18 holes only before 3 PM and only where the group can make the turn
 * (held automatically on a rotation's first nine, otherwise the next nine needs room 2 h 08 later),
 * the short course 9 holes only, crossover holds left out unless staff include them.
 *
 * The ribbon at the top is the 10,000-foot view of the answer: every opening that fits, on every
 * course, across the day. Tap it or a result and the sheet jumps there.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/Tee sheet at a glance/C · Find an opening',
  id: 'reviews-dec-15-tee-sheet-at-a-glance-c-find-an-opening',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const sheet = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-glance-sheet]')!;
const first = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-opening]');

/** **The phone call.** Two players, 9 holes, around 4 PM: tap the closest opening and the sheet goes there. */
export const PhoneCall: Story = {
  render: () => <GlanceTeeSheet railTitle="Find an opening" railIcon="person_search" railWidth={320} rail={(api) => <OpenSlotFinder api={api} defaults={{ party: 2, holes: 9, around: 16 * 60 }} />} />,
  play: async ({ canvasElement }) => {
    const o = first(canvasElement)!;
    const id = o.dataset.opening!;
    await userEvent.click(o);
    await waitFor(() => expect(sheet(canvasElement).dataset.focus).toBe(id));
  },
};

/** **18 holes around 4 PM.** After 3 PM the nines are 9 holes only, so golfers can finish: the rail says so and offers the closest 18-hole times before 3. */
export const EighteenLate: Story = {
  render: () => <GlanceTeeSheet railTitle="Find an opening" railIcon="person_search" railWidth={320} rail={(api) => <OpenSlotFinder api={api} defaults={{ party: 4, holes: 18, around: 16 * 60 }} />} />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-opening]')).toBeTruthy();
    const late = [...canvasElement.querySelectorAll<HTMLElement>('[data-opening]')].map((e) => +e.dataset.opening!.split('-')[1]);
    await expect(late.every((t) => t < 15 * 60)).toBe(true);
    await expect(canvasElement.querySelector('[data-finder-rule]')).toBeTruthy();
  },
};

/** **Squeeze one in.** Include crossover holds: seats kept for turning groups join the results, marked staff only. */
export const CrossoverHolds: Story = {
  render: () => <GlanceTeeSheet railTitle="Find an opening" railIcon="person_search" railWidth={320} rail={(api) => <OpenSlotFinder api={api} defaults={{ party: 4, holes: 9, around: 14 * 60 }} />} />,
  play: async ({ canvasElement }) => {
    const before = canvasElement.querySelector('[data-finder-count]')!.textContent!;
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-include-holds]')!);
    await waitFor(() => expect(canvasElement.querySelector('[data-finder-count]')!.textContent).not.toBe(before));
  },
};
