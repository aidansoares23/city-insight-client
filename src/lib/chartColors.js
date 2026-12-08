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

/** PolarGrid and tooltip border — matches --border */
export const CHART_GRID_COLOR    = "hsl(208 22% 90%)";

/** Axis tick fill color — matches --muted-foreground */
export const CHART_TICK_NORMAL   = "hsl(208 16% 42%)";
