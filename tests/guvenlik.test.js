// Güvenlik kuralları: kaçışlama, satır içi olay yasağı (CSP), telefonu temizleme.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { S, reset } from '../src/store.js';
import { coverHtml } from '../src/ui.js';
import { normalizeVolume, normalizeDoc } from '../src/lib/books.js';
import * as today from '../src/screens/today.js';
import * as library from '../src/screens/library.js';

const src = new URL('../src/', import.meta.url);
const files = [...readdirSync(src).filter((f) => f.endsWith('.js')), ...readdirSync(new URL('screens/', src)).map((f) => 'screens/' + f)];
const EVIL = '"><img src=x onerror=alert(1)>';

describe('güvenlik', () => {
  it('satır içi olay (onclick=…) yok: CSP altında çalışmaz', () => {
    const bad = files.filter((f) => /\son[a-z]+="/.test(readFileSync(new URL(f, src), 'utf8')));
    expect(bad).toEqual([]);
  });
  it('kitap, kimlik ve alıntıdaki HTML çalışmaz', () => {
    reset(); S.lang = 'tr';
    S.books = [{ id: EVIL, title: EVIL, author: EVIL, pages: 10, page: 1, status: 'reading', rating: 0, added: 1, cover: EVIL, quotes: [{ id: EVIL, text: EVIL, page: EVIL, at: 1 }] }];
    S.current = EVIL;
    for (const h of [today.view(), library.view(), coverHtml(S.books[0])]) expect(h).not.toContain('<img src=x');
  });
  it('ağdan gelen sayfa sayısı hep sayı', () => {
    expect(normalizeVolume({ volumeInfo: { title: 'a', pageCount: EVIL } }).pages).toBe(0);
    expect(normalizeDoc({ title: 'a', number_of_pages_median: '120' }).pages).toBe(120);
  });
  it('telefonu temizleyince okunamayan eski kayıt ve yarım yazılar da silinir', () => {
    const m = new Map([['sayfa.v2.corrupt', 'x'], ['sayfa.drafts', 'y']]);
    const old = globalThis.localStorage;
    globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
    reset();
    globalThis.localStorage = old;
    expect([m.has('sayfa.v2.corrupt'), m.has('sayfa.drafts')]).toEqual([false, false]);
  });
});
