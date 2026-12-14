/**
 * One color per city wherever cities are drawn side by side (Compare's rows and weather
 * charts), in slot order: sky, terracotta, pine, violet. Checked with a color-blindness
 * validator as a set of four: every pair stays apart for normal vision, and the closest
 * pair for protanopia (pine and terracotta) is why each dot also gets the city's name
 * and value beside it. The logo navy is kept for text: it reads as gray next to these.
 * Matches --chart-1 … --chart-4 in src/styles/theme.css.
 */
export const CHART_COLORS = ["#4797c2", "#c87451", "#21763c", "#6f4fa1"];
