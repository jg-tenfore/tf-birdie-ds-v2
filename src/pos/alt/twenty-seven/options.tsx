import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import type { TeeSetup } from './day27';

/**
 * How the 27-hole sheet opens, for a story that renders it inside the full app (`Screen` →
 * `PosApp`), where props can't reach it. The prototype passes nothing: the sheet reads its setup
 * from the link (`?intervals=…&starts=…`) or falls back to the default.
 */
export interface TwentySevenOptions {
  setup?: TeeSetup;
  /** Minutes after midnight to scroll the sheet to. Defaults to just before now (1:12 PM). */
  startAt?: number;
  /** The At a glance rail open on load. Defaults to open. */
  railOpen?: boolean;
}

const Ctx = createContext<TwentySevenOptions>({});

export function TwentySevenOptionsProvider({ value, children }: { value: TwentySevenOptions; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTwentySevenOptions = () => useContext(Ctx);
