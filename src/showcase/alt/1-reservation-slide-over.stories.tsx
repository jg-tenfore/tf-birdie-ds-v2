import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { DEFAULT_TEE_SHEET_SETTINGS } from '../../pos/data/courses';
import { withEdition } from '../edition-decorator';
import { Screen, atVenue, screenParams } from '../pos/screen-helpers';

/**
 * Prototypes / Alt / Reservation slide-over
 *
 * **Weston's Dec 17 feedback, in Alt.** A colleague found the reservation slide-over "loud" and
 * its colours off-putting. What it shows and does was approved; only the look changes. The
 * current Birdie (V1 → V2) is untouched.
 *
 * - **One neutral card per player.** No colour per person (the avatar and left rail were green,
 *   blue, orange, purple): the players are one reservation. BOOKER still marks the booker.
 * - **Unpaid as calm as paid.** Selected holes and transport are a light tint instead of solid
 *   black, and each player's **Add** is outlined. The footer's **Check in & pay all** / **Open in
 *   register** stays the one strong button. Status chips and PAID / UNPAID are unchanged.
 * - **More on a tall screen.** When the panel's body is at least 720px tall (the large display,
 *   1920×1080), each player gets a detail line from their record: customer ID, membership and
 *   expiry, type, rounds on record, last round, punch card, gift cards, rewards, card on file,
 *   anything owed, cart key. On the Clover Mini the cards stay compact.
 * - **Names on the sheet.** Tee sheet settings › Names on the sheet: **Booker only** (default,
 *   as today) or **Every player**. Also in a link: `?names=all`.
 */
const meta = {
  title: 'Prototypes/Alt/Reservation slide-over',
  decorators: [withEdition('alt')],
  parameters: { ...screenParams },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** Drummond, P. at 10:16 — three players, nobody paid. */
const UNPAID = 'p36';
/** Harrison, T. at 6:00 — a paid foursome. */
const PAID = 'p01';

const panel = (bookingId: string) =>
  atVenue('eighteen', { reservationPanel: { bookingId, tab: 'players', playerIndex: 0 } });

/** The solid black the current Birdie uses for a selected segment and for Add. */
const SOLID_BLACK = 'rgb(25, 29, 25)';

const rows = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>('[data-player-row]'));

export const UnpaidReservation: Story = {
  name: 'Unpaid reservation',
  parameters: {
    docs: {
      description: {
        story:
          'Every player card is the same neutral grey, with no coloured avatar or left rail. Selected holes and transport are a light tint and Add is outlined, so Check in & pay all is the only solid button.',
      },
    },
  },
  render: () => <Screen initialState={panel(UNPAID)} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(rows(canvasElement).length).toBe(3));
    for (const row of rows(canvasElement)) {
      const on = row.querySelectorAll<HTMLElement>('[aria-pressed="true"]');
      await expect(on.length).toBe(2);
      for (const seg of on) await expect(getComputedStyle(seg).backgroundColor).not.toBe(SOLID_BLACK);
      const add = within(row).getByRole('button', { name: /^Add / });
      await expect(getComputedStyle(add).backgroundColor).not.toBe(SOLID_BLACK);
    }
    // One strong action, in the footer.
    await expect(within(canvasElement).getByRole('button', { name: 'Check in & pay all' })).toBeVisible();
    // Compact on the design canvas: no detail lines.
    await expect(canvasElement.querySelector('[data-player-detail]')).toBeNull();
  },
};

export const PaidReservation: Story = {
  name: 'Paid reservation',
  parameters: {
    docs: {
      description: {
        story:
          'A paid foursome in the same neutral cards. It looked soft already; now the unpaid cards match it, so paid and unpaid read as one panel.',
      },
    },
  },
  render: () => <Screen initialState={panel(PAID)} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(rows(canvasElement).length).toBe(4));
    await expect(within(canvasElement).getByRole('button', { name: 'Open in register' })).toBeVisible();
  },
};

export const LargeDisplayDetails: Story = {
  name: 'Large display with expanded details',
  globals: { device: 'large-display' },
  parameters: {
    docs: {
      description: {
        story:
          "On the 1920×1080 display the panel has room to spare, so each player gets a detail line from their record (customer ID, membership, rounds, punch card, gift cards, card on file and so on). It is decided by the panel's height, so the Clover Mini stays compact.",
      },
    },
  },
  render: () => <Screen initialState={panel(UNPAID)} />,
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelector('[data-roomy="true"]')).not.toBeNull());
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-player-detail]').length).toBe(3));
    await expect(canvasElement.querySelector('[data-player-detail="0"]')!.textContent).toContain('Customer ID');
  },
};

export const SheetEveryPlayer: Story = {
  name: 'Sheet with every player named',
  parameters: {
    docs: {
      description: {
        story:
          'With Names on the sheet set to Every player, each booking block lists the whole group, one name per slot, booker first. Today the block shows only the booker; Weston is asking clubs which they need.',
      },
    },
  },
  render: () => (
    <Screen
      initialState={atVenue('eighteen', {
        settings: { ...DEFAULT_TEE_SHEET_SETTINGS, autoScrollNow: false, gridStartHour: 7, sheetNames: 'all' },
      })}
    />
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-every-player-names]').length).toBeGreaterThan(3));
  },
};

export const NamesSwitch: Story = {
  name: 'Names on the sheet switch',
  parameters: {
    docs: {
      description: {
        story:
          'The switch lives in Tee sheet settings (the tune button in the toolbar): Booker only, as today, or Every player. A link can set it too with ?names=all.',
      },
    },
  },
  render: () => (
    <Screen
      initialState={atVenue('eighteen', {
        teeSheetSettingsOpen: true,
        settings: { ...DEFAULT_TEE_SHEET_SETTINGS, autoScrollNow: false, gridStartHour: 7 },
      })}
    />
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(within(canvasElement).getByText('Names on the sheet')).toBeVisible());
    await expect(canvasElement.querySelector('[data-every-player-names]')).toBeNull();
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Every player' }));
    await waitFor(() => expect(canvasElement.querySelectorAll('[data-every-player-names]').length).toBeGreaterThan(3));
  },
};
