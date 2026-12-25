// Sade sürüm (VITE_FULL kapalı): neyin göründüğü ve sayfa notu.
import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.hoisted(() => { import.meta.env.VITE_FULL = ''; globalThis.window = globalThis.window || {}; });
import { S, reset } from '../src/store.js';
import { FULL } from '../src/config.js';
import { app, actions } from '../src/app.js';
import { stage } from '../src/access.js';
import { pickCurrent } from '../src/lib/widget.js';
import * as home from '../src/screens/home.js';
import * as library from '../src/screens/library.js';
import { bookPageHtml } from '../src/screens/bookpage.js';

const EVIL = '"><img src=x onerror=alert(1)>';
const mk = (o) => ({ id: 'k', title: 'Huzur', author: 'Tanpınar', pages: 300, page: 40, status: 'reading', rating: 0, added: 1, finished: null, quotes: [{ id: 'q', text: 'gizli alıntı', page: '1', at: 1 }], ...o });
const els = {};
const node = () => ({ classList: { add() {}, remove() {}, contains: () => false, toggle() {} }, append(b) { this.btn = b; }, dataset: {}, setAttribute() {}, removeAttribute() {}, focus() {}, blur() {}, style: {} });
const form = (id, value) => { const err = {}, page = { ...node(), value: String(value) }; return { dataset: { id }, elements: { page }, querySelector: () => err, err }; };

beforeEach(() => {
  vi.stubGlobal('document', { querySelector: (s) => (els[s] = els[s] || node()), createElement: node, getElementById: () => null, addEventListener() {} });
  reset(); S.lang = 'tr'; app.render = vi.fn(); app.refreshSheet = vi.fn();
});

describe('sade sürüm', () => {
  it('kapsam kapalı ve kurulum adımları atlanır', () => {
    expect(FULL).toBe(false);
    S.introSeen = true; S.guest = true;
    expect(stage()).toBe('app');
    expect(S.onboarded).toBe(true);
  });
  it('ana sayfa, kitaplık ve kitap sayfasında gizli bölümlerin izi yok', () => {
    S.books = [mk(), mk({ id: 'n', title: 'İnce Memed', status: 'tbr', page: 0 })];
    const all = home.view() + library.view() + bookPageHtml(S.books[0]);
    for (const x of ['gizli alıntı', 'data-act="start"', 'openFree', 'openRecs', 'readBook', 'quickQuote', 'bookTab', 'plusFromSettings']) expect(all).not.toContain(x);
    expect(all).toContain('pf_home'); expect(all).toContain('pf_book');
  });
  it('kitap metni kaçışlanır', () => {
    S.books = [mk({ id: EVIL, title: EVIL, author: EVIL, cover: EVIL }), mk({ id: 'z', title: EVIL, status: 'tbr' })];
    for (const h of [home.view(), library.view(), bookPageHtml(S.books[0])]) expect(h).not.toContain('<img src=x');
  });
  it('okunan kitap yoksa ekleme çağrısı; seçili kitap bitince sıradaki okunan seçilir', () => {
    expect(home.view()).toContain('data-act="add"');
    expect(pickCurrent([mk({ status: 'done' }), mk({ id: 'a', added: 2 }), mk({ id: 'b', added: 1, pageAt: 9 })], 'k')).toBe('b');
  });
  it('üst alanda en çok 8 kitap, seçili kitap hep içinde', () => {
    const many = Array.from({ length: 12 }, (_, i) => mk({ id: 'b' + i, added: i }));
    const ids = home.heroBooks(many, 'b0').map((b) => b.id);
    expect(ids).toHaveLength(8); expect(ids).toContain('b0');
  });
});

describe('sayfa notu', () => {
  const undo = () => actions.toastAct();
  it('kaydeder, tarihini yazar; geri alınınca eski sayfa döner', () => {
    S.books = [mk()];
    actions.submit_pf_home(form('k', 62));
    expect(S.books[0].page).toBe(62); expect(S.books[0].pageAt).toBeGreaterThan(0);
    undo();
    expect(S.books[0].page).toBe(40);
  });
  it('kitap sayfasından fazlası kaydedilmez, hata yazar', () => {
    S.books = [mk()];
    const f = form('k', 301);
    actions.submit_pf_home(f);
    expect(S.books[0].page).toBe(40); expect(f.err.textContent).toContain('300');
  });
  it('sıradaki ve yarım bırakılan kitapta sayfa yazınca okunuyor olur', () => {
    S.books = [mk({ status: 'tbr', page: 0 }), mk({ id: 'd', status: 'dnf' })];
    actions.submit_pf_book(form('k', 5)); actions.submit_pf_book(form('d', 50));
    expect(S.books.map((b) => b.status)).toEqual(['reading', 'reading']);
  });
});
