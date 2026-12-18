import { md3, noteColors } from '../../../theme/tokens';
import { courseById } from '../../../showcase/reviews/dec-15/tee-sheet-at-a-glance/glance-data';
import type { NineId } from './day27';

/**
 * The 27-hole sheet's look, in one place.
 *
 * Each nine keeps the accent the Dec 15 review gave it (Ponds teal, Valley amber, Rolling rose).
 * A turning group, a crossover and a held seat all wear the accent of the nine they belong to,
 * so the color alone answers "whose group is this". Weston found the review's tints too faint to
 * read; here they are solid or striped, never a background wash on their own.
 */
const OWN: Record<string, string> = {
  // The 18 and the 9 (Dec 18) borrow the 27's teal and amber, so a Front 9 reads like Ponds and a
  // crossover onto the Back 9 like one onto Valley.
  front: courseById('ponds').accent,
  back: courseById('valley').accent,
  loop: courseById('ponds').accent,
};
export const accent = (n: NineId) => OWN[n] ?? courseById(n as 'ponds').accent;

/** Pixels per minute: an 8-minute tee time is 44 px tall, as on the review's sheet. */
export const PPM = 5.5;

/** The red "now" line, from the note palette. */
export const NOW_RED = noteColors.red.dot;

/** Solid diagonal stripes in a nine's color: crossovers, and the turn tab on a turning group. */
export const stripes = (c: string) => `repeating-linear-gradient(135deg, ${c} 0 7px, ${c}c7 7px 14px)`;

/** A held seat: light stripes of the source nine's color on white. */
export const holdFill = (c: string) => `repeating-linear-gradient(135deg, ${c}30 0 5px, #ffffff 5px 10px)`;

export const pastBg = md3.surface;
