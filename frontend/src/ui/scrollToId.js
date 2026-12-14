/** Brings a part of the page into view, smoothly unless the user prefers less motion. */
export function scrollToId(id) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
}
