import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, screen, userEvent, waitFor } from 'storybook/test';
import { withEdition } from '../edition-decorator';
import { Screen, atVenue, screenParams } from '../pos/screen-helpers';

/**
 * Prototypes / Alt / Moving reservations
 *
 * **From the Dec 23 call with Weston, in Alt.** Every way to move a reservation: drag it, open
 * **Move players**, cut or copy and paste it, or send it to the back 9.
 *
 * - All of them check for room first, say what happened, and can be undone for 8 seconds.
 * - An unpaid player takes the new time's price. A player who has paid keeps what they paid.
 * - With a mouse, drag straight away. With a finger, hold first, so scrolling still works. Holding
 *   and letting go opens the menu, the same as a right-click.
 *
 * The current Birdie (V1 → V2) and the phone are unchanged.
 */
const meta = {
  title: 'Prototypes/Alt/Moving reservations',
  decorators: [withEdition('alt')],
  parameters: { ...screenParams },
} satisfies Meta;

export default meta;
type Story = StoryObj;

const at = (h: number, m: number) => h * 60 + m;
const chip = (id: string) => document.querySelector<HTMLElement>(`[data-booking-id="${id}"]`)!;
const cellAt = (course: string, timeMin: number) =>
  document.querySelector<HTMLElement>(`[data-sheet-course="${course}"][data-sheet-time="${timeMin}"]`)!;
const spotOf = (id: string) => {
  const cell = chip(id)?.closest<HTMLElement>('[data-sheet-course]');
  return cell && `${cell.dataset.sheetCourse} ${cell.dataset.sheetTime}`;
};
const undoText = () => document.querySelector('[data-sheet-undo]')?.textContent ?? '';

/** Right-click a reservation, once the sheet is up. */
const menuFor = async (id: string) => {
  await waitFor(() => expect(chip(id)).not.toBeNull());
  chip(id).scrollIntoView({ block: 'center' });
  const r = chip(id).getBoundingClientRect();
  fireEvent.contextMenu(chip(id), { clientX: r.left + 8, clientY: r.top + 8 });
  await screen.findByText('Move and copy');
};

/** Press, drag and let go, as a mouse does. */
const drag = (id: string, to: HTMLElement) => {
  const from = chip(id).getBoundingClientRect();
  const end = to.getBoundingClientRect();
  const mouse = { button: 0, pointerId: 1, isPrimary: true, pointerType: 'mouse' };
  const a = { clientX: from.left + 6, clientY: from.top + from.height / 2 };
  const b = { clientX: end.left + 12, clientY: end.top + end.height / 2 };
  fireEvent.pointerDown(chip(id), { ...mouse, ...a });
  fireEvent.pointerMove(window, { ...mouse, clientX: a.clientX + 12, clientY: a.clientY + 4 });
  fireEvent.pointerMove(window, { ...mouse, ...b });
  fireEvent.pointerUp(window, { ...mouse, ...b });
};

/** Drag Cook from 2:16 PM on the front to 2:40 PM on the back. **Undo** puts it back. */
export const DragAndDrop: Story = {
  name: 'Drag and drop',
  render: () => <Screen initialState={atVenue('eighteen')} />,
  play: async () => {
    await waitFor(() => expect(chip('p45')).not.toBeNull());
    cellAt('champ-back', at(14, 32)).scrollIntoView({ block: 'center' });
    await expect(spotOf('p45')).toBe(`champ-front ${at(14, 16)}`);
    drag('p45', cellAt('champ-back', at(14, 40)));
    await waitFor(() => expect(spotOf('p45')).toBe(`champ-back ${at(14, 40)}`));
    await expect(undoText()).toContain('Cook, W. moved to 2:40 PM, Championship · Back 9');
  },
};

/** Drop it where there's no room and it goes back, with a message saying why. */
export const NoRoom: Story = {
  name: 'Drag to a full time',
  render: () => <Screen initialState={atVenue('eighteen')} />,
  play: async () => {
    await waitFor(() => expect(chip('p46')).not.toBeNull());
    cellAt('champ-back', at(14, 32)).scrollIntoView({ block: 'center' });
    drag('p46', cellAt('champ-back', at(14, 48)));
    await screen.findByText('No room for 3 players together at 2:48 PM');
    await expect(spotOf('p46')).toBe(`champ-front ${at(14, 16)}`);
  },
};

/** Everything you can do with one reservation, with the ways to move it together. */
export const ReservationMenu: Story = {
  name: 'The reservation’s menu',
  render: () => <Screen initialState={atVenue('eighteen')} />,
  play: async () => {
    await menuFor('p46');
    for (const label of ['Move players', 'Cut', 'Copy']) await expect(screen.getByText(label)).toBeInTheDocument();
  },
};

/**
 * Pick who moves, the day, the course and the time. Opened from a reservation it starts with that
 * reservation's players only. Times without room for the group aren't offered.
 */
export const MovePlayers: Story = {
  name: 'Move some players to another day',
  render: () => <Screen initialState={atVenue('eighteen', { modal: { kind: 'movePlayers', timeMin: at(14, 16), bookingId: 'p46' } })} />,
  play: async () => {
    const players = await waitFor(() => {
      const found = document.querySelectorAll<HTMLElement>('[data-move-booking] button');
      if (found.length !== 3) throw new Error('waiting for the three players');
      return found;
    });
    await userEvent.click(players[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Fri, May 22' }));
    await waitFor(() => expect(document.querySelector(`[data-time="${at(15, 12)}"]`)).not.toBeNull());
    await userEvent.click(document.querySelector<HTMLElement>(`[data-time="${at(15, 12)}"]`)!);
    await expect(screen.getByRole('button', { name: 'Move 2 to 3:12 PM, Fri, May 22' })).toBeEnabled();
  },
};

/** Copy, then tap an open spot on any day. Spots that fit the party show a clipboard. */
export const CopyAndPaste: Story = {
  name: 'Copy and paste',
  render: () => <Screen initialState={atVenue('eighteen')} />,
  play: async () => {
    await menuFor('p46');
    await userEvent.click(screen.getByText('Copy'));
    await waitFor(() => expect(document.querySelector('[data-paste-bar]')).toHaveTextContent('Reed, J. · 3 players copied'));
    const spot = screen.getAllByRole('button', { name: 'Paste Reed, J. on Championship · Back 9 at 2:24 PM' })[0];
    await userEvent.click(spot);
    await waitFor(() => expect(undoText()).toContain('Reed, J. copied to 2:24 PM'));
    await expect(spotOf('p46')).toBe(`champ-front ${at(14, 16)}`);
  },
};

/** Cut and paste: the reservation stays, dimmed, until it's pasted. */
export const CutAndPaste: Story = {
  name: 'Cut and paste',
  render: () => <Screen initialState={atVenue('eighteen')} />,
  play: async () => {
    await menuFor('p46');
    await userEvent.click(screen.getByText('Cut'));
    const spot = await waitFor(() => screen.getAllByRole('button', { name: 'Paste Reed, J. on Championship · Back 9 at 2:24 PM' })[0]);
    await userEvent.click(spot);
    await waitFor(() => expect(spotOf('p46')).toBe(`champ-back ${at(14, 24)}`));
  },
};

/** **Send to back 9** is in the menu and beside Move in the reservation, when the back 9 has room at that time. */
export const SendToBack9: Story = {
  name: 'Send to back 9',
  render: () => <Screen initialState={atVenue('eighteen')} />,
  play: async () => {
    const lowe = await waitFor(() => {
      const el = [...cellAt('champ-front', at(14, 32)).querySelectorAll<HTMLElement>('[data-booking-id]')][0];
      if (!el) throw new Error('waiting for the sheet');
      return el.dataset.bookingId!;
    });
    await menuFor(lowe);
    await userEvent.click(screen.getByText('Send to back 9'));
    await waitFor(() => expect(spotOf(lowe)).toBe(`champ-back ${at(14, 32)}`));
  },
};
