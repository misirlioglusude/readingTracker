// "Sana göre": kitaplığa göre kitap önerisi (lib/recommend.js). Ekle → Okunacak rafı; pencere açık kalır.
import { S, save, uid, track } from '../store.js';
import { t } from '../i18n.js';
import { app, register } from '../app.js';
import { esc, coverHtml, openSheet, loaderHtml, icon } from '../ui.js';
import { recommend, tasteAuthors, titleKey } from '../lib/recommend.js';
import { searchOpenLibrary } from '../lib/books.js';
import { newBook } from '../lib/library.js';
import { limited } from '../access.js';
import { lockedHtml } from './account.js';

const WHY = { author: 'recAuthor', genre: 'recGenre', popular: 'recPopular' };
let cache = null;   // { sig, recs }: aynı zevk için internete yeniden gidilmez (uygulama açık kaldıkça)
let shown = [];
let run = 0;        // pencere kapandıysa / yeniden denendiyse eski sonuç gösterilmez

const signature = () => S.lang + '|' + tasteAuthors(S.books).map((a) => a.key).join('|');

function sheet(body) {
  openSheet(`<h2>${esc(t('recT'))}</h2><p class="mute small">${esc(t('recSub'))}</p>${body}
    <button class="btn block" data-act="closeSheet" style="margin-top:16px">${esc(t('close'))}</button>`, { key: 'recs', onClose: () => { run++; } });
}

const addBtn = (b, i) => (b.added
  ? `<button class="btn sm" disabled>${icon.check} ${esc(t('recAdded'))}</button>`
  : `<button class="btn ink sm" data-act="addRec" data-i="${i}" aria-label="${esc(t('recAddAria', { b: b.title }))}">${esc(t('recAdd'))}</button>`);

function listHtml() {
  if (!shown.length) return `<p class="empty">${esc(t('recNone'))}</p>`;
  return `<ul class="recs">${shown.map((b, i) => `<li>${coverHtml(b)}<div class="grow"><b class="t">${esc(b.title)}</b>
    <p class="mute small">${esc(b.author)}${b.pages ? ` · ${esc(b.pages)} ${esc(t('p'))}` : ''}</p><p class="small" style="color:var(--accent)">${esc(t(WHY[b.why]))}</p></div>${addBtn(b, i)}</li>`).join('')}</ul>`;
}

async function open() {
  const sig = signature();
  const me = ++run;
  let recs = cache && cache.sig === sig ? cache.recs : null;
  if (!recs) {
    sheet(loaderHtml(t('recLoading')));
    try { recs = await recommend(S.books, { lang: S.lang, search: searchOpenLibrary }); } catch (e) {
      if (me === run) sheet(`<div class="empty"><p>${esc(t('recOff'))}</p><button class="btn sm" data-act="openRecs" style="margin-top:12px">${esc(t('retry'))}</button></div>`);
      return;
    }
    cache = { sig, recs };
    track('recs_shown', { n: recs.length });
  }
  if (me !== run) return;
  const own = new Set(S.books.map((b) => titleKey(b.title)));
  shown = recs.filter((b) => !own.has(titleKey(b.title))).map((b) => ({ ...b }));
  sheet(listHtml());
}

register({
  openRecs() {
    if (!limited()) { open(); return; }
    openSheet(`<h2 style="margin-bottom:6px">${esc(t('recT'))}</h2>${lockedHtml('lockRecs')}
      <button class="btn ghost block" data-act="closeSheet" style="margin-top:6px">${esc(t('notNow'))}</button>`);
  },
  addRec(el) {
    const b = shown[+el.dataset.i];
    if (!b || b.added) return;
    b.added = true;
    S.books.push(newBook({ id: uid(), title: b.title, author: b.author, pages: b.pages, isbn: b.isbn, cover: b.cover, status: 'tbr' }));
    track('book_added', { via: 'recommendation' });
    save(); sheet(listHtml()); app.render();
  }
});
