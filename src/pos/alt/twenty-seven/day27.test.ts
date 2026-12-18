import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETUP,
  NINE_IDS,
  SAME_SETUP,
  TURN,
  buildDay27,
  landingTime,
  parseSetup,
  phaseAt,
  phaseLabel,
  rotationWindows,
  setupParams,
  teeTimes,
} from './day27';

describe('per-nine tee times', () => {
  it('runs each nine on its own interval and first tee time', () => {
    const ponds = teeTimes(DEFAULT_SETUP.ponds);
    const valley = teeTimes(DEFAULT_SETUP.valley);
    const rolling = teeTimes(DEFAULT_SETUP.rolling);
    expect(ponds.slice(0, 3)).toEqual([360, 368, 376]);
    expect(valley.slice(0, 3)).toEqual([360, 370, 380]);
    expect(rolling.slice(0, 3)).toEqual([390, 398, 406]);
    // Last tee time is before 7 PM.
    for (const t of [ponds, valley, rolling]) expect(t[t.length - 1]).toBeLessThan(19 * 60);
  });

  it('reads and writes the setup from a link, clamping what a hand-typed link gets wrong', () => {
    expect(parseSetup('?intervals=8,10,8&starts=6:00,6:00,6:30')).toEqual(DEFAULT_SETUP);
    expect(setupParams(DEFAULT_SETUP)).toEqual({ intervals: '8,10,8', starts: '6:00,6:00,6:30' });
    const odd = parseSetup('?intervals=3,99,x&starts=4:00,9:30,nope');
    expect(odd.ponds.interval).toBe(7);
    expect(odd.valley.interval).toBe(12);
    expect(odd.rolling.interval).toBe(DEFAULT_SETUP.rolling.interval);
    expect(odd.ponds.first).toBe(8 * 60); // 4:00 reads as 4 PM, held to 8:00 AM.
    expect(odd.valley.first).toBe(8 * 60);
    expect(odd.rolling.first).toBe(DEFAULT_SETUP.rolling.first);
  });
});

describe('crossovers on mismatched intervals', () => {
  it('land on the first receiving tee time at or after the turn', () => {
    const valley = teeTimes(DEFAULT_SETUP.valley);
    // A 6:00 Ponds group arrives at 8:08; Valley (10 min) has 8:00 and 8:10, so it lands at 8:10.
    expect(landingTime(valley, 360 + TURN)).toBe(8 * 60 + 10);
    expect(landingTime(valley, 8 * 60 + 10)).toBe(8 * 60 + 10);
  });

  it('places every crossover on the right row, never over four seats, with nothing else booked in a band', () => {
    for (const setup of [DEFAULT_SETUP, SAME_SETUP]) {
      const day = buildDay27(setup);
      expect(day.crossovers.length).toBeGreaterThan(20);
      for (const x of day.crossovers) {
        const times = teeTimes(setup[x.nine]);
        expect(x.time).toBe(landingTime(times, x.fromTime + TURN));
        expect(x.time - x.fromTime).toBeGreaterThanOrEqual(TURN);
        expect(x.time - x.fromTime).toBeLessThan(TURN + setup[x.nine].interval);
        const row = day.rowsByNine[x.nine].find((r) => r.time === x.time)!;
        expect(row.band).toBe(x.fromNine);
      }
      for (const n of NINE_IDS)
        for (const r of day.rowsByNine[n]) {
          expect(r.seats).toHaveLength(4);
          if (r.band) expect(r.seats.every((s) => s.state === 'crossover' || s.state === 'hold')).toBe(true);
        }
      // Every turning booking has its crossover, and the crossover seats add up.
      const turning = day.bookings.filter((b) => b.turnsTo && b.state !== 'noshow');
      expect(turning.length).toBe(day.crossovers.length);
    }
  });

  it('sends fewer 18s when the receiving nine runs slower than the sending one', () => {
    const mismatched = buildDay27(DEFAULT_SETUP);
    const same = buildDay27(SAME_SETUP);
    expect(mismatched.squeezed['ponds-valley'] ?? 0).toBeGreaterThan(same.squeezed['ponds-valley'] ?? 0);
  });

  it('is the same sheet on every build', () => {
    const a = buildDay27(parseSetup('?intervals=9,11,7&starts=6:15,6:00,6:45'));
    const b = buildDay27(parseSetup('?intervals=9,11,7&starts=6:15,6:00,6:45'));
    expect(b).toBe(a);
    expect(a.bookings.map((x) => x.id)).toEqual(b.bookings.map((x) => x.id));
  });
});

describe('the rotation in force', () => {
  it('reads the rotation for any time of day, per nine', () => {
    const day = buildDay27(DEFAULT_SETUP);
    const [pv, rp] = rotationWindows(DEFAULT_SETUP);
    expect(pv).toMatchObject({ from: 'ponds', to: 'valley', sendFirst: 360, sendLast: 9 * 60 + 52, recvFirst: 8 * 60 + 10, recvLast: 12 * 60 });
    // Rolling starts at 6:30, so its first tee time in the 8:00 rotation is 8:06; it lands on Ponds at 10:16.
    expect(rp).toMatchObject({ from: 'rolling', to: 'ponds', sendFirst: 8 * 60 + 6, recvFirst: 10 * 60 + 16 });

    expect(phaseLabel(phaseAt(day.phases.ponds, 7 * 60).current)).toBe('Turning to Valley · until 9:52 AM');
    expect(phaseLabel(phaseAt(day.phases.valley, 9 * 60).current)).toBe('Crossovers from Ponds · 8:10–12:00 PM');
    expect(phaseLabel(phaseAt(day.phases.ponds, 11 * 60).current)).toMatch(/^Crossovers from Rolling · 10:16–/);
    expect(phaseLabel(phaseAt(day.phases.rolling, 16 * 60).current)).toBe('9 holes only from 3:00 PM');
    // What comes after 9:52 on Ponds is visible from before it.
    // The 16-minute gap before Rolling's crossovers is skipped: the next thing is the crossovers.
    expect(phaseAt(day.phases.ponds, 9 * 60).next).toMatchObject({ kind: 'receive', other: 'rolling', start: 10 * 60 + 16 });
  });

  it('covers each nine from its first tee time to 7 PM without gaps', () => {
    const day = buildDay27(DEFAULT_SETUP);
    for (const n of NINE_IDS) {
      const ph = day.phases[n];
      expect(ph[0].start).toBe(DEFAULT_SETUP[n].first);
      expect(ph[ph.length - 1].end).toBe(19 * 60);
      for (let i = 1; i < ph.length; i++) expect(ph[i].start).toBe(ph[i - 1].end);
    }
  });
});
