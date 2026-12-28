import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, screen, userEvent, waitFor } from 'storybook/test';
import { timeRowKey } from '../../pos/logic/rates';
import { createInitialState } from '../../pos/state/pos-store';
import { withEdition } from '../edition-decorator';
import { Screen, atVenue, screenParams } from '../pos/screen-helpers';

/**
 * Prototypes / Alt / Prices at a tee time
 *
 * **From the Dec 23 call with Weston, in Alt.** Someone calls, there's a 3:12 open, and they ask
 * what it costs. Today staff press the time in Birdie and see every rate for it. In Birdie V2 a
 * time opens a menu, so the prices are now the first thing in that menu.
 *
 * - The rates are the ones sold at that time on that day, the same list a player's fee comes from.
 * - From 3:04 to 3:52 PM the demo day has a **dynamic price**, with its own price for 18 and for 9
 *   holes. It leads the list and takes the public rate's place. The numbers are invented.
 * - A price staff set on the time replaces it, under its own label. Memberships that pay nothing
 *   are last.
 * - The reservation, a new booking and the register charge the same number the list shows. Players
 *   who already paid keep what they paid.
 *
 * The current Birdie (V1 → V2) and the phone are unchanged.
 */
const meta = {
  title: 'Prototypes/Alt/Prices at a tee time',
  decorators: [withEdition('alt')],
  parameters: { ...screenParams },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const at = (h: number, m: number) => h * 60 + m;

/** Press 3:12 PM: **Prices at this time** is the first item. */
export const RowMenu: Story = {
  name: 'First in the row menu',
  render: () => <Screen initialState={atVenue('eighteen', { contextMenu: { kind: 'timeLabel', timeMin: at(15, 12), x: 120, y: 200 } })} />,
  play: async () => {
    await userEvent.click(await screen.findByText('Prices at this time'));
    const title = await screen.findByText('Prices at 3:12 PM');
    // The dialog fades in, so it isn't visible on its first frame.
    await waitFor(() => expect(title).toBeVisible());
  },
};

/** Every rate sold at 3:12 PM, for 18 and 9 holes. The dynamic price is first. */
export const EveryRate: Story = {
  name: 'Every rate at 3:12 PM',
  render: () => <Screen initialState={atVenue('eighteen', { modal: { kind: 'timeRates', timeMin: at(15, 12) } })} />,
  play: async () => {
    await waitFor(() => expect(document.querySelector('[data-time-rates]')).not.toBeNull());
    const first = document.querySelector('[data-time-rate]');
    await expect(first).toHaveTextContent('Dynamic price');
    await expect(first).toHaveTextContent('$45.00');
    await expect(first).toHaveTextContent('$28.00');
  },
};

/** Staff set a price on the 2:32 PM row: it leads the list, under the name they gave it. */
export const PriceSetOnTheRow: Story = {
  name: 'With a price set on the row',
  render: () => (
    <Screen
      initialState={atVenue('eighteen', {
        timePrices: { [timeRowKey(createInitialState().currentDate, at(14, 32))]: { label: 'Slow afternoon', fee: 30, fee9: 20 } },
        modal: { kind: 'timeRates', timeMin: at(14, 32) },
      })}
    />
  ),
  play: async () => {
    await waitFor(() => expect(document.querySelector('[data-time-rate="set"]')).toHaveTextContent('Slow afternoon$30.00$20.00'));
    await expect(document.querySelector('[data-time-rate]')).toHaveAttribute('data-time-rate', 'set');
  },
};

/** Open the reservation at a time with a set price: every unpaid public player is on that price. */
export const ReservationChargesIt: Story = {
  name: 'The reservation charges it',
  render: () => (
    <Screen
      initialState={atVenue('eighteen', {
        timePrices: { [timeRowKey(createInitialState().currentDate, at(14, 32))]: { label: 'Slow afternoon', fee: 30, fee9: 20 } },
        reservationPanel: { bookingId: 'p48', tab: 'players', playerIndex: 0 },
      })}
    />
  ),
  play: async () => {
    await waitFor(() => expect(document.querySelector('[data-rate-lines]')).toHaveTextContent('Slow afternoon'));
    await expect(document.querySelector('[data-rate-lines]')).toHaveTextContent('$20.00');
  },
};

/** Book at 3:12 PM: the guest rate is the dynamic price, for 9 and for 18 holes. */
export const NewBookingUsesIt: Story = {
  name: 'A new booking uses it',
  render: () => (
    <Screen initialState={atVenue('eighteen', { modal: { kind: 'newBooking', courseId: 'champ-front', timeMin: at(15, 12), startSlot: 0, players: 2, maxPlayers: 4 } })} />
  ),
  play: async () => {
    await userEvent.click(await screen.findByText('Reservation'));
    await expect(await screen.findByRole('button', { name: /Guest Rate 9 Holes/ })).toHaveTextContent('$28.00 · Dynamic price');
    await expect(screen.getByRole('button', { name: /Guest Rate 18 Holes/ })).toHaveTextContent('$45.00 · Dynamic price');
  },
};
