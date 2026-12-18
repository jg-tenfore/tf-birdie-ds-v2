import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETUP,
  LAYOUT_18,
  LAYOUT_9,
  layoutFor,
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

describe('every course (Dec 18)', () => {
  it('turns the 18’s Front 9 to the Back 9, on the Back 9’s own tee times', () => {
    const L = LAYOUT_18;
    const day = buildDay27(L.defaultSetup, undefined, L);
    expect(Object.keys(day.rowsByNine)).toEqual(['front', 'back']);
    expect(day.windows.map((w) => `${w.from}-${w.to}`)).toEqual(['front-back']);
    expect(day.crossovers.length).toBeGreaterThan(10);
    for (const x of day.crossovers) {
      expect(x.fromNine).toBe('front');
      expect(x.nine).toBe('back');
      expect(x.time).toBe(landingTime(teeTimes(L.defaultSetup.back), x.fromTime + TURN));
    }
    for (const rows of Object.values(day.rowsByNine)) for (const r of rows) expect(r.seats).toHaveLength(4);
    expect(phaseLabel(phaseAt(day.phases.front, 7 * 60).current)).toBe('Turning to Back 9 · until 11:52 AM');
  });

  it('sends the 9’s 18s round again, back to the first tee 2 h 08 later', () => {
    const L = LAYOUT_9;
    const day = buildDay27(L.defaultSetup, undefined, L);
    expect(day.crossovers.length).toBeGreaterThan(10);
    for (const x of day.crossovers) {
      expect(x.nine).toBe('loop');
      expect(x.fromNine).toBe('loop');
      expect(x.time - x.fromTime).toBeGreaterThanOrEqual(TURN);
    }
    const row = day.rowsByNine.loop.find((r) => r.band)!;
    expect(row.seats.every((s) => s.state === 'hold' || s.state === 'crossover')).toBe(true);
    expect(phaseLabel(phaseAt(day.phases.loop, 9 * 60).current)).toMatch(/^Second nines/);
    expect(phaseLabel(phaseAt(day.phases.loop, 6 * 60).current)).toBe('18s go round again · until 8:00 AM');
  });

  it('picks the layout from the club and reads a link with that many nines', () => {
    expect(layoutFor('eighteen')).toBe(LAYOUT_18);
    expect(layoutFor('nine')).toBe(LAYOUT_9);
    expect(layoutFor('three-nines').nines).toEqual(NINE_IDS);
    const s = parseSetup('?intervals=9,11&starts=6:15,7:00', LAYOUT_18.defaultSetup, LAYOUT_18.nines);
    expect(s).toEqual({ front: { interval: 9, first: 375 }, back: { interval: 11, first: 420 } });
    expect(setupParams(s)).toEqual({ intervals: '9,11', starts: '6:15,7:00' });
  });
});
