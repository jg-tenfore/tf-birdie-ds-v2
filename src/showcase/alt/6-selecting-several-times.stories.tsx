import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, screen, userEvent, waitFor } from 'storybook/test';
import { withEdition } from '../edition-decorator';
import { Screen, atVenue, screenParams } from '../pos/screen-helpers';

/**
 * Prototypes / Alt / Selecting several times
 *
 * **From the Dec 23 call with Weston, in Alt.** Hold a tee time, or right-click it, then tap the
 * others: the whole row is the target. The bar at the top then blocks them, adds a note or
 * overrides the price on all of them at once. This is option A of the
 * [three ways in the review](?path=/docs/reviews-dec-28-selecting-several-times--overview).
 *
 * The row's menu also has **Select several times**, for anyone who doesn't know to hold.
 */
const meta = {
  title: 'Prototypes/Alt/Selecting several times',
  decorators: [withEdition('alt')],
  parameters: { ...screenParams },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const at = (h: number, m: number) => h * 60 + m;
const THREE = [at(15, 12), at(15, 20), at(15, 28)];
const row = (t: number) => document.querySelector<HTMLElement>(`[data-sheet-row="${t}"]`)!;
const cell = (t: number) => row(t).querySelector<HTMLElement>('[data-sheet-course] button')!;

/** Right-click 3:12 PM, then tap 3:20 and 3:28 anywhere on their rows. */
export const PickThree: Story = {
  name: 'Pick three times',
  render: () => <Screen initialState={atVenue('eighteen')} />,
  play: async () => {
    await waitFor(() => expect(row(THREE[0])).not.toBeNull());
    row(THREE[1]).scrollIntoView({ block: 'center' });
    fireEvent.contextMenu(row(THREE[0]).querySelector('button')!);
    await waitFor(() => expect(document.querySelector('[data-time-count]')).toHaveTextContent('1 time'));
    await userEvent.click(cell(THREE[1]));
    await userEvent.click(cell(THREE[2]));
    await expect(document.querySelector('[data-time-count]')).toHaveTextContent('3 times');
  },
};

/** Block all three at once. */
export const BlockThem: Story = {
  name: 'Block them together',
  render: () => <Screen initialState={atVenue('eighteen', { timeSelect: THREE, modal: { kind: 'blockTime', timeMin: THREE[0], times: THREE } })} />,
  play: async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Block time' }));
    await waitFor(() => expect(document.querySelector('[data-time-select-bar]')).toBeNull());
    for (const t of THREE) await expect(row(t).querySelectorAll('[data-booking-id]')).toHaveLength(2);
  },
};

/** One price for all three, with separate prices for 18 and 9 holes. */
export const PriceThem: Story = {
  name: 'Override their price together',
  render: () => <Screen initialState={atVenue('eighteen', { timeSelect: THREE, modal: { kind: 'timePrice', timeMin: THREE[0], times: THREE } })} />,
  play: async () => {
    await screen.findByText('Green fee, 18 holes');
    await expect(screen.getByText('Green fee, 9 holes')).toBeInTheDocument();
  },
};

/** An empty time's menu: no actions about players, because there are none. */
export const EmptyRowMenu: Story = {
  name: 'An empty time’s menu',
  render: () => <Screen initialState={atVenue('eighteen', { contextMenu: { kind: 'timeLabel', timeMin: at(15, 12), x: 120, y: 200 } })} />,
  play: async () => {
    await screen.findByText('Select several times');
    for (const label of ['Move players out', 'Mark row paid', 'Check in row', 'Clear this time'])
      await expect(screen.queryByText(label)).toBeNull();
  },
};
