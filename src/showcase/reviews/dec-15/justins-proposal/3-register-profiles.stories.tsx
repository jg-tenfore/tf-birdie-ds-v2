import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent } from 'storybook/test';
import { CustomRegister } from './CustomRegister';
import { RegisterProfiles } from './RegisterProfiles';
import { pagesById } from './layout-data';

/**
 * Reviews › Dec 15 › Justin’s proposal — **C · Register profiles.**
 *
 * From the Dec 15 chat: the snack bar associate sees only their ten items, the golf shop sees gloves,
 * balls and apparel. Set up once per register, like assigning tables: which pages it shows and in what
 * order, club colors on or off, and whether staff can reach the whole catalog. Pages come from the
 * club’s page library (A), so one page can go on several registers. The preview is the real register,
 * scaled down: tap it and it rings.
 */
const meta = {
  title: 'Reviews/Dec 15 – Feedback from the Dec 11 catchup/Justin’s proposal/C · Register profiles',
  id: 'reviews-dec-15-justins-proposal-c-register-profiles',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj;

/** **The pro shop counter.** Four pages, colors on, All items on. */
export const ProShopCounter: Story = {
  render: () => <RegisterProfiles />,
  play: async ({ canvasElement }) => {
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-profile="Snack bar"]')!);
    await expect(canvasElement.querySelector('[data-profile-preview] [data-page-rail]')).toBeNull();
    await userEvent.click(canvasElement.querySelector<HTMLElement>('[data-toggle-page="Beverage cart"]')!);
    await expect(canvasElement.querySelector('[data-profile-preview] [data-page-rail]')).toBeTruthy();
  },
};

/** **The snack bar.** One page, no colors, no All items: the page list goes away; the order stays on the left. */
export const SnackBar: Story = {
  render: () => <RegisterProfiles initialProfile="snack" />,
};

/** **The beverage cart.** A handheld: the same page as a list. */
export const BeverageCartHandheld: Story = {
  render: () => <RegisterProfiles initialProfile="cart" />,
};

/** **What the snack bar sees**, full size: ten items and two actions, nothing else to read past. */
export const SnackBarRegister: Story = {
  render: () => <CustomRegister pages={pagesById(['snack-bar'])} registerName="Championship · Snack bar" allItems={false} keypad={false} colorMode="none" />,
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-page-rail]')).toBeNull();
    await expect(canvasElement.querySelectorAll('[data-page-grid] [data-tile]').length).toBe(12);
  },
};
