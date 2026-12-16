/**
 * Reviews › Dec 15: every topic from the Dec 11 catchup, with the original design, the proposal, and
 * who said what about it. One list feeds the Today vs proposal page and each person's page, so the
 * three can't disagree. Images live in `.storybook/static/docs/reviews/dec-15/`.
 *
 * Feedback is paraphrased from the transcript; text in quotes is what was said.
 */

export type Person = 'Weston' | 'Jarrette' | 'Jonathan';
export type Tone = 'positive' | 'negative' | 'ask' | 'neutral';

export interface Shot {
  img?: string;
  caption: string;
  /** A story id to open it live. */
  link?: string;
}

export interface Topic {
  id: string;
  title: string;
  today: Shot;
  proposal: Shot & { keep?: boolean };
  feedback: { who: Person; tone: Tone; text: string }[];
}

const img = (n: string) => `docs/reviews/dec-15/${n}.webp`;
const R1 = 'reviews-dec-15-1-pro-shop-like-quick-order';
const R3 = 'reviews-dec-15-3-the-order-beside-the-tee-sheet';
const R4 = 'reviews-dec-15-4-a-calmer-tee-sheet';

export const TOPICS: Topic[] = [
  {
    id: 'order-on-the-sheet',
    title: 'Building the order on the tee sheet',
    today: { img: img('tee-order'), caption: 'Today: the order rail on the left pushes the sheet; the reservation panel slides over from the right.', link: 'weston-edits-13-·-order-rail-tablet--empty-and-so-collapsible' },
    proposal: { img: img('mock-push-18'), caption: 'Proposal: the same on an 18-hole sheet, where there is room. Off until something is on the order; it closes itself once paid.', link: `${R3}--eighteen-holes-pushes` },
    feedback: [
      { who: 'Weston', tone: 'positive', text: 'Stay on the tee sheet, add a player, pay, the next one — "you don’t lose context." Speed is what clubs ask for.' },
      { who: 'Jonathan', tone: 'positive', text: '"It’s so clean. It looks so advanced and innovative."' },
      { who: 'Jarrette', tone: 'positive', text: '"So much better than what we have now." "1,000% better."' },
      { who: 'Jarrette', tone: 'negative', text: '"We’re going to get complaints that it’s taking up real estate." Dismissing it is an extra click.' },
      { who: 'Jarrette', tone: 'ask', text: 'When the clerk is just working the sheet, the order is gone and out of the way.' },
      { who: 'Weston', tone: 'neutral', text: 'By default it is off; it opens when something is added, and a button opens it by hand.' },
    ],
  },
  {
    id: 'push-or-overlay',
    title: 'Push or overlay on a multi-course sheet',
    today: { img: img('mock-push-3'), caption: 'Today’s behavior with three nines on a Clover Mini (mockup): pushing leaves 70px a slot and cuts names.', link: `${R3}--three-nines-pushing` },
    proposal: { img: img('mock-overlay-3'), caption: 'Proposal: where pushing would cut names, the order overlays the sheet until it is paid. The table shows which devices and courses.', link: `${R3}--how-much-sheet-is-left` },
    feedback: [
      { who: 'Jarrette', tone: 'negative', text: '"Horizontal real estate is so important on this tee sheet." Eleven years of "I want to see more tee times… I don’t want the names cut off."' },
      { who: 'Jarrette', tone: 'ask', text: 'Overlay it over the tee sheet instead of squeezing it to the right.' },
      { who: 'Weston', tone: 'negative', text: 'Pushes back on overlay: "I’d rather see what’s actually on the tee sheet."' },
      { who: 'Jonathan', tone: 'ask', text: '"What do you do if you have 3 nines on there?"' },
      { who: 'Jarrette', tone: 'neutral', text: 'On an iPad, or with a back nine, it is tight; on a plain 18 it is not an issue. "You kind of need both."' },
    ],
  },
  {
    id: 'reservation-panel',
    title: 'The reservation panel sliding over',
    today: { img: img('tee-res'), caption: 'Today: a reservation slides over the sheet from the right.' },
    proposal: { keep: true, caption: 'Keep as it is.' },
    feedback: [{ who: 'Jarrette', tone: 'positive', text: '"I love the slide-in from the right." Zoomed in on one group, you don’t need the sheet.' }],
  },
  {
    id: 'compact',
    title: 'More tee times on screen',
    today: { img: img('tee'), caption: 'Today: comfortable rows, about two hours on a Clover Mini.' },
    proposal: { img: img('tee-compact'), caption: 'Proposal: compact rows (they exist in the tee sheet settings) by default on a mouse device; comfortable on touch.', link: 'prototypes-tablet-tee-sheet-sheet-views--compact-rows' },
    feedback: [
      { who: 'Weston', tone: 'positive', text: 'A compact view shows about four hours of tee times; with a mouse on the new platforms it makes more sense.' },
      { who: 'Weston', tone: 'negative', text: 'It works worse with touch, because everything gets smaller.' },
      { who: 'Jarrette', tone: 'positive', text: 'Agreed ("Mm-hmm").' },
    ],
  },
  {
    id: 'times-each',
    title: 'The time on each course column',
    today: { img: img('three-nines'), caption: 'Today: one time column, on the far left, however many courses.', link: 'prototypes-tablet-tee-sheet-club-layouts--three-nines' },
    proposal: { img: img('mock-times'), caption: 'Proposal: the time beside each course where slots stay wide enough (two courses). With three nines on a Clover Mini, one time column pinned while the sheet scrolls.', link: `${R4}--time-on-each-course` },
    feedback: [
      { who: 'Jarrette', tone: 'ask', text: '"We still haven’t solved the problem of putting the times on each column," so nobody has to look all the way left.' },
      { who: 'Weston', tone: 'neutral', text: 'Not needed on an 18-hole course; yes for multi-course.' },
      { who: 'Jarrette', tone: 'neutral', text: '"People may still want it", for consistency.' },
    ],
  },
  {
    id: 'contrast',
    title: 'Contrast on the tee sheet',
    today: { img: img('tee-compact'), caption: 'Today: navy striped blocks, solid dark-green bookings, a black Register button.' },
    proposal: { img: img('mock-calm'), caption: 'Proposal: one strong color for the primary action; paid bookings tonal with a green edge; blocks a light gray hatch; outlined secondary buttons.', link: `${R4}--calm` },
    feedback: [
      { who: 'Jarrette', tone: 'negative', text: '"Black, white, black, white, blue… it makes your eye compete for focus."' },
      { who: 'Weston', tone: 'positive', text: 'Agreed: "we can clean the colors up"; the pass was about function.' },
    ],
  },
  {
    id: 'profile',
    title: 'Customer profile in place',
    today: { img: img('profile'), caption: 'Today: open the customer from the reservation, edit them, see rewards, rain checks and history.', link: 'weston-edits-4-·-customer-profile-tablet--booker-record' },
    proposal: { keep: true, caption: 'Keep as it is.' },
    feedback: [
      { who: 'Weston', tone: 'positive', text: 'Open a customer from the tee sheet and change their email right there; see their history.' },
      { who: 'Jarrette', tone: 'positive', text: '"Edit it right there. See their gift cards" instead of a customer search.' },
    ],
  },
  {
    id: 'pro-shop',
    title: 'The Pro Shop register',
    today: { img: img('proshop-snacks'), caption: 'Today: color-blocked group tiles take the top third; five items a row with a tinted footer, about eight on screen.' },
    proposal: { img: img('mock-a'), caption: 'Proposal A: Quick Order’s white pills with a color dot, always on screen; white tiles seven a row, 21 on screen.', link: `${R1}--white-pills-with-a-dot` },
    feedback: [
      { who: 'Jarrette', tone: 'negative', text: 'The group tiles on top take "way too much space"; "they’re only going to fit like 8 things."' },
      { who: 'Jonathan', tone: 'negative', text: 'The buttons are "twice the size they need to be based on the text"; Drinks is about a third of the screen.' },
      { who: 'Jarrette', tone: 'negative', text: 'No khaki footer on the tiles: "white, white, white, just easy on the eyes." The colors are too distracting.' },
      { who: 'Jarrette', tone: 'neutral', text: 'Understands why groups have colors: you know Golf Balls is red from the corner of your eye.' },
      { who: 'Jarrette', tone: 'ask', text: 'Replace the color blocks with Quick Order’s white pills, and make the images smaller to fit 6, 12 or 18.' },
      { who: 'Weston', tone: 'positive', text: 'Groups always on screen "could reduce the amount of clicks because you’re not hitting back, back, back."' },
      { who: 'Jonathan', tone: 'neutral', text: 'A gradient could keep the color for clubs that want it, and look more professional.' },
    ],
  },
  {
    id: 'quick-order',
    title: 'Quick Order, the model',
    today: { img: img('quick'), caption: 'Today: Quick Order — white pills, white photo tiles.' },
    proposal: { keep: true, caption: 'Keep, and make the Pro Shop match it.', link: `${R1}--white-pills-with-a-dot` },
    feedback: [
      { who: 'Jarrette', tone: 'positive', text: '"Why isn’t Pro Shop like this? This looks way better." "This exact screen would be perfect."' },
      { who: 'Jonathan', tone: 'positive', text: '"It just looks so much more professional."' },
    ],
  },
  {
    id: 'group-pictures',
    title: 'Pictures for product groups',
    today: { img: img('proshop-snacks'), caption: 'Today: each group is a colored tile with an icon.' },
    proposal: { img: img('mock-c'), caption: 'Proposal C: optional per group, the picture fills the last quarter of the pill, the word fading into it.', link: `${R1}--pills-ending-in-a-picture` },
    feedback: [
      { who: 'Jarrette', tone: 'positive', text: 'Fine without images "if we’re saving space."' },
      { who: 'Jarrette', tone: 'ask', text: 'Or the image "on the end… the last 25% of the thing," full height, optional.' },
      { who: 'Weston', tone: 'neutral', text: '"Maybe people want the product group images, and if they do, then we’ll adjust."' },
    ],
  },
  {
    id: 'forty-groups',
    title: 'A shop with 20 or 40 groups',
    today: { img: img('proshop-snacks'), caption: 'Today: groups filter down to subgroups; 20 color blocks would fill the screen.' },
    proposal: { img: img('mock-40'), caption: 'Proposal: three lines of pills, the rest behind More; a group picked from More takes its place.', link: `${R1}--forty-groups` },
    feedback: [
      { who: 'Weston', tone: 'ask', text: '"If you have 40 product groups, what does that do to us?" Twenty is "perfectly normal".' },
      { who: 'Jarrette', tone: 'negative', text: 'Twenty of those big color blocks is the problem.' },
    ],
  },
  {
    id: 'handheld',
    title: 'The handheld register',
    today: { img: img('quest-register'), caption: 'Today: rainbow category tiles on the Quest.' },
    proposal: { img: img('mock-hl'), caption: 'Proposal: a white list with the color as a dot; twice as many on one screen.', link: 'reviews-dec-15-2-handheld-without-the-rainbow--white-list' },
    feedback: [
      { who: 'Jarrette', tone: 'negative', text: '"Get rid of all the rainbow stuff." "It takes away from it."' },
      { who: 'Jonathan', tone: 'negative', text: 'Next to everything else it looks homemade; at least a 50% gradient so it is less "kiddie".' },
      { who: 'Jonathan', tone: 'positive', text: '"I love how all the images, all everything is formatted. I love the popouts."' },
    ],
  },
  {
    id: 'demos',
    title: 'Demos and the PGA Show',
    today: { img: img('tablechart'), caption: 'Today: the table chart — real tables, built.', link: 'v1-→-v2-migration-10-·-table-chart-tablet--the-floor-as-saved' },
    proposal: { keep: true, caption: 'Proposal: lead demos with the table chart; a clean demo club with consistent images; check every flow with a mouse on a MacBook and a PC.' },
    feedback: [
      { who: 'Jonathan', tone: 'positive', text: '48 of 50 November demos said they would sign "if we just had nice tables instead of square boxes."' },
      { who: 'Jonathan', tone: 'ask', text: 'Standardized images and "even a cleaner demo site. It just improves your chances."' },
      { who: 'Weston', tone: 'ask', text: '"We should have a different demo account for them."' },
      { who: 'Jonathan', tone: 'ask', text: 'Release it at the PGA Show, on a MacBook, a PC and the Clover.' },
      { who: 'Jarrette', tone: 'positive', text: '"I’m ready to put this in. Let’s go."' },
    ],
  },
];
