/** Ref for details opened from a list: scrolls to their top when the list was scrolled past it. */
export function revealTop(element) {
  if (element && element.getBoundingClientRect().top < 0) element.scrollIntoView();
}
