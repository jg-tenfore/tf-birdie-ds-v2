import { altPrototype } from '../../../stories/docs-kit/docs-kit';

/**
 * What came up about the tee sheet on the Dec 23 call, one entry per topic: what was said, how the
 * current V2 works, what Alt does now and the question left to answer. Read by `TopicCards`.
 * What was said is paraphrased, never quoted.
 */

export type Status = 'built' | 'agreed';

export interface Shot {
  /** A name under `docs/reviews/dec-28/`. */
  img: string;
  caption: string;
}

export interface Topic {
  id: string;
  title: string;
  status: Status;
  said: string;
  /** In the current V2. */
  today: string;
  /** What Alt does now. */
  alt: string;
  /** What Weston needs to answer. Absent when nothing is open. */
  question?: string;
  shots: Shot[];
  links?: { label: string; to?: string; href?: string }[];
}

const PICK = 'reviews-dec-28-selecting-several-times';
const PRICES = 'prototypes-alt-prices-at-a-tee-time';
const MOVES = 'prototypes-alt-moving-reservations';
const TIMES = 'prototypes-alt-selecting-several-times';

export const TOPICS: Topic[] = [
  {
    id: 'prices',
    title: 'Prices for one tee time',
    status: 'built',
    said: 'Someone calls, there’s a 3:12 open, and they ask what it costs. In Birdie and Buck staff press the time and see every rate for it, so they don’t have to start a booking to find out. Weston is fine with the new menu and one more press, as long as prices are the first item.',
    today: 'Pressing a time opens a menu with no prices in it. The info button on each course shows rates for a whole part of the day, not for one time.',
    alt: 'Prices at this time is the first item. It opens every rate sold at that time for 18 and 9 holes. A new booking at that time offers the same price.',
    shots: [
      { img: 'menu-after', caption: 'Alt: Prices at this time is first in the menu.' },
      { img: 'prices', caption: 'Alt: every rate at 3:12 PM.' },
    ],
    links: [
      { label: 'Open the 3:12 prices in Alt', href: altPrototype('tablet', '#/tee-sheet?modal=prices&t=1512') },
      { label: 'Stories', to: `${PRICES}--every-rate` },
    ],
  },
  {
    id: 'dynamic',
    title: 'Dynamic prices',
    status: 'built',
    said: 'With dynamic pricing the price can differ from one tee time to the next. A partner sets it and the backend already handles it. Birdie only has to show it.',
    today: 'There are no dynamic prices. A $45 price set at 2:32 isn’t used by the reservation at 2:32, which still charges $26, and an override is one number for both 9 and 18 holes.',
    alt: 'Times from 3:04 to 3:52 PM have invented dynamic prices, marked with a $ on the sheet. The dynamic price is the first line, with its own price for 18 and for 9 holes. Reservations, new bookings and the register all charge it. Staff can still override it, and players who already paid keep what they paid.',
    question: 'When a time has a dynamic price, are the other rates worked out from it, or do they keep their own prices? In Alt they keep their own.',
    shots: [
      { img: 'override-res', caption: 'Current V2: with $45 set at this time, the reservation still charges $26.' },
      { img: 'res-dynamic', caption: 'Alt: moved to 3:12 PM, the same kind of reservation charges the $28 dynamic price.' },
    ],
    links: [
      { label: 'The reservation charges it', to: `${PRICES}--reservation-charges-it` },
      { label: 'A new booking uses it', to: `${PRICES}--new-booking-uses-it` },
    ],
  },
  {
    id: 'several-times',
    title: 'Selecting several times',
    status: 'built',
    said: 'Staff need to pick several times at once, such as 3:12, 3:20 and 3:28, and act on them together. Birdie uses a long press. Buck uses checkboxes, which suit a tablet less well. Weston asked for options.',
    today: 'You can select several reservations, from a reservation’s right-click menu, but not several times.',
    alt: 'Option A is live: hold a time or right-click it, then tap anywhere on the other rows. Block, Add note and Override price then work on all of them at once. The row menu also has Select several times. Options B and C are working mockups to compare it with.',
    question: 'Is A right, or would you rather have B or C?',
    shots: [
      { img: 'select-alt', caption: 'Alt: three times picked, with the actions at the top.' },
      { img: 'price-three', caption: 'Alt: one price for all three.' },
    ],
    links: [
      { label: 'Open it in Alt', href: altPrototype('tablet', '#/tee-sheet?times=1512,1520,1528') },
      { label: 'Compare A, B and C', to: `${PICK}--overview` },
      { label: 'Stories', to: `${TIMES}--pick-three` },
    ],
  },
  {
    id: 'row-menu',
    title: 'A menu that fits the row',
    status: 'built',
    said: 'The menu could change with what’s in the row: actions about a party only when there is a party. Justin raised it and Weston liked the idea.',
    today: 'The menu is the same for every row. On an empty 3:12 it still offers Move players out, Mark row paid, Check in row and Clear this time.',
    alt: 'Those four are gone from an empty row and come back when someone is booked. Right-clicking an empty spot opens the same menu.',
    shots: [
      { img: 'menu-before', caption: 'Current V2: all the party actions on an empty 3:12 PM.' },
      { img: 'menu-after', caption: 'Alt: only what an empty time can use.' },
    ],
    links: [{ label: 'Story', to: `${TIMES}--empty-row-menu` }],
  },
  {
    id: 'drag',
    title: 'Dragging a reservation',
    status: 'built',
    said: 'Weston floated holding a reservation and dragging it to a new spot, then half took it back. Justin offered to add it.',
    today: 'Not there. A right-click on a reservation opens its menu.',
    alt: 'Drag a reservation to any time on either nine. With a mouse it moves straight away; with a finger, hold it first, so scrolling still works. A dashed outline shows where it will land and turns red when there’s no room. The sheet scrolls near its edges, Esc cancels, and Undo stays for 8 seconds. Holding and letting go opens the menu.',
    question: 'A paid group moves without a warning, only with Undo. Is that enough?',
    shots: [{ img: 'drag-alt', caption: 'Alt: Reed’s group on its way to 3:04 PM on the back 9.' }],
    links: [
      { label: 'Try it in Alt', href: altPrototype('tablet', '#/tee-sheet') },
      { label: 'Story', to: `${MOVES}--drag-and-drop` },
    ],
  },
  {
    id: 'move',
    title: 'Moving players',
    status: 'built',
    said: 'Weston asked whether Move belongs on the time or inside the reservation. Both is fine, and it is already in both. Weston expects it to move some of the players, and to another date.',
    today: 'There is no date. It moves whole reservations, not two of four players. And Move inside one reservation selects everyone at that time: opened from Cook’s, it picks all four reservations, 9 players.',
    alt: 'Pick the players, the day, the course and the time. From a reservation it starts with only that reservation; from a time it starts with everyone there. Only times with room for the group are offered.',
    shots: [
      { img: 'move-row', caption: 'Current V2: Move from Cook’s reservation selects all four at 2:16 PM.' },
      { img: 'move-alt', caption: 'Alt: two of Reed’s three players, to Friday at 3:12 PM.' },
    ],
    links: [
      { label: 'Open Move in Alt', href: altPrototype('tablet', '#/tee-sheet?modal=move&t=1416&id=p46') },
      { label: 'Story', to: `${MOVES}--move-players` },
    ],
  },
  {
    id: 'cut-paste',
    title: 'Copy, cut and paste',
    status: 'built',
    said: 'Birdie has copy and paste, and cut and paste, under the long press. Weston wondered whether cut and paste is just another way to move, though it can be easier to see: cut, go to the day, paste.',
    today: 'Neither is there.',
    alt: 'Both are in the reservation’s menu. Cut or copy it, go to any day and tap an open spot; spots that fit the group show a clipboard. A copy starts unpaid and not checked in.',
    question: 'Now that Move has a date, is cut and paste still worth keeping? And do staff use copy?',
    shots: [{ img: 'paste-alt', caption: 'Alt: Reed’s group copied. Every spot with room for three shows a clipboard.' }],
    links: [
      { label: 'Cut and paste', to: `${MOVES}--cut-and-paste` },
      { label: 'Copy and paste', to: `${MOVES}--copy-and-paste` },
    ],
  },
  {
    id: 'back-nine',
    title: 'Send to the back 9',
    status: 'built',
    said: 'Birdie can send a reservation to the back 9 if there’s room. It sits behind the gear. Weston doesn’t know how many people use it or where it should go.',
    today: 'Not there. Staff can use Move and pick the back 9 as the course.',
    alt: 'Send to back 9 is next to Move in the reservation, and in its menu. It shows only when the back 9 has room at that time, and sends the group there at the same time. From the back it says Send to front 9.',
    question: 'Should it send them at the same time, or at the time they’d reach the back 9?',
    shots: [{ img: 'back9-alt', caption: 'Alt: Send to back 9, next to Move at the bottom.' }],
    links: [{ label: 'Story', to: `${MOVES}--send-to-back-9` }],
  },
  {
    id: 'long-press',
    title: 'Long press and right-click',
    status: 'built',
    said: 'They should do the same thing, as agreed with Matt: long press on a touchscreen, right-click with a mouse.',
    today: 'Only right-click works.',
    alt: 'Both work. On a reservation they open its menu. On a time they start selecting several times.',
    shots: [],
  },
  {
    id: 'look',
    title: 'The look, notes and the large display',
    status: 'agreed',
    said: 'Weston thinks the sheet looks better without the colors, and that notes are much easier to see than today’s. More people will use big screens, so layouts need to suit them.',
    today: 'Large display is in the Device panel at 1920 × 1080, which is what Weston used on the call.',
    alt: 'No change. The calmer look and the notes were already in Alt.',
    shots: [{ img: 'note', caption: 'A note on the 2:24 PM row.' }],
  },
];
