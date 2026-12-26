/**
 * Scrolls the page to the top. The page scrolls inside the box around #main, not the
 * window. For steps that swap the content without changing the address, which Layout
 * doesn't see.
 */
export function scrollToTop() {
  document.getElementById("main")?.parentElement?.scrollTo?.(0, 0);
}
