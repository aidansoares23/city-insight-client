/**
 * Chart color constants — these values match the --chart-1 through --chart-4
 * tokens defined in src/styles/theme.css and are the single source of truth
 * for all Recharts components.
 *
 * Recharts requires concrete color strings (not CSS variable references),
 * so we define them here and keep them in sync with theme.css manually.
 */

/** Multi-city comparison colors, matching --chart-1 … --chart-4 */
export const CHART_COLORS = [
  "hsl(210 33% 20%)", // --chart-1: logo navy
  "hsl(201 50% 52%)", // --chart-2: logo sky, deepened
  "hsl(18 52% 55%)",  // --chart-3: terracotta
  "hsl(146 24% 47%)", // --chart-4: sage
];

/** Perception-vs-reality chart pair: subjective (primary) / objective (muted) */
export const COLOR_SUBJECTIVE = CHART_COLORS[1];
export const COLOR_OBJECTIVE  = "hsl(198 23% 55%)"; // mid-lightness --muted-foreground hue

/** PolarGrid and tooltip border — matches --border */
export const CHART_GRID_COLOR    = "hsl(208 22% 90%)";

/** Axis tick fill colors */
export const CHART_TICK_NORMAL   = "hsl(208 16% 42%)"; // --muted-foreground
export const CHART_TICK_MUTED    = "hsl(198 23% 60%)"; // lighter variant for de-emphasised labels
