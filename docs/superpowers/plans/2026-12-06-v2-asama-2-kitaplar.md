# Kitaplığım 2.0 — Aşama 2: Kitaplar · Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kitaplık gerçek kitaplarla çalışır: liste, detay, elle ekleme/düzenleme, okuma durumu, çöp kutusu, raflar, Türkçe duyarsız arama/filtre/sıralama ve fotoğraftan kapak. 1.000 kitapla liste akıcıdır.

**Architecture:** Her kitap `users/{uid}/books/{bookId}` belgesidir. Kitaplığın tamamı tek bir `onSnapshot` dinleyicisiyle kalıcı önbellekten okunur (çöptekiler dahil) ve bir Svelte rune deposunda tutulur; arama, filtre ve sıralama istemcide saf fonksiyonlarla yapılır. Yazmalar alan bazlıdır (`updateDoc`), böylece iki cihazdaki farklı alan değişiklikleri birbirini ezmez. Kapaklar telefonda WebP'ye küçültülüp Storage'a yüklenir. Firestore ve Storage yine yalnız gerektiğinde (dinamik import) yüklenir.

**Tech Stack:** Aşama 1 ile aynı: SvelteKit 3 (SPA, adapter-static), Svelte 5 runes, TypeScript, Firebase JS SDK (Auth, Firestore, Storage), Vitest, `@firebase/rules-unit-testing`, Playwright, Firebase Emulator Suite (auth, firestore, storage).

**Spec:** `docs/plan/2026-12-06-yeniden-tasarim.md` (§5 veri modeli, §6 hız, §7 tasarım, §8 özellikler, §10 Aşama 2). Görsel taslak: `docs/mockups/asama-0-taslaklar.html`.

**Önceki aşama:** Aşama 1 tamam (v2 dalı). Oturum: `session` (`#lib/auth/session.svelte.ts`), profil deposu ve `stopProfile` deseni, `getDb()/releaseDb()` (`#lib/firebase/db.ts`), `deleteUserTree` (`#lib/data/account.ts`), `Masthead({name, count})`, `AppShell` sekmeleri, emülatör yardımcıları `tests/e2e/helpers.ts`, `scripts/seed-emulator.mjs`.

**Kapsam dışı (sonraki aşamalar):** barkod ve katalogdan bilgi getirme (Aşama 3; "Ekle" sekmesi bu aşamada elle giriş formunu açar), notlar ve ödünç (Aşama 4; detayda "Yakında" kartları, listede "Ödünçte" filtresi yok), masaüstü üç sütunlu yerleşim ve Lighthouse (Aşama 5).

## Global Constraints

- Aşama 1'in bütün kısıtları geçerli (Türkçe arayüz, 12 px altı yazı yok, dokunma hedefi ≥ 44 px, kontrast ≥ 4,5:1, ilk yük JS ≤ 150 KB gzip, `prefers-reduced-motion`, 1.x yolları salt-okunur, push/deploy yalnız kullanıcı onayıyla ve en sonda).
- Veri yolu `users/{uid}/books/{bookId}` ve `users/{uid}/shelves/{shelfId}`; okuma/yazma yalnız sahibine ve doğrulanmış e-postaya.
- Okuma durumu `status: 'unread' | 'reading' | 'read'`; renkler `--st-no / --st-wip / --st-ok`; detayda üç küçük yuvarlak sembol düğmesi (kırmızı ✕ Okunmadı, turuncu ∞ Okuyorum, yeşil ✓ Okundu), seçili olan dolu, diğerleri çerçeveli, yanında seçili durumun adı; listede aynı renkte nokta + yazı (spec §7).
- Silme yumuşaktır: `deletedAt` dolar, kayıt 30 gün çöp kutusunda bekler, sonra kalıcı silinir.
- Storage: `users/{uid}/covers/{bookId}/thumb.webp` (~160 px) ve `full.webp` (~800 px); yalnız `image/webp`, thumb ≤ 200 KB, full ≤ 1,5 MB.
- Arama Türkçe karakterlere duyarsız: `İ/I/ı/i`, `ş/s`, `ğ/g`, `ü/u`, `ö/o`, `ç/c`, şapkalı harfler.
- Animasyonlar (spec §7): satırlar soldan kayarak gelir, detayda kapak dönerek açılır, sayaç 0'dan sayar; veri beklenmez.

## Review Focus

1. **Türkçe büyük/küçük harf ve şapka:** "İSTANBUL", "ılık", "KÜRK", "kurk", "Çalıkuşu"/"calikusu" aramaları beklenen kitabı bulur; ISBN tireli/tiresiz aranır. → Task 1 `foldTr`/`matchesQuery` testleri.
2. **İki cihaz aynı kitabı aynı anda düzenler** (biri durumu, diğeri sayfayı): ikisi de kalır, biri diğerini ezmez. → Task 3 entegrasyon testi (iki istemci, farklı alanlar).
3. **Çevrimdışı ekleme/düzenleme:** form kaydedilir, listede hemen görünür, bağlantı gelince sunucuya gider; çevrimdışı kapak yükleme denenirse anlaşılır mesaj, kitap kaydı bozulmaz. → Task 6 ve Task 7 e2e (`context.setOffline`).
4. **Telefonun büyük fotoğrafı / desteklenmeyen biçim (HEIC):** 12 MP JPEG küçültülüp yüklenir; tarayıcının çözemediği dosyada "Bu fotoğraf biçimi desteklenmiyor" mesajı, çökme yok. → Task 7 e2e.
5. **Çöpe atılan kitap:** sayaçta, aramada ve filtre sayılarında görünmez; geri alınınca aynen döner; 30 günü geçen kalıcı silinir, kapağı da Storage'dan silinir. → Task 1 `isPurgeDue`, Task 8 e2e.
6. **Hesap silme yeni koleksiyonları da kapsar** (books, shelves, Storage kapakları). → Task 3 entegrasyon testi.

---

## Dosya Yapısı

```
src/lib/books/model.ts            Book tipleri, foldTr, matchesQuery, filterBooks, sortBooks,
                                  statusCounts, statusPatch, isPurgeDue (saf, Firebase'siz)
src/lib/books/validate.ts         validateBookInput, normalizeIsbn (saf)
src/lib/books/convert.ts          Firestore belgesi ⇄ Book (Timestamp → Date)
src/lib/books/store.svelte.ts     library deposu: watchLibrary(uid), stopLibrary()
src/lib/books/write.ts            createBook, updateBook, setStatus, trashBook, restoreBook,
                                  deleteBookForever, purgeTrash
src/lib/books/shelves.ts          shelves deposu + createShelf, renameShelf, moveShelf, deleteShelf
src/lib/books/image.ts            resizeToWebp (tarayıcıda)
src/lib/books/covers.ts           uploadCover, deleteCover
src/lib/firebase/storage.ts       getStorageClient (tembel, emülatör 9199)
src/lib/ui/BookRow.svelte, StatusDot.svelte, StatusPicker.svelte, Cover.svelte,
           BookForm.svelte, Toast.svelte, Chips.svelte
src/routes/(app)/+page.svelte             liste
src/routes/(app)/kitap/[id]/+page.svelte  detay
src/routes/(app)/kitap/[id]/duzenle/+page.svelte
src/routes/(app)/ekle/+page.svelte        elle ekleme formu (Aşama 3'te barkoda dönüşür)
src/routes/(app)/cop/+page.svelte         çöp kutusu
src/routes/(app)/raflar/+page.svelte      raflar
firestore.rules, storage.rules (+ testleri)
tests/unit/books-*.test.ts, tests/rules/*.test.ts, tests/integration/books.test.ts,
tests/e2e/books.spec.ts, tests/e2e/fixtures/kapak.jpg, tests/e2e/books-helpers.ts
```

---

### Task 1: Kitap modeli ve saf mantık

**Files:**
- Create: `src/lib/books/model.ts`, `src/lib/books/validate.ts`
- Test: `tests/unit/books-model.test.ts`, `tests/unit/books-validate.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type BookStatus = 'unread' | 'reading' | 'read';
  export interface Book {
    id: string; title: string; authors: string[]; publisher: string; isbn: string;
    pageCount: number | null; currentPage: number | null; status: BookStatus;
    startedAt: Date | null; finishedAt: Date | null; shelfIds: string[];
    link1000kitap: string; coverPath: string; coverThumbUrl: string; coverFullUrl: string;
    coverUrlExternal: string; createdAt: Date | null; updatedAt: Date | null; deletedAt: Date | null;
  }
  export type BookInput = Omit<Book, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'coverPath' | 'coverThumbUrl' | 'coverFullUrl'>;
  export type SortKey = 'added' | 'title' | 'author';
  export interface BookFilter { query: string; status: BookStatus | 'all'; shelfId: string | null; }
  export function foldTr(s: string): string;
  export function matchesQuery(b: Book, q: string): boolean;          // başlık, yazarlar, yayınevi, ISBN
  export function filterBooks(books: Book[], f: BookFilter): Book[];  // çöptekileri hep dışarıda bırakır
  export function sortBooks(books: Book[], key: SortKey): Book[];     // yeni dizi döner
  export function statusCounts(books: Book[]): Record<BookStatus | 'all', number>; // çöp hariç
  export function statusPatch(b: Pick<Book,'status'|'startedAt'|'finishedAt'>, next: BookStatus, now: Date): Partial<Book>;
  export function isPurgeDue(deletedAt: Date | null, now: Date): boolean; // ≥ 30 gün
  export function trashDaysLeft(deletedAt: Date, now: Date): number;
  // validate.ts
  export function normalizeIsbn(raw: string): string;  // boşluk/tire atılır, x → X
  export function isValidIsbn(isbn: string): boolean;  // ISBN-10 veya ISBN-13 sağlama toplamı
  export type FieldErrors = Partial<Record<keyof BookInput, string>>;
  export function validateBookInput(i: BookInput): { ok: true; data: BookInput } | { ok: false; errors: FieldErrors };
  ```

- [ ] **Step 1: Testleri yaz** — `books-model.test.ts`:
  - `foldTr('İSTANBUL') === 'istanbul'`, `foldTr('ılık') === 'ilik'`, `foldTr('Çalıkuşu') === 'calikusu'`, `foldTr('Âşık') === 'asik'`, `foldTr('ĞÜÖŞ') === 'guos'`.
  - `matchesQuery`: "Kürk Mantolu Madonna" / Sabahattin Ali kitabı `'kurk'`, `'KÜRK'`, `'madonna kurk'` (her kelime ayrı ayrı geçmeli), `'sabahattin'` ile bulunur; `'978-975-470-000-8'` ve `'9789754700008'` aynı ISBN'i bulur; `'dune'` bulmaz; boş sorgu her kitabı bulur.
  - `filterBooks`: `deletedAt` dolu kitap hiçbir filtrede yok; `status:'reading'` yalnız okunanları; `shelfId` yalnız o raftakileri döndürür.
  - `sortBooks('added')`: `createdAt` yeniden eskiye, `createdAt: null` (henüz sunucuya gitmemiş) en üstte; `'title'`: Türkçe sıra (`Çalıkuşu` `Cevdet Bey`'den sonra, `Ölü Canlar` `Oblomov`'dan sonra); `'author'`: ilk yazara göre Türkçe sıra, yazarsız en sonda.
  - `statusCounts`: çöp hariç `{all, unread, reading, read}`.
  - `statusPatch`: `unread→reading` `startedAt` boşsa `now`, doluysa korunur; `→read` `finishedAt` boşsa `now`; `→unread` tarihleri silmez (yalnız `status`).
  - `isPurgeDue`: 29 gün 23 saat `false`, 30 gün `true`, `null` `false`; `trashDaysLeft` 0'ın altına inmez.
- `books-validate.test.ts`:
  - `normalizeIsbn(' 978-975-470 000-4 ') === '9789754700008'`; `isValidIsbn('9789754700004')` doğru sağlama ile `true`, son hane değişince `false`; `'0306406152'` (ISBN-10) `true`, `'030640615X'` geçerli sağlama örneğiyle test edilir.
  - `validateBookInput` hata mesajları (birebir): boş başlık → `'Kitabın adını yaz.'`; 200 karakterden uzun başlık → `'Kitap adı en fazla 200 karakter olabilir.'`; geçersiz ISBN → `'ISBN geçerli görünmüyor.'`; sayfa sayısı 0 veya > 20000 → `'Sayfa sayısı 1 ile 20.000 arasında olmalı.'`; `currentPage > pageCount` → `'Kaldığın sayfa, sayfa sayısından büyük olamaz.'`; `link1000kitap` doluysa `https://1000kitap.com/` ile başlamazsa → `'1000Kitap bağlantısı https://1000kitap.com/ ile başlamalı.'`; `finishedAt < startedAt` → `'Bitiş tarihi başlangıçtan önce olamaz.'`; 10'dan fazla yazar → `'En fazla 10 yazar eklenebilir.'`. Başarılıysa metinler kırpılmış, boş yazarlar atılmış, ISBN normalize edilmiş döner.
- [ ] **Step 2: Koştur, kırmızı gör** — `npx vitest run --project unit tests/unit/books-*.test.ts` → modül yok hatası.
- [ ] **Step 3: Uygula.** `foldTr`: `toLocaleLowerCase('tr')`, `ı→i`, NFD + birleşik işaretleri sil. Sıralama `Intl.Collator('tr')`. Kelime eşleşmesi: sorgu `foldTr` + boşlukla bölünür, her kelime birleştirilmiş alan metninde geçmeli; ISBN için sorgudan tireler atılmış hali de denenir.
- [ ] **Step 4: Yeşil gör** — aynı komut → PASS; `npm test` tamamı yeşil.
- [ ] **Step 5: Commit** — `feat(kitaplar): kitap modeli, Türkçe arama, doğrulama`

---

### Task 2: Güvenlik kuralları (books, shelves, Storage kapakları)

**Files:**
- Modify: `firestore.rules`, `storage.rules`
- Test: `tests/rules/firestore.test.ts`, `tests/rules/storage.test.ts`

**Interfaces:**
- Produces: Kitap belgesi alanları Task 1 `Book` ile aynıdır, `id` hariç; tarih alanları Firestore `timestamp` ya da `null`. Raf belgesi `{ name: string(1..40), order: int, createdAt: timestamp }`.

- [ ] **Step 1: Kural testlerini yaz.** Yardımcı `validBook()` geçerli bir kitap döndürür (`createdAt`/`updatedAt` `serverTimestamp()`, `deletedAt: null`).
  - Sahip (doğrulanmış) kitap oluşturur, okur, alan günceller, `deletedAt` ile çöpe atar ve kalıcı siler; başka uid okuyamaz/yazamaz/listeleyemez; doğrulanmamış hesap erişemez.
  - Reddedilenler: bilinmeyen alan; boş veya 201 karakterlik `title`; `status: 'okundu'`; `authors` 11 öğe; `pageCount: 0`; `createdAt`'in güncellemede değişmesi; `updatedAt`'in `request.time` olmaması; `shelfIds` 21 öğe; `link1000kitap` 501 karakter.
  - Raflar: geçerli raf yazılır; boş ad ve 41 karakterlik ad reddedilir; başka uid erişemez.
  - Storage: sahip `users/{uid}/covers/b1/thumb.webp` (`image/webp`, 10 KB) yükler ve siler; `image/png` reddedilir; 250 KB thumb, 2 MB full reddedilir; başka uid yükleyemez; `users/{uid}/covers/b1/x.webp` (bilinmeyen ad) reddedilir.
- [ ] **Step 2: Kırmızı gör** — `npm run test:rules` → yeni testler FAIL (books yolu kapalı, storage sınırsız).
- [ ] **Step 3: Kuralları yaz.** `validBook(d)`: `keys().hasOnly([...18 alan])`, `hasAll(['title','authors','status','shelfIds','createdAt','updatedAt','deletedAt'])`, tip ve boyut kontrolleri (metinler ≤ 200/≤ 500/≤ 1000), `status in [...]`, `pageCount`/`currentPage` `null` ya da 1..20000 tam sayı, tarihler `null` ya da `timestamp`. `create`: `createdAt == request.time && updatedAt == request.time`; `update`: `createdAt` değişmez, `updatedAt == request.time`. Storage: `covers/{bookId}/{name}` ve `name in ['thumb.webp','full.webp']`, `request.resource.contentType == 'image/webp'`, boyut sınırları; okuma ve silme sahibine.
- [ ] **Step 4: Yeşil gör** — `npm run test:rules` → PASS.
- [ ] **Step 5: Commit** — `feat(kurallar): kitap, raf ve kapak kuralları`

---

### Task 3: Veri katmanı (depo, yazma, hesap silme)

**Files:**
- Create: `src/lib/books/convert.ts`, `src/lib/books/store.svelte.ts`, `src/lib/books/write.ts`, `src/lib/firebase/storage.ts`
- Modify: `src/lib/auth/session.svelte.ts` (girişte `watchLibrary`, çıkışta `stopLibrary`), `src/lib/data/account.ts` (books, shelves, Storage kapakları), `vite.config.ts` (CSP `img-src` emülatör 9199)
- Test: `tests/unit/books-convert.test.ts`, `tests/integration/books.test.ts`, `tests/integration/session.test.ts`

**Interfaces:**
- Consumes: Task 1 `Book`, `BookInput`, `statusPatch`, `isPurgeDue`; `getDb()`.
- Produces:
  ```ts
  // store.svelte.ts
  export const library: { books: Book[]; loaded: boolean };   // çöptekiler dahil, sıralamasız
  export function watchLibrary(uid: string): void;
  export function stopLibrary(): void;
  export function bookById(id: string): Book | undefined;
  // write.ts — hepsi uid alır; dönen söz yazma kuyruğa girince değil sunucu onaylayınca biter, arayüz beklemez
  export function newBookId(uid: string): string;
  export function createBook(uid: string, id: string, input: BookInput): Promise<void>;
  export function updateBook(uid: string, id: string, patch: Partial<BookInput>): Promise<void>;
  export function setStatus(uid: string, b: Book, next: BookStatus): Promise<void>;
  export function trashBook(uid: string, id: string): Promise<void>;
  export function restoreBook(uid: string, id: string): Promise<void>;
  export function deleteBookForever(uid: string, b: Book): Promise<void>; // kapak da silinir
  export function purgeTrash(uid: string, books: Book[], now: Date): Promise<number>;
  // storage.ts
  export function getStorageClient(): FirebaseStorage;
  ```

- [ ] **Step 1: Testleri yaz.**
  - `books-convert.test.ts`: Firestore `Timestamp` alanları `Date`'e, `null` `null`'a; eksik isteğe bağlı alanlar varsayılana (`''`, `[]`, `null`) çevrilir; `fromSnapshot` bekleyen `serverTimestamp` için `createdAt: null` verir.
  - `tests/integration/books.test.ts` (emülatör): oluştur → depoda görünür; `updateBook` yalnız verilen alanları değiştirir; **iki ayrı istemci** aynı kitapta biri `setStatus('read')`, diğeri `updateBook({currentPage: 50})` yapar → sonuçta ikisi de vardır; `trashBook` → `deletedAt` dolu, `restoreBook` → `null`; `purgeTrash` 31 gün önce çöpe atılmış kitabı siler, 2 gün önceki kalır ve dönüş `1`; hesap silme (`deleteAccount`) `books`, `shelves` ve `covers/` Storage nesnelerini siler.
  - `session.test.ts`: çıkıştan sonra `library.books` boş ve `loaded === false`.
- [ ] **Step 2: Kırmızı gör** — `npm test` ve `npm run test:rules`.
- [ ] **Step 3: Uygula.** Depo profil deposu desenini izler (`watching` koruması, çıkışta durdurma, dinleyici tembel import). Yazmalar `updatedAt: serverTimestamp()` ekler; `createBook` `setDoc`, diğerleri `updateDoc`. `deleteUserTree` alt koleksiyon listesine `books`, `shelves` eklenir; Storage `listAll('users/{uid}/covers')` ile kapaklar silinir (1.x `covers` Firestore koleksiyonuyla karıştırılmaz). Oturum girişte `watchLibrary`, çıkışta `stopLibrary` çağırır ve yükleme sonrası bir kez `purgeTrash` çalışır.
- [ ] **Step 4: Yeşil gör** — `npm test`, `npm run test:rules` → PASS.
- [ ] **Step 5: Commit** — `feat(kitaplar): veri katmanı, çöp temizliği, hesap silmede kitaplar`

---

### Task 4: Kitap listesi

**Files:**
- Modify: `src/routes/(app)/+page.svelte`
- Create: `src/lib/ui/BookRow.svelte`, `src/lib/ui/StatusDot.svelte`, `src/lib/ui/Cover.svelte`, `src/lib/ui/Chips.svelte`
- Create: `tests/e2e/books-helpers.ts`, `tests/e2e/books.spec.ts`

**Interfaces:**
- Consumes: `library`, `filterBooks`, `sortBooks`, `statusCounts`, `Masthead`.
- Produces: `Cover({ book, size: 'thumb' | 'full' })` — sırayla `coverThumbUrl/coverFullUrl`, `coverUrlExternal`, yoksa başlığın baş harfli renkli yer tutucusu; `loading="lazy"`, `decoding="async"`. `seedBooks(uid, n)` e2e yardımcısı (emülatör REST, kurallar atlanır).

Ekran (taslaktaki gibi): Masthead (sayaç = çöp hariç toplam) → arama alanı "Kitap, yazar veya ISBN ara" → filtre çipleri `Tümü N · Okuyorum N · Okunmadı N · Okundu N` → raf seçici (raf varsa) ve sıralama ("Son eklenen", "Ada göre", "Yazara göre") → satırlar: küçük kapak, başlık, yazar(lar), durum noktası + adı, okunuyorsa `· s. {currentPage}`. Satır detaya gider. Boş kitaplık: "Kitaplığın şimdilik boş" + "Kitap ekle" düğmesi. Sonuç yok: "Aramana uyan kitap yok." Arama, filtre ve sıralama `sessionStorage`'da tutulur (detaydan dönünce korunur). Uzun liste için satırlarda `content-visibility: auto; contain-intrinsic-size`.

- [ ] **Step 1: e2e testlerini yaz** (`requireEmulator`):
  - 3 kitap tohumlanır → sayaç "Toplam 3 kitap"; `kurk` araması yalnız "Kürk Mantolu Madonna"yı gösterir; "Okuyorum" çipi yalnız okunanları ve çipteki sayı doğru; "Ada göre" sıralamada `Çalıkuşu`, `Cevdet Bey`'den sonra gelir; satıra tıklayınca `/kitap/{id}` açılır; geri gelince arama korunur.
  - Boş kitaplıkta "Kitap ekle" düğmesi `/ekle`'ye gider.
  - **1.000 kitap** (masaüstü projesi): tohumla, sayfayı aç, bir kez yeniden yükle (önbellek sıcak); gezinmeden ilk satırın görünmesine kadar ≤ 1.500 ms; arama kutusuna yazınca sonuç listesi ≤ 150 ms içinde güncellenir (`performance.now` ile sayfa içinde ölçülür); sona kaydırınca son kitap görünür.
- [ ] **Step 2: Kırmızı gör** — `npm run test:e2e:emu -- tests/e2e/books.spec.ts`.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Yeşil gör** — aynı komut; `npm run bundle` ≤ 150 KB.
- [ ] **Step 5: Commit** — `feat(kitaplar): liste, arama, filtre, sıralama`

---

### Task 5: Kitap detayı ve okuma durumu

**Files:**
- Create: `src/routes/(app)/kitap/[id]/+page.svelte`, `src/lib/ui/StatusPicker.svelte`, `src/lib/ui/Toast.svelte`
- Test: `tests/e2e/books.spec.ts`

**Interfaces:**
- Consumes: `bookById`, `setStatus`, `updateBook`, `trashBook`, `restoreBook`, `Cover`.
- Produces: `StatusPicker({ value, onchange })` — üç `button` (`aria-pressed`), erişilebilir adları "Okunmadı", "Okuyorum", "Okundu"; `Toast` — `role="status"`, isteğe bağlı eylem düğmesi, 6 sn sonra kapanır.

Ekran: kapak (dönerek açılır), başlık, yazarlar, `yayınevi · N s.`, ISBN, StatusPicker ve seçili durumun adı; okunuyorsa "Kaldığın sayfa" sayı alanı (değişince `updateBook`), "Başladın: 28 Kasım" / "Bitirdin: …" tarihleri, raf çipleri, 1000Kitap bağlantısı (yeni sekmede, `rel="noopener"`). "Düzenle" ve "Çöpe at". Çöpe atınca listeye dönülür ve "Kitap çöpe atıldı · Geri al" toast'ı çıkar. Ödünç ve Notlar için taslaktaki gibi iki kart, içerik "Aşama 4'te geliyor" yerine kullanıcı dilinde "Yakında". Kitap bulunamazsa (silinmiş/yanlış adres) "Bu kitap bulunamadı" + listeye dön bağlantısı; depo yüklenmeden bu mesaj gösterilmez (iskelet).

- [ ] **Step 1: e2e testlerini yaz:** durum "Okuyorum" seçilir → sayfa yenilenince seçili kalır ve "Başladın" bugünün tarihini gösterir; "Kaldığın sayfa" 112 yazılır → listede "Okuyorum · s. 112"; "Çöpe at" → listede yok, sayaç bir azalır → "Geri al" → geri gelir; `/kitap/yok` → "Bu kitap bulunamadı".
- [ ] **Step 2: Kırmızı gör.**
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Yeşil gör.**
- [ ] **Step 5: Commit** — `feat(kitaplar): detay sayfası ve okuma durumu`

---

### Task 6: Ekleme ve düzenleme formu

**Files:**
- Create: `src/lib/ui/BookForm.svelte`, `src/routes/(app)/kitap/[id]/duzenle/+page.svelte`
- Modify: `src/routes/(app)/ekle/+page.svelte`
- Test: `tests/e2e/books.spec.ts`

**Interfaces:**
- Consumes: `validateBookInput`, `newBookId`, `createBook`, `updateBook`, shelves deposu (Task 9 öncesi boş liste döner).
- Produces: `BookForm({ initial?: BookInput, submitLabel, onsubmit(data: BookInput, coverFile: File | null) })`.

Alanlar: Kitap adı*, Yazarlar (virgülle ayrılır, çip olarak görünür), Yayınevi, ISBN, Sayfa sayısı, Durum (StatusPicker), Başlama / Bitiş tarihi (durum seçilince görünür), Raflar (çoklu seçim), 1000Kitap bağlantısı, Kapak (fotoğraf seç; Task 7). Hata mesajları alanın altında, ilk hatalı alana odak. Kaydet: ekle → yeni kitabın detayına; düzenle → detaya. Çevrimdışıyken de kaydeder (yazma kuyruğa girer, beklenmez).

- [ ] **Step 1: e2e testlerini yaz:** boş başlıkla kaydet → "Kitabın adını yaz." ve odak başlıkta; geçerli kitap eklenir → detay açılır, listede görünür, sayaç artar; düzenle'de başlık değişir → detay ve listede yeni başlık; **çevrimdışı** (`context.setOffline(true)`) ekleme → listede hemen görünür, çevrimiçine dönünce `readAsAdmin` ile sunucuda olduğu doğrulanır.
- [ ] **Step 2: Kırmızı gör.**
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Yeşil gör.**
- [ ] **Step 5: Commit** — `feat(kitaplar): ekleme ve düzenleme formu`

---

### Task 7: Kapak fotoğrafı (Storage)

**Files:**
- Create: `src/lib/books/image.ts`, `src/lib/books/covers.ts`, `tests/e2e/fixtures/kapak.jpg` (betikle üretilen 3000×4000 JPEG), `tests/e2e/fixtures/kapak.heic` (çözülemeyen örnek bayt dizisi)
- Modify: `src/lib/ui/BookForm.svelte`, `package.json` (`test:e2e:emu` storage emülatörünü de açar)
- Test: `tests/e2e/books.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  export function resizeToWebp(file: Blob, maxPx: number, quality: number): Promise<Blob>; // çözülemezse Error('unsupported-image')
  export function uploadCover(uid: string, bookId: string, file: File): Promise<void>; // thumb 160, full 800 → updateBook({coverPath, coverThumbUrl, coverFullUrl})
  export function deleteCover(uid: string, bookId: string): Promise<void>;          // nesne yoksa hata vermez
  ```

Kapak, kitap kaydedildikten sonra yüklenir; yükleme sürerken formdan çıkılabilir, detayda yer tutucu ve "Kapak yükleniyor…" görünür. Çevrimdışıyken kapak alanı devre dışı ve "Kapak eklemek için internet gerekiyor." yazar; kitap yine kaydedilir. Desteklenmeyen dosyada "Bu fotoğraf biçimi desteklenmiyor. JPEG veya PNG dene." `createImageBitmap` + `OffscreenCanvas` (yoksa `<canvas>`), EXIF yönü `imageOrientation: 'from-image'`.

- [ ] **Step 1: e2e testlerini yaz:** 3000×4000 JPEG seçilir → detayda kapak görünür; Storage emülatöründe `thumb.webp` ≤ 200 KB ve `full.webp` ≤ 1,5 MB, `contentType` `image/webp`; HEIC dosyası → mesaj, kitap kaydı yine oluşur; çevrimdışı form → kapak alanı devre dışı ve mesaj görünür; kalıcı silmede (Task 8) kapak nesneleri silinir.
- [ ] **Step 2: Kırmızı gör.**
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Yeşil gör.**
- [ ] **Step 5: Commit** — `feat(kitaplar): kapak fotoğrafı yükleme`

---

### Task 8: Çöp kutusu

**Files:**
- Create: `src/routes/(app)/cop/+page.svelte`
- Modify: `src/routes/(app)/profil/+page.svelte` ("Çöp kutusu · N" bağlantısı), liste sayfası (çöpte kitap varsa alt kısımda küçük "Çöp kutusu (N)" bağlantısı)
- Test: `tests/e2e/books.spec.ts`

Ekran: çöptekiler, her satırda "N gün sonra silinecek", "Geri al" ve "Kalıcı sil"; üstte "Çöpü boşalt". Kalıcı silme ve boşaltma onay ister ("Bu işlem geri alınamaz."). Çöp boşsa "Çöp kutusu boş."

- [ ] **Step 1: e2e testlerini yaz:** çöpe atılan kitap çöpte "30 gün sonra silinecek" ile görünür; "Geri al" → listede; "Kalıcı sil" + onay → çöpte de yok, sunucuda belge yok; "Çöpü boşalt" hepsini siler; 31 gün önce çöpe atılmış tohum kitap uygulama açılınca kendiliğinden silinir.
- [ ] **Step 2: Kırmızı gör.**
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Yeşil gör.**
- [ ] **Step 5: Commit** — `feat(kitaplar): çöp kutusu`

---

### Task 9: Raflar

**Files:**
- Create: `src/lib/books/shelves.ts`, `src/routes/(app)/raflar/+page.svelte`
- Modify: `src/lib/ui/AppShell.svelte` (masaüstü yan menüye "Raflar"), profil sayfası ("Raflar" bağlantısı, mobil için), liste (raf seçici), `BookForm` (raf seçimi), detay (raf çipleri)
- Test: `tests/unit/shelves.test.ts` (sıralama mantığı), `tests/e2e/books.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  export const shelves: { list: Shelf[]; loaded: boolean };   // order'a göre sıralı
  export interface Shelf { id: string; name: string; order: number }
  export function watchShelves(uid: string): void; export function stopShelves(): void;
  export function createShelf(uid: string, name: string): Promise<void>;
  export function renameShelf(uid: string, id: string, name: string): Promise<void>;
  export function moveShelf(uid: string, list: Shelf[], id: string, dir: -1 | 1): Promise<void>; // iki rafın order'ını takas eder (tek batch)
  export function deleteShelf(uid: string, id: string, books: Book[]): Promise<void>;           // raftaki kitaplardan shelfId çıkarılır (batch)
  export function nextOrder(list: Shelf[]): number;   // saf
  ```

- [ ] **Step 1: Testleri yaz:** `nextOrder([])===0`, `nextOrder` en büyük + 1; e2e: "Roman" rafı oluşturulur, kitap formdan rafa eklenir, listede raf seçilince yalnız o kitap görünür, raf adı değiştirilince detayda yeni ad görünür, raf silinince kitap kalır ama raf çipi kaybolur; boş ad → "Rafın adını yaz."
- [ ] **Step 2: Kırmızı gör.**
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Yeşil gör.**
- [ ] **Step 5: Commit** — `feat(kitaplar): raflar`

---

### Task 10: Aşama sonu doğrulama

- [ ] **Step 1:** `npm run lint`, `npm run check`, `npm test`, `npm run build && npm run bundle` (≤ 150 KB), `npm run test:rules`, `npm run test:e2e:emu` — hepsi yeşil; emülatörlü takımlar üst üste iki kez koşulur (kararsız test kalmasın).
- [ ] **Step 2:** Tarayıcı panelinde emülatörle uygulama açılır, deneme hesabına 20 örnek kitap eklenir (`scripts/seed-emulator.mjs` `--books 20` seçeneği), kullanıcıya gösterilir.
- [ ] **Step 3:** Commit — `test: Aşama 2 doğrulaması`
