import { useState } from 'react';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import { md3 } from '../../../theme/tokens';
import { Icon } from '../../components/primitives';
import { Stack } from '../../components/Stack';
import { DEFAULT_SETUP, EARLIEST_FIRST, INTERVAL_MAX, INTERVAL_MIN, LATEST_FIRST, NINE_IDS, NINE_NAME, SAME_SETUP, fmt, setupKey, setupParams, type NineId, type TeeSetup } from './day27';
import { accent } from './look';

/**
 * **Tee times**, per nine: how far apart and when the first one goes. A demo control so Weston can
 * try a setup live with a client; a real club would set this once per season in Buck. Every change
 * redraws the day and, in the prototype, goes into the link (`?intervals=8,10,8&starts=6:00,6:00,6:30`)
 * so the setup can be sent.
 */
export function TeeTimesSettings({ setup, onChange, onClose, link }: { setup: TeeSetup; onChange: (s: TeeSetup) => void; onClose: () => void; link?: string }) {
  const [copied, setCopied] = useState(false);
  const set = (n: NineId, patch: Partial<TeeSetup[NineId]>) => onChange({ ...setup, [n]: { ...setup[n], ...patch } });
  const presets: { label: string; value: TeeSetup }[] = [
    { label: '8 · 10 · 8', value: DEFAULT_SETUP },
    { label: 'All 8 min', value: SAME_SETUP },
  ];
  const p = setupParams(setup);

  return (
    <Stack data-tee-times-settings gap={1.25} sx={{ width: 340, p: 1.75 }}>
      <Stack direction="row" alignItems="center">
        <Typography sx={{ fontSize: 15, fontWeight: 900, flex: 1 }}>Tee times</Typography>
        <IconButton size="small" aria-label="Close tee times" onClick={onClose}>
          <Icon name="close" size={18} />
        </IconButton>
      </Stack>
      <Typography sx={{ fontSize: 12, color: md3.onSurfaceVariant, mt: -0.75 }}>Each nine can run its own interval and start. The sheet redraws as you change them.</Typography>

      {NINE_IDS.map((n) => (
        <Stack key={n} data-tee-times-nine={n} gap={0.5} sx={{ p: 1, borderRadius: 1.5, border: `1px solid ${md3.outlineVariant}`, borderLeft: `4px solid ${accent(n)}` }}>
          <Typography sx={{ fontSize: 13, fontWeight: 900 }}>{NINE_NAME[n]}</Typography>
          <Stack direction="row" alignItems="center" gap={1}>
            <Stepper
              label="Every"
              value={`${setup[n].interval} min`}
              name={`${NINE_NAME[n]} interval`}
              onMinus={setup[n].interval > INTERVAL_MIN ? () => set(n, { interval: setup[n].interval - 1 }) : undefined}
              onPlus={setup[n].interval < INTERVAL_MAX ? () => set(n, { interval: setup[n].interval + 1 }) : undefined}
            />
            <Stepper
              label="First"
              value={fmt(setup[n].first)}
              name={`${NINE_NAME[n]} first tee time`}
              onMinus={setup[n].first > EARLIEST_FIRST ? () => set(n, { first: setup[n].first - 15 }) : undefined}
              onPlus={setup[n].first < LATEST_FIRST ? () => set(n, { first: setup[n].first + 15 }) : undefined}
            />
          </Stack>
        </Stack>
      ))}

      <Stack direction="row" alignItems="center" gap={0.75}>
        <Typography sx={{ fontSize: 11, fontWeight: 800, color: md3.onSurfaceVariant, letterSpacing: '.05em' }}>TRY</Typography>
        {presets.map((pr) => {
          const on = setupKey(pr.value) === setupKey(setup);
          return (
            <ButtonBase key={pr.label} data-tee-preset={pr.label} aria-pressed={on} onClick={() => onChange(pr.value)} sx={{ height: 30, px: 1.25, borderRadius: 99, fontSize: 12, fontWeight: 800, border: `1.5px solid ${on ? md3.primary : md3.outlineVariant}`, bgcolor: on ? md3.primaryContainer : '#fff' }}>
              {pr.label}
            </ButtonBase>
          );
        })}
      </Stack>

      <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: md3.surfaceContainer, fontSize: 11.5, fontFamily: 'ui-monospace, Menlo, monospace', wordBreak: 'break-all' }} data-tee-times-link>
        ?intervals={p.intervals}&amp;starts={p.starts}
      </Box>
      {link && (
        <ButtonBase
          data-copy-tee-link
          onClick={() => {
            navigator.clipboard?.writeText(link).then(
              () => setCopied(true),
              () => setCopied(false),
            );
          }}
          sx={{ alignSelf: 'flex-start', height: 32, px: 1.25, gap: 0.75, borderRadius: 99, fontSize: 12, fontWeight: 800, border: `1.5px solid ${md3.outlineVariant}` }}
        >
          <Icon name={copied ? 'check' : 'link'} size={16} />
          {copied ? 'Link copied' : 'Copy link to this setup'}
        </ButtonBase>
      )}
    </Stack>
  );
}

function Stepper({ label, value, name, onMinus, onPlus }: { label: string; value: string; name: string; onMinus?: () => void; onPlus?: () => void }) {
  return (
    <Stack direction="row" alignItems="center" gap={0.5} sx={{ flex: 1 }}>
      <Typography sx={{ fontSize: 11, fontWeight: 700, color: md3.onSurfaceVariant, width: 34 }}>{label}</Typography>
      <IconButton size="small" aria-label={`Less: ${name}`} disabled={!onMinus} onClick={onMinus} sx={{ border: `1px solid ${md3.outlineVariant}`, width: 30, height: 30 }}>
        <Icon name="remove" size={16} />
      </IconButton>
      <Typography data-stepper-value={name} sx={{ fontSize: 13, fontWeight: 900, minWidth: 62, textAlign: 'center' }}>
        {value}
      </Typography>
      <IconButton size="small" aria-label={`More: ${name}`} disabled={!onPlus} onClick={onPlus} sx={{ border: `1px solid ${md3.outlineVariant}`, width: 30, height: 30 }}>
        <Icon name="add" size={16} />
      </IconButton>
    </Stack>
  );
}
