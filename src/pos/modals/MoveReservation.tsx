import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, ButtonBase, Typography } from '@mui/material';
import { md3, radius } from '../../theme/tokens';
import { DEMO_TODAY, demoNow, demoRange, minutesOfDay } from '../data/bookings';
import { TIMES, formatTimeLabel, toDateStr } from '../data/courses';
import { Icon, PayBadge } from '../components/primitives';
import { Stack } from '../components/Stack';
import { dayLabel, isToday, parseDay, useSheetMoves } from '../components/use-sheet-moves';
import { playerName } from '../logic/reservation';
import { isMovable, planMoveTo } from '../logic/sheet-moves';
import { missingDemoDay } from '../state/demo-days';
import { dayBookings } from '../state/pos-store';
import { usePos } from '../state/PosProvider';
import type { Booking } from '../types';
import { Callout, FilledButton, ModalFrame, ModalSection, OutlineButton, PillGroup } from './ModalFrame';

/**
 * Move players to another time, course or day — Alt, from the Dec 23 call.
 *
 * Opened from a reservation it starts with that reservation alone; opened from a tee time it
 * starts with everyone at that time. Any of the players can stay behind. Only tee times with room
 * for the whole group side by side are offered, so there is no choice that then fails.
 */
export function MoveReservation({ timeMin, bookingId }: { timeMin: number; bookingId?: string }) {
  const { state, dispatch } = usePos();
  const { move } = useSheetMoves();
  const one = bookingId ? state.bookings.find((b) => b.id === bookingId) : undefined;
  const source = one ? [one] : dayBookings(state).filter((b) => b.timeMin === timeMin && isMovable(b));
  const fromDate = one?.date ?? toDateStr(state.currentDate);

  const [seats, setSeats] = useState<Record<string, number[]>>(() =>
    Object.fromEntries(source.map((b) => [b.id, b.playerStates.map((_, i) => i)])),
  );
  const [date, setDate] = useState(fromDate);
  const [courseId, setCourseId] = useState(source[0]?.course ?? state.courses[0]?.id ?? '');
  const [picked, setPicked] = useState<number | null>(null);

  // A day nobody has opened yet has no bookings in it, and would look wide open.
  useEffect(() => {
    const day = parseDay(date);
    const missing = missingDemoDay(state, day);
    if (missing.length) dispatch({ type: 'fillDemoDay', date, bookings: missing });
  }, [date, state, dispatch]);

  const picks = source.map((b) => ({ bookingId: b.id, seats: seats[b.id] ?? [] })).filter((p) => p.seats.length);
  const count = picks.reduce((n, p) => n + p.seats.length, 0);
  const course = state.courses.find((c) => c.id === courseId);

  const open = useMemo(() => {
    if (!picks.length) return [];
    const now = isToday(date) ? minutesOfDay(demoNow()) : 0;
    return TIMES.map((t) => t.totalMin).filter(
      (t) =>
        t >= now &&
        // Where they already are isn't a move.
        !(date === fromDate && picks.every((p) => source.find((b) => b.id === p.bookingId)?.course === courseId) && t === timeMin) &&
        planMoveTo(state.bookings, picks, course, { date, course: courseId, timeMin: t }, () => 'plan') !== null,
    );
    // `picks` and `source` are rebuilt each render from these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seats, date, courseId, state.bookings, state.courses]);

  // Another day opens on the same tee time when it has room, which is what a caller usually asks.
  const time = picked !== null && open.includes(picked) ? picked : date !== fromDate && open.includes(timeMin) ? timeMin : null;

  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const near = [...(list.current?.children ?? [])].find((el) => Number((el as HTMLElement).dataset.time) >= timeMin) as HTMLElement | undefined;
    if (list.current && near) list.current.scrollTop = near.offsetTop - list.current.offsetTop - 60;
  }, [date, courseId, timeMin]);

  const days = Array.from({ length: 4 }, (_, i) => {
    const d = DEMO_TODAY();
    d.setDate(d.getDate() + i);
    return toDateStr(d);
  });
  const { end } = demoRange();

  const toggle = (b: Booking, i: number) =>
    setSeats((s) => {
      const has = s[b.id] ?? [];
      return { ...s, [b.id]: has.includes(i) ? has.filter((x) => x !== i) : [...has, i].sort((x, y) => x - y) };
    });

  return (
    <ModalFrame
      width={600}
      tall
      title="Move players"
      subtitle={`From ${formatTimeLabel(timeMin)} · ${dayLabel(fromDate)}`}
      icon="swap_horiz"
      actions={
        <>
          <OutlineButton onClick={() => dispatch({ type: 'closeModal' })}>Cancel</OutlineButton>
          <FilledButton
            disabled={!count || time === null}
            onClick={() => {
              if (time !== null && move(picks, { date, course: courseId, timeMin: time })) dispatch({ type: 'closeModal' });
            }}
          >
            {time === null || !count
              ? 'Move'
              : `Move ${count} to ${formatTimeLabel(time)}${date === fromDate ? '' : `, ${dayLabel(date)}`}`}
          </FilledButton>
        </>
      }
    >
      <ModalSection title="Who’s moving">
        {source.length === 0 && <Callout tone="info">Nobody is booked at {formatTimeLabel(timeMin)}.</Callout>}
        <Stack gap={1}>
          {source.map((b) => {
            // The order on the register is for this party as it is; splitting it would leave the
            // register charging for players who have moved.
            const whole = state.selectedBookingId === b.id && state.cart.some((i) => i.isCheckIn);
            const on = seats[b.id] ?? [];
            return (
              <Box key={b.id} data-move-booking={b.id} sx={{ p: '8px 10px', bgcolor: md3.surfaceContainer, borderRadius: `${radius.md}px` }}>
                {source.length > 1 && (
                  <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 0.75 }}>
                    <Typography sx={{ flex: 1, fontSize: 12.5, fontWeight: 700 }}>
                      {b.name}
                      <Box component="span" sx={{ ml: 0.75, fontWeight: 500, color: md3.onSurfaceVariant }}>
                        {state.courses.find((c) => c.id === b.course)?.name}
                      </Box>
                    </Typography>
                    <PayBadge pay={b.pay} size="sm" />
                  </Stack>
                )}
                <Stack direction="row" gap={0.75} sx={{ flexWrap: 'wrap' }}>
                  {b.playerStates.map((p, i) => {
                    const sel = on.includes(i);
                    return (
                      <ButtonBase
                        key={i}
                        aria-pressed={sel}
                        onClick={() => (whole ? setSeats((s) => ({ ...s, [b.id]: on.length ? [] : b.playerStates.map((_, j) => j) })) : toggle(b, i))}
                        sx={{
                          minHeight: 44,
                          px: 1.5,
                          gap: 0.75,
                          borderRadius: `${radius.md}px`,
                          border: `1.5px solid ${sel ? md3.primary : md3.outlineVariant}`,
                          bgcolor: sel ? md3.primaryContainer : '#fff',
                          fontSize: 13,
                          fontWeight: 700,
                        }}
                      >
                        <Icon name={sel ? 'check_box' : 'check_box_outline_blank'} size={18} color={sel ? md3.primary : md3.outline} />
                        {playerName(b, i)}
                        {p.paid && <Box component="span" sx={{ fontSize: 11, fontWeight: 600, color: md3.onSurfaceVariant }}>Paid</Box>}
                      </ButtonBase>
                    );
                  })}
                </Stack>
                {whole && (
                  <Typography sx={{ mt: 0.75, fontSize: 12, color: md3.onSurfaceVariant }}>
                    This reservation is on the current order, so its players move together.
                  </Typography>
                )}
              </Box>
            );
          })}
        </Stack>
      </ModalSection>

      <ModalSection title="Day">
        <Stack direction="row" alignItems="center" gap={0.75} sx={{ flexWrap: 'wrap' }}>
          <PillGroup value={date} options={days.map((d) => ({ label: isToday(d) ? 'Today' : dayLabel(d), value: d }))} onChange={setDate} />
          <Box
            component="input"
            type="date"
            aria-label="Another day"
            value={date}
            min={toDateStr(DEMO_TODAY())}
            max={toDateStr(end)}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.value && setDate(e.target.value)}
            sx={{ height: 34, px: 1.25, borderRadius: `${radius.md}px`, border: `1.5px solid ${md3.outlineVariant}`, fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600, color: md3.onSurface, bgcolor: '#fff' }}
          />
        </Stack>
      </ModalSection>

      <ModalSection title="Course">
        <PillGroup value={courseId} options={state.courses.filter((c) => c.visible).map((c) => ({ label: c.name, value: c.id }))} onChange={setCourseId} />
      </ModalSection>

      <ModalSection title="Tee time" hint={count ? `Times with room for ${count === 1 ? '1 player' : `${count} players together`}` : undefined} sx={{ mb: 0 }}>
        {!count ? (
          <Callout tone="info">Pick who is moving first.</Callout>
        ) : open.length === 0 ? (
          <Callout tone="warning">
            {course?.locked ? `${course.name} is locked.` : `No room for ${count} on ${course?.name} that day. Try another day or course.`}
          </Callout>
        ) : (
          <Box ref={list} data-move-times sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 0.75, maxHeight: 240, overflowY: 'auto' }}>
            {open.map((t) => (
              <ButtonBase
                key={t}
                data-time={t}
                aria-pressed={t === time}
                onClick={() => setPicked(t)}
                sx={{
                  height: 44,
                  borderRadius: `${radius.md}px`,
                  border: `1.5px solid ${t === time ? md3.primary : md3.outlineVariant}`,
                  bgcolor: t === time ? md3.primaryContainer : '#fff',
                  color: t === time ? md3.primary : md3.onSurface,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {formatTimeLabel(t)}
              </ButtonBase>
            ))}
          </Box>
        )}
      </ModalSection>
    </ModalFrame>
  );
}
