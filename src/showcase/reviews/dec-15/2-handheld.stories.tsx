import type { Meta, StoryObj } from '@storybook/react-vite';
import { withEdition } from '../../edition-decorator';
import { MobileStory, mobileMeta } from '../../pos-mobile/mobile-helpers';
import { HandheldMock } from './HandheldMock';

/**
 * Reviews › Dec 15 — **2. The handheld without the rainbow.**
 *
 * On the Quest's register, Jarrette and Jonathan liked the layout and not the color: "Get rid of all the
 * rainbow stuff… it takes away from it." Jonathan: everything else "looks so professional", the tiles
 * look homemade; a softer color would help. Two ways, both keeping the operator's color as a small dot:
 *
 * - **A · White list** — the categories as rows; twice as many on one screen.
 * - **B · Pills over the items** — the tablet proposal on the phone, one tap between groups.
 *
 * The first story is today's live handheld; the others are mockups at the Quest's 360 × 800 with the
 * real catalog and photos.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/2. Handheld without the rainbow',
  id: 'reviews-dec-15-2-handheld-without-the-rainbow',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** **Today.** The live handheld register: a grid of rainbow category tiles. */
export const Today: Story = {
  decorators: [withEdition('current-mobile')],
  parameters: { ...mobileMeta.parameters },
  render: () => <MobileStory tab="register" />,
};

/** **A · White list (recommended).** Rows with the color as a dot and the count on the right. */
export const WhiteList: Story = {
  render: () => <HandheldMock layout="list" />,
};

/** **B · Pills over the items.** The same pills as the tablet proposal; the items are one tap away. */
export const PillsOverTheItems: Story = {
  render: () => <HandheldMock layout="pills" />,
};
