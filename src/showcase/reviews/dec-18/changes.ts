import type { ReactNode } from 'react';
import { altPrototype } from '../../../stories/docs-kit/docs-kit';
import { surfaceUrl } from '../../../stories/SiteLink';

/**
 * Everything built in Alt from Dec 17 to Dec 18, one entry per change: the screen before, the screen
 * after, where the change came from, why, and the decisions taken on the way. Read by `ChangeCards`.
 */

export type Area = 'slide-over' | 'twenty-seven' | 'every-course' | 'register' | 'prototype';
export type Source = 'call' | 'justin-17' | 'justin-18';
export type Status = 'built' | 'feedback' | 'new';

export interface Shot {
  /** A path under `.storybook/static`. Absent: there was nothing before. */
  img?: string;
  caption: ReactNode;
  /** A Storybook id or a prototype URL to open the live screen. */
  to?: string;
  href?: string;
}

export interface Decision {
  /** What was decided. */
  what: ReactNode;
  /** Who decided, or where the answer came from. */
  by: ReactNode;
}

export interface Change {
  id: string;
  area: Area;
  title: string;
  source: Source;
  /** Where the change came from, in a sentence or two. */
  origin: ReactNode;
  before: Shot;
  after: Shot;
  why: ReactNode[];
  decisions: Decision[];
  status: Status;
}

export const AREAS: { id: Area; title: string; intro: string }[] = [
  { id: 'slide-over', title: 'Reservation slide-over', intro: 'Raised on the Dec 17 call. Built Dec 17.' },
  { id: 'twenty-seven', title: '27-hole tee sheet', intro: 'Raised on the Dec 17 call: the at-a-glance view to send to Grandview. Built Dec 17.' },
  { id: 'every-course', title: 'At a glance on every course', intro: 'Justin’s direction on Dec 17 and Dec 18, after the 27-hole sheet was built. Built Dec 18.' },
  { id: 'register', title: 'Register', intro: 'Raised on the Dec 17 call. Built Dec 17.' },
  { id: 'prototype', title: 'The prototype itself', intro: 'Justin’s direction on Dec 17: how Alt is versioned, switched and documented.' },
];

export const SOURCE: Record<Source, { label: string; bg: string; fg: string }> = {
  call: { label: 'Dec 17 call with Weston', bg: '#e0f2fe', fg: '#075985' },
  'justin-17': { label: 'Justin · Dec 17', bg: '#ede9fe', fg: '#5b21b6' },
  'justin-18': { label: 'Justin · Dec 18', bg: '#fce7f3', fg: '#9d174d' },
};

/** The current Birdie (V1 → V2) and Alt, at a screen and a club. */
const cur = (hash: string, venue?: 'three-nines' | 'nine') => surfaceUrl('current-tablet', hash, venue);
const alt = (hash: string, venue?: 'three-nines' | 'nine') => altPrototype('tablet', hash, venue);

const D18 = (n: string) => `docs/reviews/dec-18/${n}.webp`;
const D15 = (n: string) => `docs/reviews/dec-15/${n}.webp`;

export const CHANGES: Change[] = [
  /* ------------------------------------------------------------ slide-over */
  {
    id: 'calm-slide-over',
    area: 'slide-over',
    title: 'A calmer reservation slide-over',
    source: 'call',
    origin: 'Weston passed on a colleague’s reaction: the slide-over’s colors were loud. It already looked softer on reservations nobody had checked in. Weston also questioned giving each player a color, since all the names belong to one reservation.',
    before: { img: D18('so-before'), caption: 'V1 → V2: a color per player, solid black hole and Walk / Ride / Push segments, a solid Add per player.', href: cur('#/tee-sheet?res=p36') },
    after: { img: D18('so-after'), caption: 'Alt: one neutral look for every player, light green selections, outlined Add. The footer’s Check in & pay all is the one solid button.', to: 'prototypes-alt-reservation-slide-over--unpaid-reservation' },
    why: [
      'The content was approved on the call. Only the look changed, so nothing staff already know moves.',
      'One reservation is one group. A color per player made the group look like four separate things.',
      'With one solid button left, the next step is the obvious one.',
    ],
    decisions: [
      { what: 'Every player card gets the same neutral avatar and border.', by: 'Built from Weston’s point on the call' },
      { what: 'Keep BOOKER, the amber “adjusted” and the green “on order” highlights, because each means something.', by: 'Design call in the build' },
      { what: 'A color for members was not added. Weston raised it as an idea for later.', by: 'Weston, on the call' },
    ],
    status: 'built',
  },
  {
    id: 'large-display',
    area: 'slide-over',
    title: 'More about each player on the large display',
    source: 'call',
    origin: 'The call tested the 1920 × 1080 display. Weston saw more vertical room and the chance to show more information when the device allows it.',
    before: { img: D18('ld-before'), caption: 'V1 → V2 on the large display: the same three lines per player as on the Clover Mini.', href: cur('#/tee-sheet?res=p36') },
    after: { img: D18('ld-after'), caption: 'Alt on the large display: one more line per player with customer ID, membership, handicap, rounds, rewards, punch card, card on file and more.', to: 'prototypes-alt-reservation-slide-over--large-display-details' },
    why: [
      'The extra room on a large display should carry more information, not bigger controls.',
      'Everything on the new line is already in the customer record, so it costs no new data.',
      'The Clover Mini keeps its layout, so the counter terminal most clubs run does not get busier.',
    ],
    decisions: [
      { what: 'Show the detail line only when the panel is tall enough.', by: 'Design call in the build' },
      { what: 'Should staff be able to open it on the Clover Mini? Left open.', by: 'Question for Weston' },
    ],
    status: 'built',
  },
  {
    id: 'names',
    area: 'slide-over',
    title: 'Names on the sheet: booker only or every player',
    source: 'call',
    origin: 'From the same discussion about one reservation holding several names. Weston wants club feedback on which version staff need.',
    before: { img: D18('names-before'), caption: 'V1 → V2: the booker’s name, the rest as Guest 2, Guest 3.', href: cur('#/tee-sheet') },
    after: { img: D18('names-after'), caption: 'Alt with Every player: each player named in their own slot. Booker only stays the default.', to: 'prototypes-alt-reservation-slide-over--sheet-every-player' },
    why: ['Some desks look players up by name on the sheet; others only need the booker. A setting lets the pilot clubs say which.'],
    decisions: [
      { what: 'A setting in the tee sheet settings (the tune button). Booker only is the default, so nothing changes unless a club turns it on.', by: 'Design call in the build' },
      { what: 'Linkable with names=all, so the variant can be sent to a club.', by: 'Design call in the build' },
    ],
    status: 'feedback',
  },

  /* ---------------------------------------------------------- twenty-seven */
  {
    id: 'per-nine-times',
    area: 'twenty-seven',
    title: 'All three nines, each on its own tee times',
    source: 'call',
    origin: 'Weston wants a 27-hole prototype with tee times for each of the three nines, including offsets: one nine every 10 minutes, another every 8, or different first tee times. It is the call’s first next step, and Weston will share it with Grandview.',
    before: { img: D18('27-today'), caption: 'Today’s 27-hole sheet (V1 → V2): one time column for all three nines, every nine on the same interval.', href: cur('#/tee-sheet', 'three-nines') },
    after: { img: D18('27-dec17-times'), caption: 'Alt: Ponds, Valley and Rolling side by side on their own tee times, drawn to one clock, with the Tee times control open.', to: 'prototypes-alt-27-hole-tee-sheet--default-day' },
    why: [
      'Courses run each nine on its own interval. A single time column cannot show that.',
      'Drawing every nine to one clock keeps the same time at the same height, so staff can read across the nines.',
      'A Copy link in Tee times lets Weston send Grandview their own setup.',
    ],
    decisions: [
      { what: 'All three nines side by side, as Weston preferred, not one nine at a time.', by: 'Weston, on the call' },
      { what: 'Default day: Ponds every 8 min from 6:00, Valley every 10 from 6:00, Rolling every 8 from 6:30. It shows a different interval and a different start at once.', by: 'Design call in the build' },
      { what: 'Intervals from 7 to 12 minutes, and any first tee time.', by: 'Design call in the build' },
      { what: 'The short course from the Dec 16 proposal is left out until we know whether Grandview has one.', by: 'Question for Weston' },
    ],
    status: 'built',
  },
  {
    id: 'rotation-strip',
    area: 'twenty-seven',
    title: 'The rotation, spelled out',
    source: 'call',
    origin: 'Weston wants the rotation sequence easier to read, for example Ponds → Valley till 9:52 AM.',
    before: { img: D15('glance-a'), caption: 'The Dec 16 proposal reviewed on the call: the rotation as small text in each nine’s header.', to: 'reviews-dec-15-tee-sheet-at-a-glance-a-heat-map-rail--at-a-glance' },
    after: { img: D18('27-dec17'), caption: 'Alt: a Rotation today strip marks the rotation in force; each nine’s header says what it is doing now and what comes next.', to: 'prototypes-alt-27-hole-tee-sheet--default-day' },
    why: [
      'Staff need to know which nine feeds which, and until when, before booking a time.',
      'The strip and the headers update as the sheet scrolls, so the answer is always about the time on screen.',
    ],
    decisions: [
      { what: 'Rotations are clock windows (for example 8:00–11:52). Should they start at a clock time or at a tee time instead? Left open.', by: 'Question for Weston' },
    ],
    status: 'built',
  },
  {
    id: 'crossovers',
    area: 'twenty-seven',
    title: 'Turning groups, crossovers and holds you can tell apart',
    source: 'call',
    origin: 'On the call the crossovers showed as faint background tints (light blue, red) that were hard to read, and the striped re-round tee times needed to stand out more.',
    before: { img: D15('glance-af'), caption: 'The Dec 16 proposal: crossovers as light tints behind the slots.', to: 'reviews-dec-15-tee-sheet-at-a-glance-a-heat-map-rail--familiar-colors' },
    after: { img: D18('27-dec17-ld'), caption: 'Alt on the large display: turning 18s carry a tab in the receiving nine’s color, crossovers are solid stripes in the sending nine’s color, holds are hatched and say HOLD.', to: 'prototypes-alt-27-hole-tee-sheet--default-day' },
    why: [
      'A tint only says something is different. A label says what: where the group turns and when, or where it came from.',
      'Colors follow the nines, so the same color always means the same nine.',
      'Tapping a tee time opens a read-only card with names, holes, where the group turns or came from, and held or open seats.',
    ],
    decisions: [
      { what: 'When the receiving nine runs slower (Ponds every 8 into Valley every 10), not every turning group fits. Alt sells that group 9 holes; pushing it to the next tee time is the other option. Left open.', by: 'Question for Weston' },
      { what: 'Re-rounds outside a rotation are not modeled. Left open.', by: 'Question for Weston' },
    ],
    status: 'built',
  },

  /* ---------------------------------------------------------- every course */
  {
    id: 'glance-on-18',
    area: 'every-course',
    title: 'At a glance on the 18',
    source: 'justin-18',
    origin: 'On Dec 17 Justin asked for the 27-hole functionality in the 18-hole sheet. On Dec 18: merge the 27 layout into the 18 sheet, add At a glance there too, and then: At a glance with rotations must be on every course.',
    before: { img: D18('18-dec17'), caption: 'Alt on Dec 17: the 18 had no At a glance and no rotation. Only the 27 did.', href: alt('#/tee-sheet') },
    after: { img: D18('18-on'), caption: 'Alt on Dec 18, At a glance on: the Front 9’s morning 18s turn to the Back 9, which holds seats for them; the heat map covers both nines.', to: 'prototypes-alt-27-hole-tee-sheet--eighteen-holes' },
    why: [
      'An 18 has the same question a 27 has: where do the morning 18s make the turn, and which tee times are held for them?',
      'One view for every course means staff learn it once.',
    ],
    decisions: [
      { what: 'On the 18, the Front 9 turns to the Back 9 from 6:00 to 11:52; the Back 9 starts 10 minutes apart from 6:30. A Front 9 outing and a Back 9 league fill the afternoon.', by: 'Design call in the build' },
      { what: 'Justin first answered: make it work, it’s with 3 nines. Then: show me in local, so the build was shown before going further.', by: 'Justin’s answers, Dec 18' },
    ],
    status: 'built',
  },
  {
    id: 'glance-on-9',
    area: 'every-course',
    title: 'At a glance on the 9: an 18 goes round twice',
    source: 'justin-18',
    origin: 'Part of the same direction: At a glance on every course, including the 9-hole course.',
    before: { img: D18('9-dec17'), caption: 'Alt on Dec 17: the 9 had no At a glance.', href: alt('#/tee-sheet', 'nine') },
    after: { img: D18('9-on'), caption: 'Alt on Dec 18: groups playing 18 go round again, so the first tee holds seats for second nines.', to: 'prototypes-alt-27-hole-tee-sheet--nine-holes' },
    why: ['On a 9-hole course the turn is back to the same first tee. The view says “second nine” and “go round again” instead of naming another nine.'],
    decisions: [{ what: 'Two windows when 18s go round twice: 6:00–8:00 and 10:16–12:00, every 8 minutes, with a league from 4:00.', by: 'Design call in the build' }],
    status: 'built',
  },
  {
    id: 'on-off',
    area: 'every-course',
    title: 'On shows the rotation colors; off is the normal sheet',
    source: 'justin-18',
    origin: 'Justin: when At a glance is on, all the color changes take effect; off goes back to the normal look. Asked what off should show, Justin chose today’s bookable sheet.',
    before: { img: D18('27-dec17'), caption: 'Alt on Dec 17: the 27 always replaced the sheet with the rotation view, under its own toolbar.', href: alt('#/tee-sheet', 'three-nines') },
    after: { img: D18('27-off'), caption: 'Alt on Dec 18, off: the 27’s normal bookable sheet, with the At a glance button at the bottom right.', href: alt('#/tee-sheet', 'three-nines') },
    why: [
      'The bookable sheet is where staff work all day. The rotation view is a look at the day, so it is something to turn on, not where the sheet starts.',
      'With At a glance on, the rotation view runs on its own invented day. The bookable day does not plan turns yet (its Back 9 is booked solid from 6:00), so it cannot show a rotation.',
    ],
    decisions: [
      { what: 'Off = today’s bookable sheet on every course.', by: 'Justin, Dec 18 (the recommended option)' },
      { what: 'On = the rotation view: read-only, on a rotation-planned day of its own. It follows the date in the toolbar.', by: 'Follows from Justin’s answer' },
      { what: 'The setting can be linked with glance=on.', by: 'Design call in the build' },
    ],
    status: 'built',
  },
  {
    id: 'button',
    area: 'every-course',
    title: 'A floating button, and the toolbar unchanged',
    source: 'justin-18',
    origin: 'Justin: put the At a glance button at the bottom right, as an addition to the core experience, and do not change the global navigation with it.',
    before: { img: D18('18-dec17'), caption: 'Before: no At a glance on the 18. (A first Dec 18 build put it in the toolbar as a pill; that was replaced.)', href: alt('#/tee-sheet') },
    after: { img: D18('18-off'), caption: 'After: the toolbar is exactly the current Birdie’s; At a glance floats at the bottom right of the sheet.', href: alt('#/tee-sheet') },
    why: [
      'The toolbar is the global navigation staff already know. An addition should not move it.',
      'A floating button reads as optional: the sheet works the same without it.',
    ],
    decisions: [
      { what: 'Bottom right of the sheet, on every course. Hidden while the reservation slide-over is open, so it never covers the panel.', by: 'Justin; the hiding rule is a design call' },
      { what: 'The rotation view drops its own toolbar (date arrows, chip, golfers, Register) and sits under the sheet’s toolbar. Tee times moved into the Rotation today strip.', by: 'Follows from “don’t change the global navigation”' },
      { what: 'Three ways off: the same button, the rail’s close, or switching to the list view.', by: 'Design call in the build' },
    ],
    status: 'built',
  },
  {
    id: 'rail-box',
    area: 'every-course',
    title: 'No instruction box under the heat map',
    source: 'justin-18',
    origin: 'Justin pointed at the box under the map (“Tap a cell to jump the sheet there…”) and asked to remove it.',
    before: { img: D18('27-dec17'), caption: 'Before: the instruction box sat under the map, in the rail.', href: alt('#/tee-sheet', 'three-nines') },
    after: { img: D18('27-on'), caption: 'After: the key follows the map directly. Hovering a cell names it (nine, time, what is there).', href: alt('#/tee-sheet', 'three-nines') },
    why: ['Instructions take room the map can use. Tap to jump is learned once; a hover label still names any cell for a mouse.'],
    decisions: [{ what: 'Each cell got a hover label so nothing the box said is lost on a mouse.', by: 'Design call in the build' }],
    status: 'built',
  },

  /* ------------------------------------------------------------- register */
  {
    id: 'register-groups',
    area: 'register',
    title: 'Color as a dot, groups always on screen, Favorites first',
    source: 'call',
    origin: 'Weston preferred the color-dot approach from the Dec 16 proposals: quick to recognise without reading every button, and less space. The pain point today is going into a subgroup and then back, back, back to reach another group.',
    before: { img: D18('reg-before'), caption: 'V1 → V2: color-blocked group tiles; inside a group, Back to reach another.', href: cur('#/register') },
    after: { img: D18('reg-after'), caption: 'Alt: groups stay in a side rail with a color dot; white item tiles; the register opens on Favorites.', to: 'prototypes-alt-register-categories--side-rail-favorites' },
    why: [
      'Every group one tap from anywhere removes back-back-back.',
      'A dot keeps the color recognition without color blocks, and white tiles take less room.',
      'Each register rings up a few items most. Favorites puts them first.',
    ],
    decisions: [
      { what: 'Five groups from the existing product categories: Golf, Golf shop, Snack bar, High speed, Combos. To confirm with pilot clubs.', by: 'Design call; question for Weston' },
      { what: 'The rail sits on the right, the order on the left.', by: 'Design call; question for Weston' },
      { what: 'Favorites wired for Register 1 at the pro shop counter; snack bar, range and cart sets sketched in code.', by: 'Design call in the build' },
    ],
    status: 'built',
  },
  {
    id: 'rail-or-pills',
    area: 'register',
    title: 'Side rail or top pills',
    source: 'call',
    origin: 'Weston is open to either a side rail or top-level pills and wants pilot clubs to choose.',
    before: { img: D18('reg-before'), caption: 'V1 → V2: one layout, color blocks.', href: cur('#/register') },
    after: { img: D18('reg-pills'), caption: 'Alt with Top pills: the same groups as pills above the items. A Categories switch in the top bar flips between the two.', to: 'prototypes-alt-register-categories--top-pills' },
    why: ['Both solve back-back-back. Building both lets the clubs answer instead of us guessing.'],
    decisions: [
      { what: 'Side rail is the default; Top pills one switch away, linkable with cats=pills.', by: 'Design call in the build' },
    ],
    status: 'feedback',
  },
  {
    id: 'keypad',
    area: 'register',
    title: 'A keypad close at hand for custom orders',
    source: 'call',
    origin: 'Raised on the call while going through register research: the keypad should be easy to reach for a custom order.',
    before: { img: D18('keypad-before'), caption: 'V1 → V2: a custom amount goes through Open item, a dialog with a name, a price field and a quantity.', href: cur('#/register') },
    after: { img: D18('keypad-after'), caption: 'Alt: Keypad under the groups opens a full amount pad where the items sit. Ring it under picks the group that names the line.', to: 'prototypes-alt-register-categories--keypad' },
    why: [
      'A custom sale is common at the snack bar and the range. A pad in place of the items is one tap, not a dialog.',
      'Cents first, like every amount on the terminal: 1, 2, 5, 0 reads $12.50.',
    ],
    decisions: [
      { what: 'Keypad sits under the groups in the rail, and at the end of the pills.', by: 'Design call in the build' },
      { what: 'Open item stays in the top bar, for credits.', by: 'Design call in the build' },
      { what: 'A hardware keyboard keys it too.', by: 'Design call in the build' },
    ],
    status: 'built',
  },

  /* ------------------------------------------------------------ prototype */
  {
    id: 'alt-fork',
    area: 'prototype',
    title: 'Alt: a second line of the prototype',
    source: 'justin-17',
    origin: 'Justin asked for a Prototypes document and for the prototype to be versioned or forked before taking new direction, then for the call’s feedback to go into Alt with a version log.',
    before: { caption: 'There was one prototype line: the current Birdie (V1 → V2).' },
    after: { img: D18('alt-log'), caption: 'Alt is an edition of the same app, forked from V1 → V2 as merged on Dec 16. Start Here › Prototypes describes every version; Prototypes › Alt › Version log lists every change.', to: 'prototypes-alt-version-log--overview' },
    why: [
      'The current Birdie stays exactly as it was, so it can still be shown as today’s design.',
      'One app with an edition switch means one link shows either version, and fixes reach both.',
    ],
    decisions: [
      { what: 'Fork as an edition (edition=alt) rather than a copied app.', by: 'Recommended in the build; Justin went ahead with it' },
      { what: 'Everything from the Dec 17 call is built only in Alt.', by: 'Justin, Dec 17' },
    ],
    status: 'new',
  },
  {
    id: 'course-switch',
    area: 'prototype',
    title: 'A Course switch in the device panel',
    source: 'justin-17',
    origin: 'Asked how the 27-hole features should come into the 18-hole sheet, Justin answered: add a second dropdown next to the devices to show which type of course it is.',
    before: { img: D18('panel-before'), caption: 'V1 → V2: the device panel picks only the device.', href: cur('#/tee-sheet') },
    after: { img: D18('panel-after'), caption: 'Alt: a second dropdown, Course: 18 holes, 27 holes or 9 holes. The collapsed pill names the course too.', href: alt('#/tee-sheet') },
    why: ['One link can show the same screen on every course, without editing the URL.'],
    decisions: [
      { what: 'Picking a course reloads the same screen on that course.', by: 'Design call in the build' },
      { what: 'Only in Alt, so the current Birdie’s panel is unchanged.', by: 'Design call in the build' },
    ],
    status: 'new',
  },
  {
    id: 'flows',
    area: 'prototype',
    title: 'Every flow, with its edge cases',
    source: 'justin-17',
    origin: 'Justin asked for Birdie flow maps like the kiosk’s, with every edge case. On the call Weston had seen the kiosk’s flow map, which resolved the new-account loop.',
    before: { caption: 'There were no flow maps for Birdie.' },
    after: { img: D18('flows-after'), caption: 'Alt › Flows: 12 flows, 42 edge cases, 109 screens of real Alt, as a tablet map and a phone map. Edge cases in amber; screens not built yet as dashed placeholders.', to: 'prototypes-alt-flows-overview--overview' },
    why: ['A flow map shows every path a clerk can take, so gaps show up as dashed boxes before a club finds them.'],
    decisions: [
      { what: 'Four areas: golf at the counter, register sales, credits and accounts, food and drink on the handheld.', by: 'Justin’s answer, Dec 17' },
      { what: 'Show Alt, not the current Birdie.', by: 'Justin’s answer, Dec 17' },
      { what: 'A flow map with screenshots, not a list of steps.', by: 'Justin’s answer, Dec 17' },
      { what: 'Separate maps for the tablet and the phone.', by: 'Justin’s answer, Dec 17' },
    ],
    status: 'new',
  },
];
