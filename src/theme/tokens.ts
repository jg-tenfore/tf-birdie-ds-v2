/**
 * Birdie POS design tokens.
 *
 * Ported verbatim from the Golf Course POS prototype's `:root` custom-property
 * block (see `references/prototoype/GolfCoursePOS_Package/Golf_Course_POS.html`).
 * The prototype follows Material Design 3 naming — primary / primary-container /
 * on-surface / outline / surface-container — so these map cleanly onto an MUI
 * theme without inventing a parallel vocabulary.
 *
 * This file is the single source of truth. `theme.ts` consumes it; nothing here
 * imports from MUI, so stories and plain CSS can read the same values.
 */

/** MD3 core roles. Names match the prototype's CSS variables 1:1. */
export const md3 = {
  primary: '#17a34a',
  primaryContainer: '#b7f0cf',
  onPrimary: '#ffffff',
  onPrimaryContainer: '#002112',
  secondary: '#4d6356',
  surface: '#f8faf8',
  surfaceContainer: '#eef1ee',
  surfaceHigh: '#e8ece8',
  surfaceHighest: '#e2e6e2',
  onSurface: '#191d19',
  /** `--on-surface-v` in the prototype (MD3 "on-surface-variant"). */
  onSurfaceVariant: '#404943',
  outline: '#707973',
  /** `--outline-v` in the prototype (MD3 "outline-variant"). */
  outlineVariant: '#c0c9c1',
  error: '#ba1a1a',
  /** The page behind the device shell, and the "dark chip" fill for switch buttons. */
  scrim: '#1a1c1a',
} as const;

/** `--r-sm` … `--r-xl`. `xl` is the MD3 full-round pill used on chips and filters. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 28 } as const;

/** `--e1` … `--e3`. MD3 elevation levels 1–3, kept as raw box-shadow strings. */
export const elevation = {
  e1: '0 1px 2px rgba(0,0,0,.08),0 1px 3px 1px rgba(0,0,0,.06)',
  e2: '0 1px 2px rgba(0,0,0,.1),0 2px 6px 2px rgba(0,0,0,.08)',
  e3: '0 4px 8px 3px rgba(0,0,0,.1),0 1px 3px rgba(0,0,0,.12)',
} as const;

/**
 * The prototype's font stack. Google Sans is not redistributable, so Roboto —
 * bundled via `@fontsource-variable/roboto` — is what actually renders. The
 * Google Sans entries stay first so the design matches on machines that have it.
 */
export const fontFamily =
  "'Google Sans', 'Google Sans Text', Roboto, 'Helvetica Neue', Arial, sans-serif";

/**
 * Fixed device frame. The POS is a landscape counter terminal: the prototype's
 * `.shell` is hard-coded to this size and never reflows, so layouts assume it.
 */
export const shell = { width: 1366, height: 840 } as const;

/**
 * Per-player accent ramp. Player 1 is brand green, then blue / amber / violet /
 * red. Used for avatar initials, progress dots, and financial rows — the
 * prototype repeats this literal array in six places.
 */
export const playerAccents = ['#17a34a', '#2563eb', '#d97706', '#7c3aed', '#dc2626'] as const;

/** Payment state → badge fill / text / label. Keys are `booking.pay` values. */
export const payBadges = {
  paid: { bg: '#dcfce7', text: '#16a34a', label: 'PAID' },
  open: { bg: '#f3f4f6', text: '#707973', label: 'OPEN' },
  rain_chk: { bg: '#e0e7ff', text: '#4f46e5', label: 'RAIN CHK' },
  no_show: { bg: '#ffdad6', text: '#ba1a1a', label: 'NO SHOW' },
  refund: { bg: '#ffedd5', text: '#ea580c', label: 'REFUNDED' },
  block: { bg: '#e5e7eb', text: '#4b5563', label: 'BLOCKED' },
  event: { bg: '#ede9fe', text: '#6d28d9', label: 'EVENT' },
} as const;

export type PayState = keyof typeof payBadges;

/**
 * Time-of-day bands. Drive the tee-sheet row tinting, the Day selector, and the
 * shift-based rate table. `bg` tints list cards; `bandBg` tints grid rows.
 */
export const shifts = {
  full: {
    label: 'Day',
    startH: 6,
    startM: 0,
    endH: 18,
    endM: 0,
    bg: null,
    bandBg: null,
    icon: 'calendar_view_day',
    iconColor: md3.outline,
  },
  early: {
    label: 'Early Morning',
    startH: 6,
    startM: 0,
    endH: 10,
    endM: 0,
    bg: '#fffbeb',
    bandBg: 'rgba(245,158,11,.07)',
    icon: 'wb_twilight',
    iconColor: '#f59e0b',
  },
  peak: {
    label: 'Peak Hours',
    startH: 10,
    startM: 0,
    endH: 14,
    endM: 0,
    bg: '#f0fdf4',
    bandBg: 'rgba(22,163,74,.07)',
    icon: 'wb_sunny',
    iconColor: '#16a34a',
  },
  twilight: {
    label: 'Twilight',
    startH: 14,
    startM: 0,
    endH: 18,
    endM: 0,
    bg: '#f5f3ff',
    bandBg: 'rgba(124,58,237,.07)',
    icon: 'nightlight',
    iconColor: '#7c3aed',
  },
  week: {
    label: 'Week',
    startH: 6,
    startM: 0,
    endH: 18,
    endM: 0,
    bg: null,
    bandBg: null,
    icon: 'calendar_view_week',
    iconColor: md3.outline,
  },
} as const;

export type ShiftKey = keyof typeof shifts;

/** Membership tier → label and badge colors. */
export const memberTypes = {
  annual: { label: 'Annual Member', color: '#F4BA15', bg: '#fef3c7' },
  seasonal: { label: 'Seasonal Member', color: '#2563eb', bg: '#dbeafe' },
  monthly: { label: 'Monthly Member', color: '#7c3aed', bg: '#f3e8ff' },
  senior: { label: 'Senior Member', color: '#d97706', bg: '#fef3c7' },
  student: { label: 'Student Member', color: '#0891b2', bg: '#cffafe' },
} as const;

export type MemberTypeKey = keyof typeof memberTypes;

/** Operator note colors for time-row annotations (lightning holds, frost delays). */
export const noteColors = {
  yellow: { bg: '#fffbeb', border: '#fde68a', text: '#92400e', dot: '#f59e0b' },
  blue: { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af', dot: '#2563eb' },
  green: { bg: '#f0fdf4', border: '#bbf7d0', text: '#166534', dot: '#16a34a' },
  purple: { bg: '#f5f3ff', border: '#ddd6fe', text: '#5b21b6', dot: '#7c3aed' },
  red: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b', dot: '#dc2626' },
} as const;

export type NoteColorKey = keyof typeof noteColors;

/** Tee-sheet grid geometry. `rowH` differs between comfortable and compact modes. */
export const grid = {
  rowH: 46,
  rowHCompact: 30,
  timeGutterW: 60,
  timeGutterWIndependent: 54,
  slotHeaderH: 18,
  topbarH: 56,
  leftPanelW: 320,
} as const;

/**
 * Mobile Screens — the phone companion to the counter terminal.
 *
 * A separate block rather than edits to the ones above, because the terminal's
 * density rules (12–14px text, ~34px targets) are exactly wrong on a phone. Everything
 * here is MD3's touch-first spec: 48dp targets, 16px body, 64dp top app bar, 80dp
 * navigation bar. Only `src/pos/mobile` and the Mobile Screens stories read it.
 */
export const mobile = {
  /** The device frame every Mobile Screens story renders in. */
  frame: { width: 402, height: 797 },
  /** Android status bar and gesture-nav handle, drawn edge-to-edge like a real device. */
  statusBarH: 28,
  gestureBarH: 20,
  topAppBarH: 64,
  navBarH: 80,
  /** MD3 minimum touch target. */
  touchTarget: 48,
  /** MD3 list item heights: one-line / two-line / three-line. */
  listItem: { one: 56, two: 72, three: 88 },
  /**
   * MD3 roles the terminal never needed. Derived from the same green seed as `md3`:
   * `secondaryContainer` fills the navigation bar's active pill; `surfaceContainerLow`
   * is the ground for cards on a scrolling list.
   */
  secondaryContainer: '#d0e8d9',
  onSecondaryContainer: '#0b1f15',
  surfaceContainerLow: '#f2f5f2',
  /** MD3 standard easing + durations for shared-axis and container-transform motion. */
  motion: {
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
    emphasized: 'cubic-bezier(0.05, 0.7, 0.1, 1)',
    push: 300,
    sheet: 400,
    /** Exits are shorter and accelerate out (MD3 "emphasized accelerate"). */
    exit: 200,
    exitEasing: 'cubic-bezier(0.3, 0, 0.8, 0.15)',
  },
} as const;

/**
 * ID.me verification badges (Weston Edits). Neutral blue family so they read as identity,
 * not as payment or member status. Keyed by `IdMeGroup` in `src/pos/types.ts`.
 */
export const idMeGroups = {
  military: { label: 'Military', bg: '#e0ecff', text: '#1d4ed8' },
  veteran: { label: 'Veteran', bg: '#e0ecff', text: '#1d4ed8' },
  first_responder: { label: 'First responder', bg: '#e0ecff', text: '#1d4ed8' },
  nurse: { label: 'Nurse', bg: '#e0ecff', text: '#1d4ed8' },
  teacher: { label: 'Teacher', bg: '#e0ecff', text: '#1d4ed8' },
} as const;

/**
 * The reservation slide-over (Weston Edits, tablet). Wide enough for a player row's holes,
 * fee and transport controls on one line; narrow enough that the sheet's first course and
 * its time gutter stay in view beside it.
 */
export const reservationPanel = {
  /**
   * Superseded by `PANEL_WIDTHS` in `pos-store.ts` (640 / 820 / cover) and kept only so the
   * number this started at is still findable. Nothing reads it.
   */
  width: 480,
  /** The slide-in, shared by the panel and the tee sheet narrowing beside it. */
  motion: '.22s cubic-bezier(.2,0,0,1)',
  /** A player whose holes, fee or transport differ from the booking's. */
  adjusted: { bg: '#fffbeb', border: '#fde68a', text: '#92400e' },
} as const;

/**
 * Alt (Dec 17): the club's register colors — calm, mid-tone hues that read as a small dot on a
 * white tile, never as a full block. The same palette the Dec 15 review ("Justin's proposal",
 * club categories) offered; Weston chose the dot over the tint on Dec 17. Keyed by the register
 * group that wears it (`src/pos/alt/register/register-groups.ts`).
 */
export const registerGroupColors = {
  favorites: '#c9a019',
  golf: '#2e9e62',
  golfShop: '#c0453b',
  snackBar: '#1b9488',
  highSpeed: '#5b5fc7',
  combos: '#dc7633',
} as const;
