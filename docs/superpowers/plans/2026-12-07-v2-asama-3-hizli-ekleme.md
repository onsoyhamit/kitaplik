# Kitaplığım 2.0 — Aşama 3: Hızlı Ekleme · Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kitap eklemek saniyeler sürer: barkod okut (tekli ya da arka arkaya), ISBN / başlık / yazarla katalogda ara, bilgiler forma gelsin, kaydet. Kitap zaten kitaplıktaysa uyarılır.

**Architecture:** Katalog araması saf bir modüldür (`fetch` dışarıdan verilir, birim testlenir): önce Google Books, sonuç yoksa ya da Google'a ulaşılamazsa Open Library. Barkod okuyucu, tarayıcının `BarcodeDetector`'ı EAN-13 destekliyorsa onu, yoksa yalnız tarama açılınca dinamik yüklenen `@zxing/library`'yi kullanır; ilk yüke bir bayt eklemez. Katalog kapağı indirilip yeniden yüklenmez, `coverUrlExternal` alanına adres olarak yazılır (kural ve `Cover` bileşeni bunu zaten destekliyor).

**Tech Stack:** Aşama 2 ile aynı + `@zxing/library` (yalnız tembel parça).

**Spec:** `docs/plan/2026-12-06-yeniden-tasarim.md` (§2 hedef "kitap başına 10 sn", §4 barkod ve kitap bilgisi satırları, §6.4 kod bölme, §8 ekleme, §10 Aşama 3).

**Önceki aşama:** Aşama 2 tamam. Kullanılanlar: `BookForm({initial, shelves, onsubmit})`, `BookInput`, `write.ts` (`newBookId`, `createBook`, `deleteBookForever`), `library.books`, `showToast`, `Cover`, `foldTr`, e2e yardımcıları (`books-helpers.ts`, `helpers.ts`).

## Global Constraints

- Aşama 1–2 kısıtlarının hepsi geçerli (Türkçe arayüz, ≥ 12 px yazı, ≥ 44 px dokunma, AA kontrast, ilk yük JS ≤ 150 KB gzip, 1.x yolları salt-okunur, push/deploy yok).
- Barkod: önce `BarcodeDetector`; yoksa ZXing, **yalnız tarama açılınca** yüklenir (spec §4, §6.4).
- Kitap bilgisi: Google Books, yedek Open Library (spec §4). İstekte kullanıcı verisi yok; yalnız ISBN ya da aranan metin gider.
- Arka arkaya okutma modu (spec §2, §8): kamera açık kalır, her okunan kitap bulunursa doğrudan kaydedilir.
- Çevrimdışıyken katalog araması yapılamaz; elle giriş her zaman açıktır.

## Review Focus

1. **ISBN-10 ile kayıtlı kitap, ISBN-13 barkodla okutulur** (ya da tersi, tireli/tiresiz): "zaten kitaplığında" uyarısı çıkar. → Task 1 `sameIsbn` testleri, Task 3 e2e.
2. **Katalog yanıtı eksik/bozuk** (başlık yok, `authors` yok, `pageCount` metin, kapak `http://`): çökme yok; eksik alan boş, kapak https'e çevrilir ya da atılır. → Task 2 birim testleri.
3. **Google Books 429/ağ hatası** → Open Library'ye düşer; ikisi de ulaşılamazsa "Kataloğa ulaşılamadı" mesajı, form elle doldurulabilir. → Task 2 birim, Task 3 e2e.
4. **Kamera izni reddedilir / kamera yok (masaüstü)**: anlaşılır mesaj ve ISBN'i elle yazma yolu; sayfa kilitlenmez, kamera ışığı açık kalmaz (sayfadan çıkınca akış durur). → Task 4 e2e.
5. **Seri modda aynı barkod kamerada kalır**: kitap bir kez eklenir; kitaplıkta olan kitap yeniden eklenmez. → Task 5 e2e.

---

## Dosya Yapısı

```
src/lib/catalog/isbn.ts          cleanIsbn, isValidIsbn, toIsbn13, isbnFromBarcode, sameIsbn (saf)
src/lib/catalog/lookup.ts        CatalogHit, lookupIsbn, searchCatalog, hitToInput, CatalogUnreachableError
src/lib/books/model.ts           + findByIsbn(books, isbn)
src/lib/scan/scanner.ts          startScanner(video, onIsbn) → stop; CameraError
src/lib/ui/ScannerView.svelte    video + vizör + hata durumları
src/lib/ui/CatalogSearch.svelte  arama alanı + sonuç listesi
src/routes/(app)/ekle/+page.svelte        hızlı ekleme + form (?isbn= ile açılabilir)
src/routes/(app)/ekle/seri/+page.svelte   arka arkaya okutma
tests/e2e/fake-camera.ts         EAN-13 çizen Y4M üreteci (Chromium sahte kamera için)
```

---

### Task 1: ISBN yardımcıları

**Files:** Create `src/lib/catalog/isbn.ts`, `tests/unit/isbn.test.ts`; Modify `src/lib/books/model.ts` (+ `tests/unit/books-model.test.ts`)

**Interfaces — Produces:**
- `cleanIsbn(s: string): string` — rakamlar ve sondaki `X` (büyük harf); diğer her şey atılır.
- `isValidIsbn(s: string): boolean` — temizlenmiş 10 (mod 11, X=10) ya da 13 (mod 10, 1-3 ağırlık) haneli ve sağlaması doğru.
- `toIsbn13(s: string): string | null` — geçerli ISBN-10'u `978` önekiyle 13'e çevirir; geçerli 13'ü aynen döner; geçersizse `null`.
- `isbnFromBarcode(code: string): string | null` — 13 haneli, `978`/`979` önekli ve geçerliyse döner, değilse `null` (market barkodu kitap sayılmaz).
- `sameIsbn(a: string, b: string): boolean` — ikisi de `toIsbn13` ile aynıysa true; biri geçersizse temiz hâlleri eşitse true, boşsa false.
- `findByIsbn(books: Book[], isbn: string): Book | null` — çöpte olmayanlar arasında `sameIsbn`.

- [ ] **Step 1: Testler** — `isValidIsbn('978-0-306-40615-7')` true, `isValidIsbn('9780306406158')` false, `isValidIsbn('0-306-40615-2')` true, `isValidIsbn('080442957X')` true, `toIsbn13('0306406152') === '9780306406157'`, `isbnFromBarcode('8690000000000')` null, `sameIsbn('0306406152','978-0-306-40615-7')` true, `sameIsbn('','')` false; `findByIsbn` çöptekini bulmaz.
- [ ] **Step 2:** `npm test` → FAIL (modül yok).
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(ekleme): ISBN yardımcıları`.

### Task 2: Katalog araması

**Files:** Create `src/lib/catalog/lookup.ts`, `tests/unit/catalog.test.ts`

**Interfaces — Produces:**
- `interface CatalogHit { title: string; authors: string[]; publisher: string; isbn: string; pageCount: number | null; coverUrl: string; source: 'google' | 'openlibrary' }`
- `class CatalogUnreachableError extends Error` — iki kaynağa da ağ/HTTP hatası yüzünden ulaşılamadı.
- `lookupIsbn(isbn: string, f?: typeof fetch): Promise<CatalogHit | null>` — Google `https://www.googleapis.com/books/v1/volumes?q=isbn:{13}&country=TR&maxResults=1`; boşsa/hatalıysa Open Library `https://openlibrary.org/api/books?bibkeys=ISBN:{13}&format=json&jscmd=data`. Hiçbir yerde yoksa `null`; ikisi de hata verdiyse `CatalogUnreachableError`.
- `searchCatalog(query: string, f?: typeof fetch): Promise<CatalogHit[]>` — sorgu geçerli ISBN ise `lookupIsbn`; değilse Google `q={metin}&country=TR&maxResults=10&printType=books`, boşsa/hatalıysa Open Library `search.json?q=…&limit=10&fields=title,author_name,publisher,isbn,number_of_pages_median,cover_i`. En çok 10 sonuç, başlıksızlar atılır.
- `hitToInput(hit: CatalogHit): BookInput` — durum `unread`, raf yok, tarihler `null`, `coverUrlExternal = hit.coverUrl`.
- Her istek `AbortSignal.timeout(8000)`.
- Kapak: Google `imageLinks.thumbnail` (`http:` → `https:`, `&edge=curl` atılır); Open Library `cover.medium` ya da `https://covers.openlibrary.org/b/id/{cover_i}-M.jpg`. https olmayan kapak atılır.
- ISBN: Google `industryIdentifiers` içinden `ISBN_13`, yoksa `ISBN_10`'dan `toIsbn13`; aranan ISBN varsa o.

- [ ] **Step 1: Testler** (sahte `fetch` ile): Google hit doğru eşlenir (yazarlar dizi, sayfa sayısı, https kapak); Google boş → Open Library hit; Google 429 → Open Library; ikisi de reddedilir → `CatalogUnreachableError`; ikisi de boş → `null`; bozuk yanıt (`volumeInfo` başlıksız, `pageCount: "abc"`) çökmez; `searchCatalog('kürk mantolu')` en çok 10 sonuç, başlıksız atılır; `searchCatalog('9780306406157')` ISBN yoluna gider (istek URL'inde `isbn:`); `hitToInput` alanları.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(ekleme): katalog araması`.

### Task 3: Ekle sayfasında katalogdan doldurma

**Files:** Create `src/lib/ui/CatalogSearch.svelte`, `tests/e2e/catalog.spec.ts`; Modify `src/routes/(app)/ekle/+page.svelte`

**Davranış:**
- Sayfanın üstünde "Hızlı ekle" bölümü: "Barkod okut" düğmesi (Task 4), "Arka arkaya okut" bağlantısı (`/ekle/seri`, Task 5), "ISBN, başlık veya yazar" arama alanı + "Ara" düğmesi.
- Sonuçlar `ul aria-label="Katalog sonuçları"`; her satır kapak + başlık + yazar + yayınevi, tek düğme (`aria-label="{başlık} seç"`).
- Seçilince form o kitapla yeniden kurulur (`{#key}`), ekranda forma kaydırılır, "Bilgiler katalogdan geldi; kontrol edip kaydet." notu görünür.
- Çevrimdışı: arama düğmesi pasif, "Katalogda aramak için internet gerekiyor." Ulaşılamazsa: "Kataloğa ulaşılamadı. Bilgileri elle yazabilirsin." Sonuç yoksa: "Katalogda bulunamadı. Bilgileri elle yazabilirsin."
- Kitaplıkta aynı ISBN varsa (seçilen sonuç ya da formdaki ISBN): "Bu kitap zaten kitaplığında" + kitaba bağlantı (`role="status"`). Kaydetmek engellenmez.
- `/ekle?isbn=…` açılırsa arama o ISBN ile kendiliğinden yapılır, tek sonuç gelirse form doldurulur.
- Katalog modülü yalnız aramada dinamik yüklenir.

- [ ] **Step 1: e2e** (`page.route` ile Google/Open Library sahte yanıtları): başlıkla ara → 2 sonuç → "… seç" → form başlık/yazar/yayınevi/ISBN/sayfa dolu → Kaydet → detayda başlık ve katalog kapağı (`img[src^="https://books.google.com"]`); `?isbn=` ile açılınca form dolu; kitaplıktaki ISBN-10 kitap için ISBN-13 sonucu seçilince "zaten kitaplığında" uyarısı; Google ve OL `abort` → "Kataloğa ulaşılamadı"; çevrimdışı → arama pasif ve mesaj.
- [ ] **Step 2:** `firebase emulators:exec … "npx playwright test tests/e2e/catalog.spec.ts"` → FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** Aynı komut → PASS; `npm run check`, `npm run lint`.
- [ ] **Step 5:** Commit `feat(ekleme): katalogdan bilgi getirme`.

### Task 4: Barkod okuyucu (tekli)

**Files:** Create `src/lib/scan/scanner.ts`, `src/lib/ui/ScannerView.svelte`, `tests/e2e/fake-camera.ts`, `tests/e2e/scan.spec.ts`; Modify `src/routes/(app)/ekle/+page.svelte`, `package.json` (`@zxing/library`)

**Interfaces — Produces:**
- `class CameraError extends Error { kind: 'denied' | 'missing' | 'other' }`
- `startScanner(video: HTMLVideoElement, onIsbn: (isbn: string) => void): Promise<() => void>` — arka kamera (`facingMode: 'environment'`), `BarcodeDetector` (formatlarda `ean_13` varsa) ya da tembel `@zxing/library` (EAN-13, `TRY_HARDER`). Kareleri ~150 ms arayla tarar, `isbnFromBarcode`'dan geçmeyeni yok sayar; aynı ISBN'i 3 sn içinde ikinci kez bildirmez. Dönen fonksiyon döngüyü durdurur ve bütün izleri (`track.stop()`) kapatır.
- `ScannerView({ onisbn, onclose })` — tam ekran üst katman: video, vizör çerçevesi, "Barkodu çerçeveye tut", "Kapat" düğmesi; `CameraError` türüne göre mesaj: denied → "Kameraya izin verilmedi. ISBN'i elle yazabilirsin.", missing → "Kamera bulunamadı. ISBN'i elle yazabilirsin.", other → "Kamera açılamadı."; bileşen kaldırılınca `stop()`.
- Ekle sayfası: "Barkod okut" → ScannerView; ISBN gelince kapanır, `?isbn=` yolundaki aramayla aynı akış.

- [ ] **Step 1:** `tests/e2e/fake-camera.ts`: `ean13Modules(code): boolean[]` (95 modül) ve `writeY4m(path, codes: string[], opts)` (320×240, 4 fps, her kod belli sayıda kare, siyah çubuk/beyaz zemin, sessiz bölge). `scan.spec.ts` dosya düzeyinde `test.use({ launchOptions: { args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=…'] }, permissions: ['camera'] })`. Testler: barkod okut → katalog (mock) → form dolu; izin yok (`--use-fake-ui` olmadan, `permissions: []` ayrı `describe` + reddeden `getUserMedia` için `page.addInitScript` ile `NotAllowedError`) → izin mesajı ve elle yazma alanı odakta; "Kapat" sonrası `video.srcObject` izleri `ended`.
- [ ] **Step 2:** Koş → FAIL.
- [ ] **Step 3:** `npm i @zxing/library`; uygula.
- [ ] **Step 4:** Koş → PASS; `npm run build && npm run bundle` → ZXing ilk yükte değil, ≤ 150 KB.
- [ ] **Step 5:** Commit `feat(ekleme): barkod okuyucu`.

### Task 5: Arka arkaya okutma

**Files:** Create `src/routes/(app)/ekle/seri/+page.svelte`, `tests/e2e/scan-series.spec.ts`

**Davranış:**
- Kamera açık kalır (ScannerView gömülü hâli, `inline` özelliği). Altında "Bu oturumda eklenen: N" ve satır listesi (`ul aria-label="Okutulanlar"`, en yeni üstte).
- Her ISBN: kitaplıkta varsa satır "Zaten kitaplığında" (eklenmez); oturumda zaten okunduysa yok sayılır; yoksa `lookupIsbn` → bulunursa `createBook(hitToInput(hit))` hemen, satır "Eklendi" + "Geri al" (`deleteBookForever`, satır "Geri alındı"); bulunamazsa satır "Katalogda yok" + "Elle ekle" bağlantısı (`/ekle?isbn=…`); ulaşılamazsa "Bağlantı yok" + "Elle ekle".
- Kısa titreşim (`navigator.vibrate?.(60)`) ve satır animasyonu; `prefers-reduced-motion` saygılı.
- Kamera yoksa ya da izin yoksa ISBN yazma alanı + "Ekle" düğmesi aynı akışı çalıştırır (her zaman görünür, kamera açıkken de).
- "Bitti" düğmesi kitaplara döner.

- [ ] **Step 1: e2e**: sahte kamera 3 farklı barkodu sırayla gösterir (katalog mock) → 3 "Eklendi" satırı, listede 3 kitap; aynı barkod uzun süre kamerada → tek kitap; kitaplıkta olan ISBN → "Zaten kitaplığında", kitap sayısı değişmez; "Geri al" → kitap kalıcı silinir; elle ISBN yazma yolu; katalogda olmayan ISBN → "Elle ekle" bağlantısı `?isbn=` ile.
- [ ] **Step 2:** Koş → FAIL.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** Koş → PASS.
- [ ] **Step 5:** Commit `feat(ekleme): arka arkaya okutma`.

### Task 6: Aşama 3 doğrulaması

- [ ] **Step 1:** `npm run lint`, `npm run check`, `npm test`, `npm run build && npm run bundle` (≤ 150 KB), `npm run test:rules`, `npm run test:e2e:emu` — hepsi yeşil, emülatörlü takımlar üst üste iki kez.
- [ ] **Step 2:** Commit `test: Aşama 3 doğrulaması`.

Not: Spec'in "gerçek telefonda 10 kitap 2 dakikanın altında" ölçütü gerçek cihaz ister; kullanıcı önizleme kanalında dener. Otomatik karşılığı Task 5'teki seri mod testidir.
