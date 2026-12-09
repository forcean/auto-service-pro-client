/**
 * ApexCharts writes colours into SVG attributes, which cannot resolve CSS
 * variables. These helpers read the current design tokens from the document so
 * charts can be (re)configured whenever the theme changes.
 */
export interface ChartThemeColors {
  text: string;
  muted: string;
  grid: string;
  surface: string;
  primary: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
}

const FALLBACK: ChartThemeColors = {
  text: '#0F172A',
  muted: '#64748B',
  grid: '#E2E8F0',
  surface: '#FFFFFF',
  primary: '#0D9488',
  success: '#059669',
  warning: '#B45309',
  danger: '#E11D48',
  info: '#0284C7',
};

/** Reads an `R G B` channel variable (e.g. `--color-primary`) as `rgb(R, G, B)`. */
export function readCssColor(variable: string, fallback: string, doc: Document | null = globalThis.document ?? null): string {
  if (!doc?.documentElement || typeof getComputedStyle !== 'function') {
    return fallback;
  }
  const channels = getComputedStyle(doc.documentElement).getPropertyValue(variable).trim();
  return channels ? `rgb(${channels.split(/\s+/).join(', ')})` : fallback;
}

export function readChartTheme(doc: Document | null = globalThis.document ?? null): ChartThemeColors {
  const token = (name: string, key: keyof ChartThemeColors) => readCssColor(`--color-${name}`, FALLBACK[key], doc);
  return {
    text: token('text-primary', 'text'),
    muted: token('text-muted', 'muted'),
    grid: token('border', 'grid'),
    surface: token('surface', 'surface'),
    primary: token('primary', 'primary'),
    success: token('success', 'success'),
    warning: token('warning', 'warning'),
    danger: token('danger', 'danger'),
    info: token('info', 'info'),
  };
}
