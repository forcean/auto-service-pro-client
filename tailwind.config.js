/**
 * AutoServicePro — Automotive Tech 2.0 design system.
 *
 * Two colour layers, both driven by CSS variables so a theme switch never
 * needs a reload:
 *
 * 1. Semantic tokens (background, surface, content, line, primary, accent,
 *    success, warning, danger, info, disabled, focus, overlay). New and
 *    refactored UI must use only these. Values live in
 *    src/assets/styles/_tokens.scss.
 *
 * 2. Theme-aware Tailwind palette (migration bridge). The stock palette
 *    families that existing templates use are re-pointed at CSS variables
 *    generated below: identical to Tailwind's colours in light mode, and in
 *    dark mode neutrals invert and tints darken so text/background pairs keep
 *    their contrast. This lets unmigrated screens work in dark mode while they
 *    are moved to semantic tokens one by one.
 *
 * @type {import('tailwindcss').Config}
 */
const plugin = require('tailwindcss/plugin');
const twColors = require('tailwindcss/colors');

const SHADES = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const NEUTRALS = ['slate', 'gray'];
const CHROMATIC = [
  'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal',
  'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose',
];

/** Dark surface that tints are blended onto (brand Slate Navy #1E293B). */
const DARK_SURFACE = '#1E293B';

/** Neutral ramp for dark mode, built from the brand navy/slate palette. */
const DARK_NEUTRAL = {
  white: '#1E293B', // surface
  50: '#0B1220',    // page background / inset panels (matches --color-background)
  100: '#243247',   // elevated / hover surface
  200: '#334155',   // border
  300: '#475569',   // strong border
  400: '#64748B',   // placeholder / disabled
  500: '#94A3B8',   // muted text
  600: '#CBD5E1',   // secondary text
  700: '#E2E8F0',
  800: '#F1F5F9',
  900: '#F8FAFC',   // primary text
  950: '#FFFFFF',
};

const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const channels = (hex) => hexToRgb(hex).join(' ');
const mix = (fg, bg, weight) => {
  const a = hexToRgb(fg);
  const b = hexToRgb(bg);
  return a.map((v, i) => Math.round(v * weight + b[i] * (1 - weight))).join(' ');
};

/** Dark-mode value for a chromatic shade: tints darken, text shades lighten. */
const darkChromatic = (family, shade) => {
  const c = twColors[family];
  switch (shade) {
    case '50': return mix(c[500], DARK_SURFACE, 0.12);
    case '100': return mix(c[500], DARK_SURFACE, 0.2);
    case '200': return mix(c[500], DARK_SURFACE, 0.32);
    case '600': return channels(c[400]);
    case '700': return channels(c[300]);
    case '800': return channels(c[200]);
    case '900': return channels(c[100]);
    case '950': return channels(c[50]);
    default: return channels(c[shade]);
  }
};

const varColor = (name) => `rgb(var(--tw-${name}) / <alpha-value>)`;
const paletteFamily = (family) =>
  Object.fromEntries(SHADES.map((s) => [s, varColor(`${family}-${s}`)]));
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

const themeAwarePalette = plugin(({ addBase }) => {
  const light = { '--tw-white': '255 255 255' };
  const dark = { '--tw-white': channels(DARK_NEUTRAL.white) };

  for (const family of NEUTRALS) {
    for (const s of SHADES) {
      light[`--tw-${family}-${s}`] = channels(twColors[family][s]);
      dark[`--tw-${family}-${s}`] = channels(DARK_NEUTRAL[s]);
    }
  }
  for (const family of CHROMATIC) {
    for (const s of SHADES) {
      light[`--tw-${family}-${s}`] = channels(twColors[family][s]);
      dark[`--tw-${family}-${s}`] = darkChromatic(family, s);
    }
  }

  addBase({
    ':root': light,
    // Screen only: printed documents always use the light palette.
    '@media screen': { '[data-theme="dark"]': dark },
  });
});

module.exports = {
  content: ['./src/**/*.{html,ts,scss}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // ---- Theme-aware stock palette (migration bridge) ----
        white: varColor('white'),
        ...Object.fromEntries(
          [...NEUTRALS, ...CHROMATIC].map((f) => [f, paletteFamily(f)]),
        ),

        // ---- Semantic tokens (use these in new / refactored UI) ----
        background: token('background'),
        surface: {
          DEFAULT: token('surface'),
          elevated: token('surface-elevated'),
          muted: token('surface-muted'),
        },
        content: {
          DEFAULT: token('text-primary'),
          secondary: token('text-secondary'),
          muted: token('text-muted'),
          inverse: token('text-inverse'),
        },
        line: {
          DEFAULT: token('border'),
          strong: token('border-strong'),
        },
        primary: {
          DEFAULT: token('primary'),
          hover: token('primary-hover'),
          active: token('primary-active'),
          emphasis: token('primary-emphasis'),
          soft: token('primary-soft'),
          contrast: token('on-primary'),
          fill: token('primary-fill'),
          'fill-hover': token('primary-fill-hover'),
        },
        accent: token('accent'),
        focus: token('focus-ring'),
        success: { DEFAULT: token('success'), soft: token('success-soft') },
        warning: { DEFAULT: token('warning'), soft: token('warning-soft') },
        danger: { DEFAULT: token('danger'), soft: token('danger-soft') },
        info: { DEFAULT: token('info'), soft: token('info-soft') },
        disabled: { DEFAULT: token('disabled'), soft: token('disabled-soft') },
        overlay: token('overlay'),
        brand: {
          teal: '#0D9488',
          navy: '#0B1220',
          slate: '#1E293B',
          accent: '#2DD4BF',
          offwhite: '#F8FAFC',
          ink: '#0F172A',
          border: '#E2E8F0',
        },
      },
      fontFamily: {
        sans: ['Kanit', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        // Smallest size, for dense chips and meta only (≈11px on laptops,
        // larger on big screens). Body copy should not go below text-xs.
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      borderRadius: {
        control: 'var(--radius-control)',
        card: 'var(--radius-card)',
        dialog: 'var(--radius-dialog)',
      },
      boxShadow: {
        // xs / 2xs are Tailwind 4 names already used in templates; define them for 3.4.
        '2xs': 'var(--shadow-2xs)',
        xs: 'var(--shadow-xs)',
        card: 'var(--shadow-card)',
        overlay: 'var(--shadow-overlay)',
      },
      ringColor: {
        DEFAULT: token('focus-ring'),
      },
      spacing: {
        page: 'var(--space-page)',
        section: 'var(--space-section)',
      },
      maxWidth: {
        page: 'var(--page-max-width)',
      },
    },
  },
  plugins: [themeAwarePalette],
};
