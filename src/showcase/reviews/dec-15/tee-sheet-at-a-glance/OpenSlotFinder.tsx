import { useMemo, useState } from 'react';
import { Box, ButtonBase, Switch, Typography } from '@mui/material';
import { md3 } from '../../../../theme/tokens';
import { Icon } from '../../../../pos/components/primitives';
import { Stack } from '../../../../pos/components/Stack';
import { COURSES, DAY_END, DAY_START, NINE_ONLY_FROM, NOW, TURN, courseById, fmtTime, heldSeats, openSeats, rotationFrom, rowAt, type CourseId, type Day, type Row } from './glance-data';
import type { RailApi } from './GlanceTeeSheet';

/**
 * Proposal C · **Find an opening.** The rail starts from the question on the phone ("four of us,
 * 18 holes, around 10?") instead of from the picture. Staff set party size, 9 or 18, and a time,
 * and the rail lists the closest openings, already checked against the club's rules:
 *
 * - **18 holes** only before 3 PM, and only where the group can make the turn: on a rotation's first
 *   nine the crossover seats are held automatically; anywhere else the next nine must have room
 *   2 h 08 later. The short course is 9 holes.
 * - **Crossover holds** stay out of the results unless staff switch on **Include crossover holds**:
 *   the client's "squeeze someone out" case, allowed for staff but marked.
 * - **The ribbon** at the top is the 10,000-foot view of the answer: every opening that fits, on
 *   every course, across the day. Tap it, or a result, and the sheet jumps there.
 */

const AROUND = [
  { label: 'Now', time: NOW },
  { label: '8 AM', time: 8 * 60 },
  { label: '10 AM', time: 10 * 60 },
  { label: '12 PM', time: 12 * 60 },
  { label: '2 PM', time: 14 * 60 },
  { label: '4 PM', time: 16 * 60 },
];

const NEXT_NINE: Record<CourseId, CourseId | null> = { ponds: 'valley', valley: 'rolling', rolling: 'ponds', short: null };

interface Opening {
  course: CourseId;
  time: number;
  free: number;
  usesHold: boolean;
  note: string;
}

function findOpenings(day: Day, party: number, holes: 9 | 18, includeHolds: boolean): Opening[] {
  const out: Opening[] = [];
  for (const r of day.rows) {
    if (r.time < NOW) continue;
    const open = openSeats(r);
    const held = includeHolds ? heldSeats(r) : 0;
    if (open + held < party) continue;
    const usesHold = open < party;
    const check = fits(day, r, party, holes);
    if (!check.ok) continue;
    out.push({ course: r.course, time: r.time, free: open + held, usesHold, note: usesHold ? 'Crossover hold · staff only' : check.note });
  }
  return out;
}

function fits(day: Day, r: Row, party: number, holes: 9 | 18): { ok: boolean; note: string } {
  if (holes === 9) return { ok: true, note: r.course === 'short' ? 'Par 3 · 9 holes' : '9 holes' };
  if (r.course === 'short') return { ok: false, note: '' };
  if (r.time >= NINE_ONLY_FROM) return { ok: false, note: '' };
  const rot = rotationFrom(r.course, r.time);
  if (rot) return { ok: true, note: `Turns to ${courseById(rot.to).name} ${fmtTime(r.time + TURN)}, seat held` };
  const next = NEXT_NINE[r.course]!;
  const back = rowAt(day, next, r.time + TURN);
  if (!back || back.band || openSeats(back) < party) return { ok: false, note: '' };
  return { ok: true, note: `Turns to ${courseById(next).name} ${fmtTime(back.time)}, ${openSeats(back)} open` };
}

export function OpenSlotFinder({ api, defaults }: { api: RailApi; defaults?: { party?: number; holes?: 9 | 18; around?: number; holds?: boolean } }) {
  const [party, setParty] = useState(defaults?.party ?? 4);
  const [holes, setHoles] = useState<9 | 18>(defaults?.holes ?? 18);
  const [around, setAround] = useState(defaults?.around ?? 10 * 60);
  const [holds, setHolds] = useState(defaults?.holds ?? false);
  const { day, window: win, view, focus } = api;

  const all = useMemo(() => findOpenings(day, party, holes, holds), [day, party, holes, holds]);
  const closest = useMemo(() => [...all].sort((a, b) => Math.abs(a.time - around) - Math.abs(b.time - around) || a.time - b.time).slice(0, 7), [all, around]);

  const RIB_W = 252;
  const xOf = (t: number) => ((t - DAY_START) / (DAY_END - DAY_START)) * RIB_W;
  const viewCourses = view === 'short' ? ['short'] : ['ponds', 'valley', 'rolling'];
  const emptyReason = holes === 18 && around >= NINE_ONLY_FROM ? 'After 3 PM the nines are 9 holes only, so golfers can finish.' : `Nothing left for ${party} ${party === 1 ? 'player' : 'players'}, ${holes} holes. Try fewer players or 9 holes.`;

  return (
    <Stack sx={{ flex: 1, minHeight: 0, px: 1.25, pt: 1, gap: 1 }} data-finder>
      <Field label="PLAYERS">
        {[1, 2, 3, 4].map((n) => (
          <Chip key={n} data-party={n} on={party === n} onClick={() => setParty(n)}>
            {n}
          </Chip>
        ))}
      </Field>
      <Field label="HOLES">
        {([9, 18] as const).map((h) => (
          <Chip key={h} data-holes={h} on={holes === h} onClick={() => setHoles(h)} grow>
            {h} holes
          </Chip>
        ))}
      </Field>
      <Field label="AROUND">
        {AROUND.map((a) => (
          <Chip key={a.label} data-around={a.label} on={around === a.time} onClick={() => setAround(a.time)} small>
            {a.label}
          </Chip>
        ))}
      </Field>
      <Stack direction="row" alignItems="center" sx={{ px: 1, py: 0.25, borderRadius: 1.5, bgcolor: holds ? '#fff4e5' : md3.surfaceContainer }}>
        <Icon name="call_split" size={16} color={holds ? '#b45309' : md3.onSurfaceVariant} />
        <Typography sx={{ fontSize: 12, fontWeight: 700, flex: 1, ml: 0.75 }}>Include crossover holds</Typography>
        <Switch size="small" checked={holds} onChange={(_, v) => setHolds(v)} slotProps={{ input: { 'aria-label': 'Include crossover holds', ...({ 'data-include-holds': true } as object) } }} />
      </Stack>

      {/* The answer from 10,000 feet: every opening that fits, by course, across the day. */}
      <Box data-finder-ribbon sx={{ position: 'relative', pt: 1.75 }}>
        {[6, 9, 12, 15, 18].map((h) => (
          <Typography key={h} sx={{ position: 'absolute', top: 0, left: xOf(h * 60) + 40, transform: 'translateX(-50%)', fontSize: 9, fontWeight: 700, color: md3.onSurfaceVariant }}>
            {h % 12 === 0 ? 12 : h % 12}
            {h >= 12 ? 'p' : 'a'}
          </Typography>
        ))}
        {COURSES.map((c) => {
          const marks = all.filter((o) => o.course === c.id);
          return (
            <Stack key={c.id} direction="row" alignItems="center" sx={{ height: 16 }}>
              <Typography sx={{ width: 40, fontSize: 9.5, fontWeight: 800, color: c.accent }}>{c.abbr}</Typography>
              <Box
                data-ribbon-course={c.id}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const t = DAY_START + ((e.clientX - r.left) / r.width) * (DAY_END - DAY_START);
                  const near = marks.reduce<typeof marks[number] | undefined>((a, o) => (!a || Math.abs(o.time - t) < Math.abs(a.time - t) ? o : a), undefined);
                  api.jump(c.id, near ? near.time : t);
                }}
                sx={{ position: 'relative', width: RIB_W, height: 12, bgcolor: md3.surfaceContainer, borderRadius: 0.75, cursor: 'pointer', outline: viewCourses.includes(c.id) ? `1px solid ${md3.outlineVariant}` : undefined }}
              >
                <Box sx={{ position: 'absolute', left: 0, width: xOf(NOW), top: 0, bottom: 0, bgcolor: 'rgba(0,0,0,.06)', borderRadius: 0.75 }} />
                {marks.map((o) => (
                  <Box key={o.time} sx={{ position: 'absolute', left: xOf(o.time), width: Math.max(2, xOf(o.time + c.interval) - xOf(o.time) - 0.5), top: 1, bottom: 1, bgcolor: o.usesHold ? '#d97706' : md3.primary, borderRadius: 0.25 }} />
                ))}
              </Box>
            </Stack>
          );
        })}
        <Box data-glance-window sx={{ position: 'absolute', top: 14, bottom: -2, left: 40 + xOf(win.from), width: Math.max(4, xOf(win.to + 8) - xOf(win.from)), border: `1.5px solid ${md3.onSurface}`, borderRadius: 0.75, pointerEvents: 'none' }} />
        <Box sx={{ position: 'absolute', top: 14, bottom: -2, left: 40 + xOf(NOW), width: 1.5, bgcolor: '#dc2626', pointerEvents: 'none' }} />
      </Box>

      <Typography data-finder-count sx={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '.05em', color: md3.onSurfaceVariant }}>
        {all.length} OPENINGS · CLOSEST TO {AROUND.find((a) => a.time === around)?.label.toUpperCase()}
      </Typography>
      <Stack gap={0.5} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pb: 1 }}>
        {closest.length > 0 && holes === 18 && around >= NINE_ONLY_FROM && (
          <Box data-finder-rule sx={{ px: 1, py: 0.75, borderRadius: 1.5, bgcolor: '#fff4e5', color: '#7c2d12', fontSize: 11.5, lineHeight: '15px', fontWeight: 600 }}>
            After 3 PM the nines are 9 holes only, so golfers can finish. These are the closest 18-hole times before 3.
          </Box>
        )}
        {closest.length === 0 && (
          <Box data-finder-empty sx={{ p: 1.25, borderRadius: 1.5, bgcolor: md3.surfaceContainer, fontSize: 12, lineHeight: '17px', color: md3.onSurfaceVariant }}>
            {emptyReason}
          </Box>
        )}
        {closest.map((o) => {
          const c = courseById(o.course);
          const on = focus?.course === o.course && focus.time === o.time;
          return (
            <ButtonBase
              key={`${o.course}-${o.time}`}
              data-opening={`${o.course}-${o.time}`}
              onClick={() => api.jump(o.course, o.time)}
              sx={{ justifyContent: 'flex-start', textAlign: 'left', gap: 1, px: 1, py: 0.75, borderRadius: 1.5, bgcolor: '#fff', border: `1.5px solid ${on ? md3.onSurface : md3.outlineVariant}`, borderLeft: `4px solid ${c.accent}` }}
            >
              <Typography sx={{ width: 62, fontSize: 13, fontWeight: 900 }}>{fmtTime(o.time)}</Typography>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 800 }}>
                  {c.name} · {o.free} open
                </Typography>
                <Typography noWrap sx={{ fontSize: 10.5, color: o.usesHold ? '#b45309' : md3.onSurfaceVariant, fontWeight: o.usesHold ? 800 : 500 }}>
                  {o.note}
                </Typography>
              </Box>
              <Icon name="chevron_right" size={18} color={md3.onSurfaceVariant} />
            </ButtonBase>
          );
        })}
      </Stack>
    </Stack>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Stack direction="row" alignItems="center" gap={0.5}>
      <Typography sx={{ width: 58, flexShrink: 0, fontSize: 10, fontWeight: 800, letterSpacing: '.05em', color: md3.onSurfaceVariant }}>{label}</Typography>
      <Stack direction="row" gap={0.5} sx={{ flex: 1, minWidth: 0 }}>
        {children}
      </Stack>
    </Stack>
  );
}

function Chip({ on, onClick, children, grow, small, ...rest }: { on: boolean; onClick: () => void; children: React.ReactNode; grow?: boolean; small?: boolean } & Record<`data-${string}`, unknown>) {
  return (
    <ButtonBase
      {...rest}
      aria-pressed={on}
      onClick={onClick}
      sx={{ flex: grow || !small ? 1 : undefined, minWidth: small ? 0 : 34, height: 30, px: small ? 0.75 : 1, borderRadius: 99, fontSize: small ? 11 : 13, fontWeight: 800, border: `1.5px solid ${on ? md3.onSurface : md3.outlineVariant}`, bgcolor: on ? md3.onSurface : '#fff', color: on ? '#fff' : md3.onSurface, whiteSpace: 'nowrap' }}
    >
      {children}
    </ButtonBase>
  );
}
