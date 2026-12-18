import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * Alt (Dec 17): where the register's categories sit. Weston is open to a side rail or a row of
 * pills across the top and wants the pilot clubs to choose, so Alt has both behind a switch in the
 * register's top bar: **Categories: Side rail | Top pills**.
 *
 * The choice is in the address bar as `?cats=rail` or `?cats=pills`, so a link can be sent to a
 * pilot club already showing one. Side rail is the default.
 */
export type CategoryLayout = 'rail' | 'pills';

export const CATEGORY_LAYOUTS: { id: CategoryLayout; label: string }[] = [
  { id: 'rail', label: 'Side rail' },
  { id: 'pills', label: 'Top pills' },
];

export const isCategoryLayout = (v: unknown): v is CategoryLayout => v === 'rail' || v === 'pills';

/** `?cats=` from a query string, or null. */
export function layoutFromSearch(search: string): CategoryLayout | null {
  const v = new URLSearchParams(search).get('cats');
  return isCategoryLayout(v) ? v : null;
}

/** The same URL with `?cats=` set, hash and other params kept. */
export function withCatsParam(href: string, layout: CategoryLayout): string {
  const url = new URL(href);
  url.searchParams.set('cats', layout);
  return url.toString();
}

/**
 * A layout pinned from outside — a story. When set, the register starts on it and leaves the
 * address bar alone (Storybook owns its own URL).
 */
const PinnedLayout = createContext<CategoryLayout | null>(null);

export function CategoryLayoutProvider({ layout, children }: { layout: CategoryLayout; children: ReactNode }) {
  return <PinnedLayout.Provider value={layout}>{children}</PinnedLayout.Provider>;
}

/** The register's category layout and its setter. */
export function useCategoryLayout(): [CategoryLayout, (l: CategoryLayout) => void] {
  const pinned = useContext(PinnedLayout);
  const [layout, setLayout] = useState<CategoryLayout>(
    () => pinned ?? (typeof window === 'undefined' ? null : layoutFromSearch(window.location.search)) ?? 'rail',
  );
  const set = useCallback(
    (l: CategoryLayout) => {
      setLayout(l);
      if (pinned == null && typeof window !== 'undefined') {
        const next = withCatsParam(window.location.href, l);
        // `replaceState` keeps the hash (the register routes on it) and adds no history entry.
        if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
      }
    },
    [pinned],
  );
  return [layout, set];
}
