import SHOTS from '../flow-shots.json';
import { SURFACES } from '../../SiteLink';
import { storyPath } from '../../docs-kit/docs-kit';

/**
 * The data behind Prototypes › Alt › Flows: the screenshots (`../flow-shots.json`, captured by
 * `scripts/capture-flows.mjs`) and the journey types a flow page is written in.
 *
 * Each entry of `flow-shots.json` is one screen, keyed by a kebab-case name:
 *
 *     "alt-tablet-tee-sheet": {
 *       "title": "Tee sheet",
 *       "device": "tablet",
 *       "url": "/?edition=alt&venue=eighteen&device=clover-mini#/tee-sheet"
 *     }
 *
 * `url` is a path, query and hash on the prototype dev server (the phone app is under
 * `/mobile/`, a phone screen is `#/<story id>`); `story` captures a Storybook story instead,
 * for a state no URL can reach.
 */
export interface ShotEntry {
  title: string;
  device: FlowDevice;
  url?: string;
  story?: string;
}

export type FlowDevice = 'tablet' | 'phone';

const SHOT_TABLE = SHOTS as Record<string, ShotEntry>;

/** A screen captured by `scripts/capture-flows.mjs` (`.storybook/static/docs/flows/<key>.webp`). */
export type ShotKey = keyof typeof SHOTS;

export const shotEntry = (key: ShotKey): ShotEntry => SHOT_TABLE[key];
export const shotTitle = (key: ShotKey) => SHOT_TABLE[key].title;
/** Relative, like every docs image: `.storybook/static` is served at the Storybook root. */
export const shotSrc = (key: ShotKey) => `docs/flows/${key}.webp`;

const IS_DEV = Boolean(import.meta.env?.DEV);
/** The same origin `SiteLink.tsx` links the prototype dev server at. */
const DEV_PROTOTYPE_ORIGIN = (import.meta.env?.VITE_PROTOTYPE_ORIGIN as string | undefined) ?? 'http://localhost:5173';

/**
 * Where a shot opens: the prototype URL for a `url` shot, Storybook for a `story` shot.
 *
 * On the dev server that is the `url` on the prototype's origin. On the built site each
 * edition is its own build (`alt/prototype/`, `alt/mobile/`, …) with its edition baked in, so
 * the `edition` parameter picks the directory and the rest of the query and the hash follow.
 */
export const shotHref = (key: ShotKey): string | null => {
  const shot = SHOT_TABLE[key];
  if (shot.url) {
    if (IS_DEV) return `${DEV_PROTOTYPE_ORIGIN}${shot.url}`;
    const url = new URL(shot.url, 'http://x');
    const mobile = url.pathname.startsWith('/mobile');
    const edition = url.searchParams.get('edition');
    url.searchParams.delete('edition');
    const surface =
      edition === 'alt' ? (mobile ? 'alt-mobile' : 'alt-tablet') : mobile ? 'current-mobile' : 'current-tablet';
    const venue = url.searchParams.get('venue');
    if (venue === SURFACES[surface].venue) url.searchParams.delete('venue');
    const query = url.searchParams.toString();
    return `./${SURFACES[surface].dir}/${query ? `?${query}` : ''}${url.hash}`;
  }
  if (shot.story) return storyHref(shot.story);
  return null;
};

/** A story in this Storybook, at the manager's `?path=` (so it opens with the sidebar). */
const storyHref = (id: string) => {
  let base = '';
  try {
    base = (window.top ?? window).location.href.split('?')[0];
  } catch {
    base = '';
  }
  return `${base}${storyPath(id)}`;
};

/** Whether a shot opens in the prototype or in Storybook, for the lightbox's button. */
export const shotOpensIn = (key: ShotKey): 'prototype' | 'storybook' | null =>
  SHOT_TABLE[key].url ? 'prototype' : SHOT_TABLE[key].story ? 'storybook' : null;

/* ----------------------------------------------------------------- journeys */

/**
 * One stop on a journey. `via` is what the staff member does (or what is true) to get here
 * from the step before; it labels the arrow in.
 */
export interface ScreenStep {
  /** The screenshot. Leave it out only with `missing` (and then give `title`). */
  shot?: ShotKey;
  /** The card's title; defaults to the shot's title. */
  title?: string;
  /** One short line beside the title: what this screen is for in this journey. */
  note?: string;
  via?: string;
  /** An edge case: drawn with an amber outline and an "Edge case" tag. */
  edge?: true;
  /** No screenshot yet: drawn as a dashed card with the title and this text. */
  missing?: string;
  /** Other ways out of this screen, each drawn on a row of its own below. */
  branches?: Branch[];
}

/** A pill instead of a screen: "joins the main path here" or "see another journey". */
export interface RefStep {
  ref: string;
  via?: string;
  /** Set to a journey's `id` to jump to it when the pill is clicked (within the same map). */
  journey?: string;
}

export type FlowStep = ScreenStep | RefStep;

export interface Branch {
  /** The condition or choice that sends the user down this branch. */
  when: string;
  steps: FlowStep[];
}

export interface Journey {
  id: string;
  name: string;
  summary: string;
  /** Which app the journey runs on; sets the thumbnail size. */
  device: FlowDevice;
  steps: FlowStep[];
}

export const isRef = (step: FlowStep): step is RefStep => 'ref' in step;

export const stepTitle = (step: ScreenStep) => step.title ?? (step.shot ? shotTitle(step.shot) : 'Untitled screen');
