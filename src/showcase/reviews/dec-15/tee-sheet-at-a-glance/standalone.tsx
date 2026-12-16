import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Box, ButtonBase, CssBaseline, ThemeProvider, Typography } from '@mui/material';
import '@fontsource-variable/roboto';
import { theme } from '../../../../theme';
import { md3 } from '../../../../theme/tokens';
import { GlanceTeeSheet } from './GlanceTeeSheet';
import { HeatMapRail } from './HeatMapRail';
import { DensityRail } from './DensityRail';
import { OpenSlotFinder } from './OpenSlotFinder';

/**
 * Standalone page for Reviews › Dec 15 › Tee sheet at a glance, outside Storybook:
 * `/glance.html` on the prototype dev server. `?option=a|b|c` picks the rail. The 1280 × 800
 * sheet scales down to fit a smaller window.
 */

const OPTIONS = {
  a: { label: 'A · Heat map rail', render: () => <GlanceTeeSheet key="a" railTitle="At a glance" railIcon="view_column" railWidth={260} rail={(api) => <HeatMapRail api={api} />} /> },
  b: { label: 'B · Busy by hour', render: () => <GlanceTeeSheet key="b" railTitle="Busy by hour" railIcon="bar_chart" railWidth={300} rail={(api) => <DensityRail api={api} />} /> },
  c: { label: 'C · Find an opening', render: () => <GlanceTeeSheet key="c" railTitle="Find an opening" railIcon="person_search" railWidth={320} rail={(api) => <OpenSlotFinder api={api} />} /> },
} as const;
type Option = keyof typeof OPTIONS;

const initial = (): Option => {
  const o = new URLSearchParams(window.location.search).get('option');
  return o === 'b' || o === 'c' ? o : 'a';
};

function Page() {
  const [option, setOption] = useState<Option>(initial);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerWidth - 32) / 1282, (window.innerHeight - 96) / 802));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const pick = (o: Option) => {
    setOption(o);
    const url = new URL(window.location.href);
    url.searchParams.set('option', o);
    window.history.replaceState(null, '', url);
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#e9ece9', display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 2, gap: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Typography sx={{ fontSize: 14, fontWeight: 800, color: md3.onSurfaceVariant }}>Tee sheet at a glance</Typography>
        <Box sx={{ display: 'flex', p: 0.5, borderRadius: 99, bgcolor: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.1)' }}>
          {(Object.keys(OPTIONS) as Option[]).map((o) => (
            <ButtonBase key={o} aria-pressed={option === o} onClick={() => pick(o)} sx={{ height: 34, px: 2, borderRadius: 99, fontSize: 13, fontWeight: 800, color: option === o ? '#fff' : md3.onSurface, bgcolor: option === o ? md3.onSurface : 'transparent' }}>
              {OPTIONS[o].label}
            </ButtonBase>
          ))}
        </Box>
      </Box>
      <Box sx={{ width: 1282 * scale, height: 802 * scale }}>
        <Box sx={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>{OPTIONS[option].render()}</Box>
      </Box>
    </Box>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Page />
    </ThemeProvider>
  </StrictMode>,
);
