// Sayfanın içinde çalışan akıcılık ölçümü (scripts/fps.mjs çağırır; tarayıcı, iPhone Safari ve Android aynı sahneleri oynar).
window.__fps = async (only = []) => {
  const rows = [], $ = (q) => document.querySelector(q), click = (q) => $(q).click(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const want = (...names) => !only.length || names.some((n) => only.some((o) => n.startsWith(o)));
  /** Kare zamanları (rAF) toplanır; süre, ortalama fps, atlanan kare, en uzun ara, 50 ms'yi aşan aralar. */
  const scene = async (name, ms, run) => {
    if (!want(name)) return;
    const t = [];
    let on = true;
    const f = (x) => { t.push(x); if (on) requestAnimationFrame(f); };
    requestAnimationFrame(f);
    await wait(80);
    const c0 = performance.now(); await run(); const job = performance.now() - c0;   // dokunuşun kendi işi
    await wait(ms); on = false;
    const g = t.slice(1).map((x, i) => x - t[i]), total = t[t.length - 1] - t[0], due = Math.round(total / (1000 / 60));
    rows.push({ name, ms: Math.round(total), fps: Math.round((g.length / total) * 1000), drop: Math.max(0, Math.round((1 - g.length / due) * 100)), gap: Math.round(Math.max(...g)), slow: g.filter((x) => x > 34).length, job: ms && run.sync ? Math.round(job) : null });
  };
  const sync = (f) => { f.sync = true; return f; };
  const steps = (k, f) => new Promise((done) => { let i = 0; (function go() { f(i); if (++i < k) requestAnimationFrame(go); else done(); })(); });
  const drift = (d, T) => { const y = scrollY, s = performance.now(); (function go() { const p = Math.min(1, (performance.now() - s) / T); scrollTo(0, y + d * p); if (p < 1) requestAnimationFrame(go); })(); };
  const type = (q, v) => { const e = $(q); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const close = async () => { click('.bbar [data-act=closeSheet]'); await wait(500); };

  await wait(700);
  // Denetim: yalnız küçük bir kutu oynar. Burada da kare atlanıyorsa takılma cihazın (ya da sanal telefonun) kendisindedir
  await scene('denetim', 0, async () => { const e = document.body.appendChild(document.createElement('i')); e.style.cssText = 'position:fixed;top:0;left:0;width:20px;height:20px;background:red;z-index:99'; await steps(60, (i) => { e.style.transform = `translateX(${i * 4}px)`; }); e.remove(); });
  await scene('ayraç', 300, () => steps(50, (i) => type('.edge input', 100 + i * 4)));
  await scene('kaydet', 1000, sync(() => { $('#pg_home').value = 330; $('#pf_home').requestSubmit(); }));
  if (want('sekme')) await scene('sekme', 700, sync(() => click('[data-tab=library]'))); else { click('[data-tab=library]'); await wait(700); }
  await scene('kahve yudum', 2700, sync(() => click('.mug')));
  if (want('cezve')) {
    if (!want('kahve yudum')) { click('.mug'); await wait(3000); }
    click('.mug'); await wait(3000);
    await scene('cezve', 1700, sync(() => click('.mug')));
  }
  if (want('kitap (kapak)')) { await scene('kitap (kapak)', 1700, sync(() => click('.face .bk'))); await close(); }
  if (want('kitap (sırt)')) await scene('kitap (sırt)', 1700, sync(() => click('.bk.spine')));
  else if (want('kapat')) { click('.bk.spine'); await wait(1700); }
  if (want('kitap (sırt)') && !want('kapat')) await close();
  await scene('kapat', 600, sync(() => click('.bbar [data-act=closeSheet]')));
  await scene('kaydırma', 1500, () => drift(3000, 1300));
  scrollTo(0, 0); await wait(300);
  await scene('arama', 300, async () => { for (const q of ['k', 'ki', 'kit', 'kita', '']) { type('#libq', q); await wait(120); } });
  if (!want('bitki sulama', 'bitki budama')) return rows;
  type('#libq', 'orta uzun'); await wait(300);   // son rafında yer kalan, bitkili bir liste
  if (!$('[data-act=tendPlant]')) { type('#libq', 'goodreads'); await wait(300); }
  if (!$('[data-act=tendPlant]')) { type('#libq', ''); await wait(300); }
  if ($('[data-act=tendPlant]')) {
    $('[data-act=tendPlant]').scrollIntoView({ block: 'center' }); await wait(400);
    if (want('bitki sulama')) await scene('bitki sulama', 3000, sync(() => click('[data-act=tendPlant]'))); else { click('[data-act=tendPlant]'); await wait(3200); }
    click('[data-act=tendPlant]'); await wait(3200);
    await scene('bitki budama', 3000, sync(() => click('[data-act=tendPlant]')));
  }
  return rows;
};
