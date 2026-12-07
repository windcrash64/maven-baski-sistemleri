// Rails: native scroll-snap rows with a "2 / 5" counter, prev/next buttons and focus-into-view.
// Without this script a rail still scrolls and every card is still a link.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('[data-rail]').forEach(rail => {
    const track = rail.querySelector('.rail-track'), bar = rail.querySelector('[data-rail-bar]'),
      count = rail.querySelector('[data-rail-count]'), btns = [...rail.querySelectorAll('.rail-btn')],
      items = [...track.children];
    bar.hidden = false;
    const pad = () => parseFloat(getComputedStyle(track).scrollPaddingInlineStart) || 0;
    const current = () => {
      if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) return items.length - 1;
      const x = track.getBoundingClientRect().left + pad();
      let best = 0, d = Infinity;
      items.forEach((el, i) => { const k = Math.abs(el.getBoundingClientRect().left - x); if (k < d) { d = k; best = i; } });
      return best;
    };
    const update = () => {
      const i = current();
      count.textContent = `${i + 1} / ${items.length}`;
      btns[0].setAttribute('aria-disabled', String(track.scrollLeft <= 2));
      btns[1].setAttribute('aria-disabled', String(track.scrollLeft + track.clientWidth >= track.scrollWidth - 2));
    };
    let raf = 0;
    track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }, {passive: true});
    addEventListener('resize', update);
    // Prev/next: move by one card (the one after / before the card at the left edge).
    btns.forEach(b => b.addEventListener('click', () => {
      if (b.getAttribute('aria-disabled') === 'true') return;
      const i = Math.min(items.length - 1, Math.max(0, current() + Number(b.dataset.dir)));
      const left = items[i].getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft - pad();
      track.scrollTo({left, behavior: reduce.matches ? 'auto' : 'smooth'});
    }));
    // Keyboard: a focused link inside a card brings the whole card into view, clear of the gutter.
    track.addEventListener('focusin', e => {
      const card = e.target.closest('.rail-item'); if (!card || !track.contains(card)) return;
      const c = card.getBoundingClientRect(), t = track.getBoundingClientRect(), p = pad();
      if (track.scrollWidth <= track.clientWidth + 1) return;
      if (c.left < t.left + p - 2) track.scrollBy({left: c.left - t.left - p, behavior: 'auto'});
      else if (c.right > t.right - p + 2) track.scrollBy({left: c.right - t.right + p, behavior: 'auto'});
    });
    update();
  });
})();
