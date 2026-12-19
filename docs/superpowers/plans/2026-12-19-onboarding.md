# Üç adımlı onboarding — uygulama planı

**Goal:** İlk açılışta hedef → kitap → hatırlatma adımları.
**Architecture:** Kalınan adım `S.onbStep` (1–3) olarak kaydedilir; `welcome.js` adıma göre çizer. Kitap ekleme, Goodreads
rehberi ve `scheduleReminder` yeniden kullanılır. `onboarded` yalnız son adımda `true` olur.
**Tech Stack:** Vanilla JS, Vite, Vitest, Playwright, Capacitor.
**Spec:** `docs/superpowers/specs/2026-12-19-onboarding-design.md`

## Global Constraints
- Metinler yalnız `i18n.js`'te, TR ve EN aynı anahtarlarla; kullanıcı metni `esc()` ile.
- Yeni renk ve köşe ölçüsü yok. Adımların içinde Sayfa+ teklifi yok.
- Commit, kullanıcı isteyince atılır.

## Review Focus
1. "Devam"a çift dokunma: yalnız bir adım ilerler (350 ms koruma).
2. Saat seçici açıkken `change` gelmesi: ekran yeniden çizilmez, seçici kapanmaz.
3. İzin penceresi açıkken ikinci dokunuş: tek hatırlatma kurulur.
4. İzin reddi: uygulama yine açılır, `remind.on` false kalır.
5. Goodreads özeti düğme yerine dışarı dokunarak/Esc ile kapanırsa da 3. adıma geçilir.

## Task 1: Durum
Files: `src/store.js`, `tests/onboarding.test.js`
- [ ] Test: yeni kayıtta `onbStep === 1`; `migrate` 0, 4, 'x' değerlerini 1 yapar, 2 ve 3'e dokunmaz; `onboarded: true` korunur.
- [ ] `fresh()` ve `migrate()` güncellenir.

## Task 2: Ekranlar ve eylemler
Files: `src/screens/welcome.js`, `src/i18n.js`, `src/styles.css`, `tests/onboarding.test.js`
Produces: `view()`, `QUICK_TIMES = ['08:00', '12:30', '21:30']`; eylemler `pickGoal`, `onbNext`, `onbBack`, `onbSkip`,
`onbTime` (tıklama), `onbTimeInput` (change), `onbRemind`, `onbNoRemind`.
- [ ] Test: ileri/geri ve kayıt; çift dokunma; 2. adımda kitap yokken "atla", varken "devam"; saat değişiminde render yok;
      izin var / yok / çift dokunma; "istemiyorum" izin sormaz; bitince Bugün ve `onboarded` olayı {goal, book, reminder}.
- [ ] Uygula.

## Task 3: Goodreads
Files: `src/screens/goodreads.js`, `tests/onboarding.test.js`
- [ ] Test: karşılamadayken aktarım `onboarded`'ı değiştirmez, özet kapanınca `onbStep === 3`; bitince ≥2 yıl geçmişte
      `app.offer('journey')`; Ayarlar'dan aktarım eskisi gibi Kitaplık'a gider.
- [ ] Uygula.

## Task 4: Betikler, belge, cihaz
Files: `scripts/e2e.mjs`, `scripts/shots.mjs`, `CLAUDE.md`
- [ ] e2e yeni akışla; shots'a `welcome_book`, `welcome_book_added`, `welcome_remind`.
- [ ] `npm test`, `npm run e2e`, `npm run shots -- --only welcome,welcome_book,welcome_book_added,welcome_remind` temiz.
- [ ] iPhone 17 simülatörü: baştan sona, izin verme ve reddetme, bildirimin gelmesi.
