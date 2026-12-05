// Keep ratings beside the verse ending, sharing the margin before stacking.
export function arrangeRatings(reader) {
  const label = reader?.querySelector('.rating-margin-label');
  if (!label) return;
  const railWidth = label.getBoundingClientRect().width;
  let lastTop = -Infinity, right = 0, bottom = -Infinity;
  reader.querySelectorAll('.verse-rating:not([hidden])').forEach(control => {
    const anchor = control.parentElement.getBoundingClientRect();
    const width = control.offsetWidth, height = control.offsetHeight;
    let top = anchor.top - height * 0.68, left = 0;
    if (top < bottom + 3) {
      if (right + 4 + width <= railWidth) { left = right + 4; top = lastTop; }
      else top = bottom + 3;
    }
    control.style.transform = `translate(${left}px,${top - anchor.top}px)`;
    right = left + width; lastTop = top; bottom = Math.max(bottom, top + height);
  });
}

export function focusVerse(verse) {
  if (!verse) return;
  const control = verse.querySelector('.blank-word, .verse-rating:not([hidden]) button:not([hidden])');
  control?.focus({ preventScroll: true });
  const bounds = (control || verse).getBoundingClientRect();
  const viewport = window.visualViewport;
  const height = viewport ? viewport.height : window.innerHeight;
  const delta = bounds.top + bounds.height / 2 - (viewport?.offsetTop || 0) - height / 2;
  if (Math.abs(delta) > height * .08) window.scrollBy({ top: delta,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}
