// Progressive filter for the compare page. Without JS the full table stays visible.
(() => {
  const box = document.querySelector('[data-filter]');
  if (!box) return;
  const q = box.querySelector('[data-q]'), fam = box.querySelector('[data-fam]'), count = box.querySelector('[data-count]');
  const rows = [...document.querySelectorAll('.cmp tbody tr')];
  const empty = document.querySelector('[data-empty]');
  const loc = document.documentElement.lang === 'tr' ? 'tr-TR' : 'en-GB';
  box.hidden = false;
  const params = new URLSearchParams(location.search);
  if (params.get('q')) q.value = params.get('q');
  if (params.get('aile')) fam.value = params.get('aile');
  function run() {
    const terms = q.value.trim().toLocaleLowerCase(loc).split(/\s+/).filter(Boolean);
    const f = fam.value; let n = 0;
    for (const r of rows) {
      const ok = (!f || r.dataset.family === f) && terms.every(t => r.dataset.hay.includes(t) || r.textContent.toLocaleLowerCase(loc).includes(t));
      r.hidden = !ok; if (ok) n++;
    }
    count.textContent = (n === 1 ? count.dataset.one : count.dataset.many.replace('{n}', n));
    empty.hidden = n !== 0;
  }
  q.addEventListener('input', run); fam.addEventListener('change', run);
  run();
})();
