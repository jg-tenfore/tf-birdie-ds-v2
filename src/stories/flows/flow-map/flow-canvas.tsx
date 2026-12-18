import { type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AddIcon from '@mui/icons-material/Add';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMore from '@mui/icons-material/ExpandMore';
import Fullscreen from '@mui/icons-material/Fullscreen';
import FullscreenExit from '@mui/icons-material/FullscreenExit';
import RemoveIcon from '@mui/icons-material/Remove';
import { DOC } from '../../docs-kit/docs-kit';
import { type Journey, type RefStep, type ScreenStep, isRef, shotHref, shotOpensIn, shotSrc, stepTitle } from './flow-data';
import { CHIP_H, DEVICE_SCREEN, type FlowLayout, type LaidEdge, type LaidNode, type Point, TITLE_H, layoutJourney } from './flow-layout';

/* ------------------------------------------------------------------ theme */

const THEMES = {
  light: {
    bg: '#f7f7f5',
    dot: '#d4d6d2',
    ink: DOC.ink,
    muted: '#8a938d',
    line: '#b8beb9',
    card: '#ffffff',
    border: '#e3e6e2',
    shadow: '0 10px 30px rgba(20,33,26,0.10), 0 2px 6px rgba(20,33,26,0.06)',
    control: 'rgba(255,255,255,0.92)',
    start: '#14211a',
    edge: '#d97706',
    edgeBg: DOC.amber,
    edgeInk: DOC.amberText,
    link: DOC.brandText,
  },
  dark: {
    bg: '#121513',
    dot: '#2c322e',
    ink: '#eef1ee',
    muted: '#8f9a93',
    line: '#56605a',
    card: '#1c201d',
    border: '#2e3530',
    shadow: '0 10px 30px rgba(0,0,0,0.45)',
    control: 'rgba(28,32,29,0.92)',
    start: '#eef1ee',
    edge: '#f59e0b',
    edgeBg: '#3b2a0b',
    edgeInk: '#fcd34d',
    link: '#7ddc9c',
  },
} as const;
type Theme = (typeof THEMES)[keyof typeof THEMES];

const MIN_ZOOM = 0.15;
const MAX_ZOOM = 2;
/** Space the header and the bottom controls take, kept clear when fitting. */
const FIT_TOP = 150;
const FIT_BOTTOM = 96;

interface View {
  x: number;
  y: number;
  k: number;
}

const fitView = (layout: FlowLayout, vw: number, vh: number): View => {
  const k = Math.min(Math.max(MIN_ZOOM, Math.min((vw - 80) / layout.width, (vh - FIT_TOP - FIT_BOTTOM) / layout.height)), 1);
  return { k, x: (vw - layout.width * k) / 2, y: FIT_TOP + (vh - FIT_TOP - FIT_BOTTOM - layout.height * k) / 2 };
};

/** Below this, screens are too small to read, so a journey opens here instead and Fit shows the whole map. */
const READABLE_ZOOM = 0.4;

/** How a journey opens: the whole map when it fits readably, else its start at a readable zoom. */
const openingView = (layout: FlowLayout, vw: number, vh: number): View => {
  const fit = fitView(layout, vw, vh);
  if (fit.k >= READABLE_ZOOM) return fit;
  return { k: READABLE_ZOOM, x: 24, y: FIT_TOP - 30 * READABLE_ZOOM };
};

/* -------------------------------------------------------- shared styles */

/** What Tailwind's preflight gave JackRabbit's buttons for free. */
const BUTTON: CSSProperties = {
  appearance: 'none',
  border: 'none',
  background: 'transparent',
  padding: 0,
  margin: 0,
  font: 'inherit',
  color: 'inherit',
  cursor: 'pointer',
};

const TRUNCATE: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

const ICON: CSSProperties = { fontSize: 20, display: 'block' };

/** Hover and focus, which inline styles can't say. React 19 hoists and dedupes it by `href`. */
const CANVAS_CSS = `
.bd-flow-card { transition: transform 100ms linear; }
.bd-flow-card:hover { transform: translateY(-2px); }
.bd-flow button:focus-visible, .bd-flow-lightbox button:focus-visible, .bd-flow-lightbox a:focus-visible { outline: 2px solid ${DOC.brand}; outline-offset: 2px; }
.bd-flow-pick:hover { filter: brightness(0.97); }
`;

/* ------------------------------------------------------------- the canvas */

/**
 * A flow page's map: each journey drawn from real prototype screenshots, connected by arrows,
 * with a chip for every fork. Ported from JackRabbit's Start Here › App Flow.
 *
 * Drag to pan, Ctrl/⌘ + scroll to zoom (plain scroll still scrolls the page, so the docs page
 * around it stays usable), click a screen to see it large and open it in the prototype.
 * Screens are captured by `scripts/capture-flows.mjs`. Thumbnails take each journey's device
 * size, so a tablet journey and a phone journey are separate maps; pick between them at the
 * top left.
 */
export const FlowCanvas = ({ journeys, height = 820 }: { journeys: Journey[]; height?: number }) => {
  const [journeyIndex, setJourneyIndex] = useState(0);
  const [themeName, setThemeName] = useState<keyof typeof THEMES>('light');
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 0.5 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenEl, setFullscreenEl] = useState<HTMLDivElement | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [enlarged, setEnlarged] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number; id: number; moving: boolean } | null>(null);
  const justDragged = useRef(false);

  const journey = journeys[Math.min(journeyIndex, journeys.length - 1)];
  const layout = useMemo(() => layoutJourney(journey), [journey]);
  const theme = THEMES[themeName];
  const screenNodes = useMemo(() => layout.nodes.filter((n) => !isRef(n.step)), [layout]);

  // Track the canvas size; the first reading (and every journey change) fits the map.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  const fit = useCallback(() => {
    if (size.w > 0) setView(fitView(layout, size.w, size.h));
  }, [layout, size.w, size.h]);

  // Refit when the journey or the canvas size changes (fullscreen, window resize).
  // (Adjusting state while rendering, React's pattern for state derived from props.)
  const fitKey = `${journey.id}-${size.w}-${size.h}`;
  const [fittedKey, setFittedKey] = useState('');
  if (size.w > 0 && fittedKey !== fitKey) {
    setFittedKey(fitKey);
    setView(openingView(layout, size.w, size.h));
  }

  const zoomAt = useCallback((factor: number, px: number, py: number) => {
    setView((v) => {
      const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.k * factor));
      return { k, x: px - (px - v.x) * (k / v.k), y: py - (py - v.y) * (k / v.k) };
    });
  }, []);

  // Ctrl/⌘ + wheel (and trackpad pinch, which arrives as ctrl + wheel) zooms around the
  // cursor. Needs a non-passive listener to stop the page zooming.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      const rect = root.getBoundingClientRect();
      zoomAt(Math.exp(-event.deltaY * 0.01), event.clientX - rect.left, event.clientY - rect.top);
    };
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => root.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  useEffect(() => {
    const onChange = () => {
      const el = document.fullscreenElement === rootRef.current ? rootRef.current : null;
      setIsFullscreen(el !== null);
      setFullscreenEl(el);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const goJourney = useCallback(
    (index: number) => {
      setJourneyIndex((index + journeys.length) % journeys.length);
      setEnlarged(null);
      setIsPickerOpen(false);
    },
    [journeys.length],
  );

  useEffect(() => {
    if (enlarged === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEnlarged(null);
      if (event.key === 'ArrowRight') setEnlarged((i) => (i === null ? i : (i + 1) % screenNodes.length));
      if (event.key === 'ArrowLeft') setEnlarged((i) => (i === null ? i : (i - 1 + screenNodes.length) % screenNodes.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enlarged, screenNodes.length]);

  // Drag pans. Capture starts only once the pointer has moved, so a plain click still reaches
  // the screen under it.
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('[data-flow-control]')) return;
    drag.current = { x: event.clientX, y: event.clientY, vx: view.x, vy: view.y, id: event.pointerId, moving: false };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.moving && Math.hypot(dx, dy) > 4) {
      d.moving = true;
      setIsDragging(true);
      event.currentTarget.setPointerCapture(d.id);
    }
    if (d.moving) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d?.moving) {
      justDragged.current = true;
      requestAnimationFrame(() => (justDragged.current = false));
      if (event.currentTarget.hasPointerCapture(d.id)) event.currentTarget.releasePointerCapture(d.id);
    }
    drag.current = null;
    setIsDragging(false);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen();
  };

  const openScreen = (node: LaidNode) => {
    if (justDragged.current) return;
    setEnlarged(screenNodes.indexOf(node));
  };

  const openRef = (step: RefStep) => {
    if (justDragged.current || !step.journey) return;
    const index = journeys.findIndex((j) => j.id === step.journey);
    if (index >= 0) goJourney(index);
  };

  const refTargets = useMemo(() => new Set(journeys.map((j) => j.id)), [journeys]);
  const dotSize = 24 * view.k;

  return (
    <div
      ref={rootRef}
      className="sb-unstyled bd-flow"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{
        position: 'relative',
        overflow: 'hidden',
        userSelect: 'none',
        boxSizing: 'border-box',
        height: isFullscreen ? '100vh' : height,
        borderRadius: isFullscreen ? 0 : 28,
        border: isFullscreen ? 'none' : `1px solid ${theme.border}`,
        fontFamily: DOC.font,
        color: theme.ink,
        cursor: isDragging ? 'grabbing' : 'grab',
        backgroundColor: theme.bg,
        // The dot grid moves and scales with the map, so panning reads as moving over a surface
        // rather than sliding pictures about.
        backgroundImage: `radial-gradient(${theme.dot} ${Math.max(1, 1.4 * view.k)}px, transparent ${Math.max(1.2, 1.6 * view.k)}px)`,
        backgroundSize: `${dotSize}px ${dotSize}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
        touchAction: 'none',
      }}
    >
      <style href="birdie-flow-canvas" precedence="default">
        {CANVAS_CSS}
      </style>

      {/* The map */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: layout.width,
          height: layout.height,
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
          transformOrigin: '0 0',
        }}
      >
        <Edges layout={layout} theme={theme} />
        <StartDot point={layout.start} theme={theme} />
        {layout.edges.map((edge) => (
          <EdgeLabel key={edge.key} edge={edge} theme={theme} width={layout.gap - 70} />
        ))}
        {layout.chips.map((chip) => (
          <div
            key={chip.key}
            title={chip.label}
            style={{
              position: 'absolute',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              borderRadius: 999,
              padding: '0 12px 0 16px',
              fontSize: 18,
              whiteSpace: 'nowrap',
              boxSizing: 'border-box',
              left: chip.x,
              top: chip.y,
              maxWidth: chip.w,
              height: CHIP_H,
              background: theme.card,
              border: `1px solid ${theme.border}`,
              color: theme.ink,
            }}
          >
            <span style={TRUNCATE}>{chip.label}</span>
            <ChevronRight style={{ ...ICON, flexShrink: 0, color: theme.muted }} aria-hidden="true" />
          </div>
        ))}
        {layout.nodes.map((node) =>
          isRef(node.step) ? (
            <RefPill key={node.key} node={node} step={node.step} theme={theme} canJump={!!node.step.journey && refTargets.has(node.step.journey)} onOpen={openRef} />
          ) : (
            <ScreenNode key={node.key} node={node} step={node.step} theme={theme} titleWidth={layout.screenW + layout.gap - 40} onOpen={() => openScreen(node)} />
          ),
        )}
      </div>

      {/* Header: journey picker, summary, prev/next, theme, fullscreen */}
      <div data-flow-control style={{ position: 'absolute', top: 24, left: 24, display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 'calc(100% - 340px)' }}>
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="bd-flow-pick"
            onClick={() => setIsPickerOpen((o) => !o)}
            aria-expanded={isPickerOpen}
            style={{
              ...BUTTON,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              borderRadius: 999,
              padding: '10px 20px',
              fontSize: 20,
              lineHeight: '28px',
              backdropFilter: 'blur(8px)',
              background: theme.control,
              border: `1px solid ${theme.border}`,
              color: theme.ink,
            }}
          >
            <span style={{ fontWeight: 500 }}>
              {journey.id} · {journey.name}
            </span>
            <ExpandMore style={{ ...ICON, color: theme.muted }} aria-hidden="true" />
          </button>
          {isPickerOpen && (
            <ul
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                zIndex: 20,
                display: 'flex',
                flexDirection: 'column',
                width: 360,
                overflow: 'hidden',
                borderRadius: 16,
                padding: '6px 0',
                margin: 0,
                listStyle: 'none',
                background: theme.card,
                border: `1px solid ${theme.border}`,
                boxShadow: theme.shadow,
              }}
            >
              {journeys.map((j, i) => (
                <li key={j.id} style={{ margin: 0 }}>
                  <button
                    type="button"
                    onClick={() => goJourney(i)}
                    style={{
                      ...BUTTON,
                      display: 'flex',
                      width: '100%',
                      alignItems: 'baseline',
                      gap: 8,
                      padding: '8px 16px',
                      textAlign: 'left',
                      fontSize: 15,
                      lineHeight: '22px',
                      background: i === journeyIndex ? theme.bg : 'transparent',
                      color: theme.ink,
                    }}
                  >
                    <span style={{ color: theme.muted }}>{j.id}</span>
                    <span style={{ fontWeight: i === journeyIndex ? 600 : 400, flex: 1 }}>{j.name}</span>
                    <span style={{ color: theme.muted, fontSize: 13 }}>{j.device === 'tablet' ? 'Tablet' : 'Phone'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p style={{ fontSize: 15, lineHeight: '22px', color: theme.muted, margin: 0 }}>
          {journey.device === 'tablet' ? 'Tablet' : 'Phone'} · {layout.screens} {layout.screens === 1 ? 'screen' : 'screens'} · {layout.decisions}{' '}
          {layout.decisions === 1 ? 'decision' : 'decisions'} · {journey.summary}
        </p>
      </div>

      <div data-flow-control style={{ position: 'absolute', top: 24, right: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
        <Segment theme={theme}>
          <IconButton label="Previous journey" theme={theme} onPress={() => goJourney(journeyIndex - 1)}>
            <ChevronLeft style={ICON} />
          </IconButton>
          <IconButton label="Next journey" theme={theme} onPress={() => goJourney(journeyIndex + 1)}>
            <ChevronRight style={ICON} />
          </IconButton>
        </Segment>
        <Segment theme={theme}>
          {(['light', 'dark'] as const).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setThemeName(name)}
              aria-pressed={themeName === name}
              style={{
                ...BUTTON,
                borderRadius: 999,
                padding: '6px 16px',
                fontSize: 15,
                lineHeight: '22px',
                textTransform: 'capitalize',
                background: themeName === name ? theme.card : 'transparent',
                color: themeName === name ? theme.ink : theme.muted,
                boxShadow: themeName === name ? theme.shadow : 'none',
              }}
            >
              {name}
            </button>
          ))}
        </Segment>
        <Segment theme={theme}>
          <IconButton label={isFullscreen ? 'Exit full screen' : 'Full screen'} theme={theme} onPress={toggleFullscreen}>
            {isFullscreen ? <FullscreenExit style={ICON} /> : <Fullscreen style={ICON} />}
          </IconButton>
        </Segment>
      </div>

      {/* Bottom: minimap, hint, zoom */}
      <Minimap
        layout={layout}
        view={view}
        size={size}
        theme={theme}
        onCenter={(wx, wy) => setView((v) => ({ ...v, x: size.w / 2 - wx * v.k, y: size.h / 2 - wy * v.k }))}
      />

      <p
        style={{
          pointerEvents: 'none',
          position: 'absolute',
          bottom: 28,
          left: '50%',
          transform: 'translateX(-50%)',
          fontSize: 14,
          whiteSpace: 'nowrap',
          color: theme.muted,
          margin: 0,
        }}
      >
        Drag to pan · ⌘ / Ctrl + scroll to zoom · Click a screen to enlarge
      </p>

      <div data-flow-control style={{ position: 'absolute', right: 24, bottom: 24 }}>
        <Segment theme={theme}>
          <IconButton label="Zoom out" theme={theme} onPress={() => zoomAt(1 / 1.25, size.w / 2, size.h / 2)}>
            <RemoveIcon style={ICON} />
          </IconButton>
          <span style={{ width: 92, textAlign: 'center', fontSize: 15, fontVariantNumeric: 'tabular-nums', color: theme.ink }}>Zoom {Math.round(view.k * 100)}%</span>
          <IconButton label="Zoom in" theme={theme} onPress={() => zoomAt(1.25, size.w / 2, size.h / 2)}>
            <AddIcon style={ICON} />
          </IconButton>
          <span style={{ margin: '0 4px', height: 20, width: 1, background: theme.border }} />
          <button type="button" onClick={fit} style={{ ...BUTTON, borderRadius: 999, padding: '6px 12px', fontSize: 15, lineHeight: '22px', color: theme.ink }}>
            Fit
          </button>
        </Segment>
      </div>

      {/* Over the whole window, or over the canvas when it is the full-screen element. */}
      {enlarged !== null &&
        screenNodes[enlarged] &&
        createPortal(
          <Lightbox
            key={enlarged}
            node={screenNodes[enlarged]}
            index={enlarged}
            count={screenNodes.length}
            journey={journey}
            theme={theme}
            onClose={() => setEnlarged(null)}
            onStep={(delta) => setEnlarged((i) => (i === null ? i : (i + delta + screenNodes.length) % screenNodes.length))}
          />,
          fullscreenEl ?? document.body,
        )}
    </div>
  );
};

/* ----------------------------------------------------------------- pieces */

const Segment = ({ theme, children }: { theme: Theme; children: ReactNode }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      borderRadius: 999,
      padding: 6,
      backdropFilter: 'blur(8px)',
      background: theme.control,
      border: `1px solid ${theme.border}`,
    }}
  >
    {children}
  </div>
);

const IconButton = ({ label, theme, onPress, children }: { label: string; theme: Theme; onPress: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onPress}
    style={{ ...BUTTON, display: 'flex', width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 999, color: theme.ink }}
  >
    {children}
  </button>
);

const StartDot = ({ point, theme }: { point: Point; theme: Theme }) => (
  <span
    style={{
      position: 'absolute',
      borderRadius: 999,
      left: point[0] - 12,
      top: point[1] - 12,
      width: 24,
      height: 24,
      background: theme.start,
      boxShadow: `0 0 0 6px ${theme.card}, 0 0 0 7px ${theme.border}`,
    }}
    aria-hidden="true"
  />
);

const Edges = ({ layout, theme }: { layout: FlowLayout; theme: Theme }) => (
  <svg style={{ pointerEvents: 'none', position: 'absolute', top: 0, left: 0, overflow: 'visible' }} width={layout.width} height={layout.height} aria-hidden="true">
    <defs>
      <marker id="bd-flow-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
        <path d="M1 1 L9 5 L1 9" fill="none" stroke={theme.line} strokeWidth="1.6" />
      </marker>
    </defs>
    {layout.edges.map((edge) => (
      <polyline
        key={edge.key}
        // Stop short of the screen so the arrowhead sits in the gap.
        points={edge.points.map(([x, y], i) => (i === edge.points.length - 1 ? `${x - 8},${y}` : `${x},${y}`)).join(' ')}
        fill="none"
        stroke={theme.line}
        strokeWidth={2.5}
        strokeLinejoin="round"
        markerEnd="url(#bd-flow-arrow)"
      />
    ))}
  </svg>
);

/** The label sits above the middle of the edge's last segment, the one that enters the screen. */
const EdgeLabel = ({ edge, theme, width }: { edge: LaidEdge; theme: Theme; width: number }) => {
  if (!edge.label) return null;
  const [ax, ay] = edge.points[edge.points.length - 2];
  const [bx, by] = edge.points[edge.points.length - 1];
  return (
    <span
      style={{
        position: 'absolute',
        textAlign: 'center',
        fontSize: 22,
        lineHeight: 1.25,
        left: (ax + bx) / 2,
        top: (ay + by) / 2 - 12,
        transform: 'translate(-50%, -100%)',
        width,
        color: theme.ink,
      }}
    >
      {edge.label}
    </span>
  );
};

/** A dashed card in place of a screenshot: not captured, or not in the prototype yet. */
const Placeholder = ({ title, text, theme, large }: { title: string; text: string; theme: Theme; large?: boolean }) => (
  <div
    style={{
      boxSizing: 'border-box',
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: large ? 12 : 8,
      padding: large ? 40 : 20,
      textAlign: 'center',
      color: theme.muted,
      fontSize: large ? 20 : 17,
      lineHeight: 1.35,
    }}
  >
    <span style={{ fontWeight: 600, color: theme.ink, fontSize: large ? 26 : 20 }}>{title}</span>
    <span>{text}</span>
  </div>
);

const EdgeTag = ({ theme }: { theme: Theme }) => (
  <span
    style={{
      display: 'inline-block',
      verticalAlign: 'middle',
      marginRight: 10,
      padding: '0 12px',
      borderRadius: 999,
      fontSize: 17,
      lineHeight: '30px',
      fontWeight: 600,
      background: theme.edgeBg,
      color: theme.edgeInk,
      border: `1px solid ${theme.edge}`,
    }}
  >
    Edge case
  </span>
);

const ScreenNode = ({ node, step, theme, titleWidth, onOpen }: { node: LaidNode; step: ScreenStep; theme: Theme; titleWidth: number; onOpen: () => void }) => {
  const [failed, setFailed] = useState(false);
  const title = stepTitle(step);
  const placeholder = step.missing ?? (!step.shot || failed ? 'No screenshot yet. Run scripts/capture-flows.mjs.' : null);
  return (
    <>
      <p style={{ ...TRUNCATE, position: 'absolute', fontSize: 26, left: node.x, top: node.y - TITLE_H, width: titleWidth, lineHeight: '44px', margin: 0, color: theme.ink }}>
        {step.edge && <EdgeTag theme={theme} />}
        <span style={{ fontWeight: 500 }}>{title}</span>
        {step.note && <span style={{ color: theme.muted }}> · {step.note}</span>}
      </p>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Enlarge ${title}`}
        className="bd-flow-card"
        style={{
          ...BUTTON,
          position: 'absolute',
          overflow: 'hidden',
          boxSizing: 'border-box',
          left: node.x,
          top: node.y,
          width: node.w,
          height: node.h,
          borderRadius: 18,
          background: placeholder ? theme.card : '#fff',
          border: placeholder ? `2px dashed ${step.edge ? theme.edge : theme.line}` : step.edge ? `3px solid ${theme.edge}` : `1px solid ${theme.border}`,
          boxShadow: placeholder ? 'none' : step.edge ? `0 0 0 5px ${theme.edgeBg}, ${theme.shadow}` : theme.shadow,
          cursor: 'zoom-in',
        }}
      >
        {placeholder || !step.shot ? (
          <Placeholder title={title} text={placeholder ?? ''} theme={theme} />
        ) : (
          <img
            src={shotSrc(step.shot)}
            alt=""
            draggable={false}
            onError={() => setFailed(true)}
            style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', margin: 0, maxWidth: 'none' }}
          />
        )}
      </button>
    </>
  );
};

const RefPill = ({ node, step, theme, canJump, onOpen }: { node: LaidNode; step: RefStep; theme: Theme; canJump: boolean; onOpen: (step: RefStep) => void }) => (
  <button
    type="button"
    onClick={() => onOpen(step)}
    disabled={!canJump}
    style={{
      ...BUTTON,
      position: 'absolute',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxSizing: 'border-box',
      borderRadius: 999,
      padding: '0 20px',
      textAlign: 'center',
      fontSize: 21,
      lineHeight: 1.25,
      left: node.x,
      top: node.y,
      width: node.w,
      height: node.h,
      background: theme.card,
      border: `2px dashed ${theme.line}`,
      color: canJump ? theme.link : theme.ink,
      cursor: canJump ? 'pointer' : 'default',
      fontWeight: canJump ? 600 : 400,
    }}
  >
    {step.ref}
  </button>
);

const MINI_W = 190;
const MINI_H = 104;

const Minimap = ({
  layout,
  view,
  size,
  theme,
  onCenter,
}: {
  layout: FlowLayout;
  view: View;
  size: { w: number; h: number };
  theme: Theme;
  onCenter: (wx: number, wy: number) => void;
}) => {
  const m = Math.min((MINI_W - 24) / layout.width, (MINI_H - 24) / layout.height);
  const ox = (MINI_W - layout.width * m) / 2;
  const oy = (MINI_H - layout.height * m) / 2;
  // The visible part of the map, in map coordinates.
  const vx = -view.x / view.k;
  const vy = -view.y / view.k;
  const center = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    onCenter((event.clientX - rect.left - ox) / m, (event.clientY - rect.top - oy) / m);
  };
  return (
    <div
      data-flow-control
      onPointerDown={center}
      style={{
        position: 'absolute',
        bottom: 24,
        left: 24,
        overflow: 'hidden',
        borderRadius: 16,
        width: MINI_W,
        height: MINI_H,
        background: theme.control,
        border: `1px solid ${theme.border}`,
        cursor: 'pointer',
      }}
      aria-label="Map overview: click to jump there"
      role="img"
    >
      {layout.nodes.map((n) => (
        <span
          key={n.key}
          style={{
            position: 'absolute',
            borderRadius: 2,
            left: ox + n.x * m,
            top: oy + n.y * m,
            width: Math.max(3, n.w * m),
            height: Math.max(2, n.h * m),
            background: isRef(n.step) ? theme.border : n.step.edge ? theme.edge : theme.line,
          }}
        />
      ))}
      <span
        style={{
          position: 'absolute',
          borderRadius: 6,
          left: ox + vx * m,
          top: oy + vy * m,
          width: (size.w / view.k) * m,
          height: (size.h / view.k) * m,
          border: `2px solid ${theme.ink}`,
          opacity: 0.55,
        }}
      />
    </div>
  );
};

const Lightbox = ({
  node,
  index,
  count,
  journey,
  theme,
  onClose,
  onStep,
}: {
  node: LaidNode;
  index: number;
  count: number;
  journey: Journey;
  theme: Theme;
  onClose: () => void;
  onStep: (delta: 1 | -1) => void;
}) => {
  const step = node.step as ScreenStep;
  const title = stepTitle(step);
  const { aspect } = DEVICE_SCREEN[journey.device];
  const opens = step.shot ? shotOpensIn(step.shot) : null;
  const href = step.shot ? shotHref(step.shot) : null;
  const [failed, setFailed] = useState(false);
  const placeholder = step.missing ?? (!step.shot || failed ? 'No screenshot yet. Run scripts/capture-flows.mjs.' : null);
  // As big as the window allows, at the device's own proportions.
  const box: CSSProperties = {
    width: `min(calc(100vw - 220px), calc((100vh - 170px) * ${aspect}))`,
    aspectRatio: `${aspect}`,
    borderRadius: 16,
    boxShadow: theme.shadow,
    margin: 0,
    display: 'block',
  };
  return (
    <div
      data-flow-control
      className="sb-unstyled bd-flow-lightbox"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        background: 'rgba(10,14,12,0.78)',
        cursor: 'default',
        fontFamily: DOC.font,
      }}
      onClick={onClose}
    >
      <IconRound label="Previous screen" onPress={() => onStep(-1)}>
        <ChevronLeft style={{ ...ICON, fontSize: 24 }} />
      </IconRound>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }} onClick={(event) => event.stopPropagation()}>
        <div style={{ display: 'flex', width: '100%', minWidth: 360, alignItems: 'baseline', justifyContent: 'space-between', gap: 24, color: '#fff' }}>
          <p style={{ fontSize: 18, lineHeight: '26px', margin: 0 }}>
            {step.edge && <span style={{ color: '#fcd34d', fontWeight: 600 }}>Edge case · </span>}
            <span style={{ fontWeight: 600 }}>{title}</span>
            {step.note && <span style={{ opacity: 0.7 }}> · {step.note}</span>}
          </p>
          <span style={{ fontSize: 14, whiteSpace: 'nowrap', opacity: 0.7 }}>
            {journey.id} · {index + 1} of {count}
          </span>
        </div>
        {placeholder || !step.shot ? (
          <div style={{ ...box, background: theme.card, border: `2px dashed ${theme.line}`, boxSizing: 'border-box' }}>
            <Placeholder title={title} text={placeholder ?? ''} theme={theme} large />
          </div>
        ) : (
          <img src={shotSrc(step.shot)} alt={title} onError={() => setFailed(true)} style={{ ...box, height: 'auto', background: '#fff', outline: step.edge ? `3px solid ${theme.edge}` : 'none' }} />
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          {href && opens && (
            <a
              href={href}
              target={opens === 'storybook' ? '_top' : '_blank'}
              rel="noreferrer"
              style={{ borderRadius: 999, padding: '8px 16px', fontSize: 15, lineHeight: '22px', fontWeight: 600, background: '#fff', color: DOC.ink, textDecoration: 'none' }}
            >
              {opens === 'storybook' ? 'Open in Storybook →' : 'Open in the prototype ↗'}
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            style={{
              ...BUTTON,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              borderRadius: 999,
              padding: '8px 16px',
              fontSize: 15,
              lineHeight: '22px',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.4)',
            }}
          >
            <CloseIcon style={{ ...ICON, fontSize: 18 }} /> Close
          </button>
        </div>
      </div>
      <IconRound label="Next screen" onPress={() => onStep(1)}>
        <ChevronRight style={{ ...ICON, fontSize: 24 }} />
      </IconRound>
    </div>
  );
};

const IconRound = ({ label, onPress, children }: { label: string; onPress: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-label={label}
    onClick={(event) => {
      event.stopPropagation();
      onPress();
    }}
    style={{
      ...BUTTON,
      display: 'flex',
      width: 48,
      height: 48,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 999,
      color: '#fff',
      background: 'rgba(255,255,255,0.14)',
      border: '1px solid rgba(255,255,255,0.3)',
    }}
  >
    {children}
  </button>
);
