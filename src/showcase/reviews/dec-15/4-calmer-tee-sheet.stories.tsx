import type { Meta, StoryObj } from '@storybook/react-vite';
import { TeeSheetMock } from './TeeSheetMock';

/**
 * Reviews › Dec 15 — **4. A calmer tee sheet, with the time on each course.**
 *
 * Jarrette: "I definitely don't like all the contrast on this screen… black, white, black, white,
 * blue… it makes your eye compete." Weston agreed: the pass was about function, the colors can be
 * cleaned up. And Jarrette again: "we still haven't solved the problem of putting the times on each
 * column", so on a multi-course sheet nobody has to look all the way left.
 *
 * Mockups of a slice of the sheet at the Clover Mini's width, the same bookings in each.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/4. A calmer tee sheet',
  id: 'reviews-dec-15-4-a-calmer-tee-sheet',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const TWO = ['Championship · Front 9', 'Championship · Back 9'];
const THREE = ['Ponds', 'Front Valley', 'Rolling'];

/** **Today's palette.** Solid dark-green paid chips, navy striped blocks, a black Register button. */
export const TodaysPalette: Story = { render: () => <TeeSheetMock palette="today" courses={TWO} /> };

/**
 * **Calm (proposal).** Paid chips tonal with a green edge, open ones white, blocks a light gray hatch,
 * the Register button outlined. Status still reads at a glance; nothing else shouts.
 */
export const Calm: Story = { render: () => <TeeSheetMock palette="calm" courses={TWO} /> };

/** **The time on each course (proposal), two courses.** 54px a course; slots stay wide enough for names. */
export const TimeOnEachCourse: Story = { render: () => <TeeSheetMock palette="calm" courses={TWO} timesEach /> };

/**
 * **…and where it does not fit: three nines.** Repeating the time drops slots under the name line on a
 * Clover Mini, so there the proposal keeps one time column, pinned while the sheet scrolls sideways.
 */
export const ThreeNinesTimeOnEach: Story = { render: () => <TeeSheetMock palette="calm" courses={THREE} timesEach /> };
