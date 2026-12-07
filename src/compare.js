// Progressive filter for the compare page. Without JS the full table stays visible.
(() => {
  const box = document.querySelector('[data-filter]');
  if (!box) return;
  const q = box.querySelector('[data-q]'), fam = box.querySelector('[data-fam]'), count = box.querySelector('[data-count]');
  const rows = [...document.querySelectorAll('.cmp tbody tr')];
  const empty = document.querySelector('[data-empty]');
  const loc = document.documentElement.lang === 'tr' ? 'tr-TR' : 'en-GB';
  // Fold case and diacritics so "RICOH", "vınıl" and "baski" find "Ricoh", "vinil" and "baskı"
  // whatever keyboard the visitor types on (tr-TR alone lowercases I to ı).
  const fold = t => t.toLocaleLowerCase(loc).replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const hay = new Map(rows.map(r => [r, fold(r.dataset.hay + ' ' + r.textContent)]));
  box.hidden = false;
  const params = new URLSearchParams(location.search);
  if (params.get('q')) q.value = params.get('q');
  if (params.get('aile')) fam.value = params.get('aile');
  function run() {
    const terms = fold(q.value.trim()).split(/\s+/).filter(Boolean);
    const f = fam.value; let n = 0;
    for (const r of rows) {
      const ok = (!f || r.dataset.family === f) && terms.every(t => hay.get(r).includes(t));
      r.hidden = !ok; if (ok) n++;
    }
    count.textContent = (n === 1 ? count.dataset.one : count.dataset.many.replace('{n}', n));
    empty.hidden = n !== 0;
  }
  q.addEventListener('input', run); fam.addEventListener('change', run);
  run();
})();
