# Kitaplığım 2.0 — Aşama 4: Notlar ve Ödünç · Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uygulama spec'in ikinci ve üçüncü sorusunu yanıtlar: "Bu kitap hakkında ne düşünmüştüm?" (kitap başına notlar, sayfa, fotoğraf; bütün notlarda arama) ve "Hangi kitabım kimde, ne zamandan beri?" (ödünç verme, önceki kişiler önerilir, isteğe bağlı iade tarihi, gecikme rozeti, kişi ve kitap geçmişi, tek dokunuşla "geri geldi").

**Architecture:** Notlar, ödünçler ve kişiler `users/{uid}` altında üç düz koleksiyondur; her biri tek `onSnapshot` dinleyicisiyle kalıcı önbellekten okunur ve rune deposunda tutulur (kitaplar gibi). Saf mantık (sıralama, arama, gecikme, kişi önerisi) Firebase'siz modüllerdedir. Not fotoğrafları kapaklar gibi telefonda küçültülür, `users/{uid}/notes/{noteId}/{photoId}.webp` yoluna yüklenir.

**Tech Stack:** Aşama 3 ile aynı.

**Spec:** `docs/plan/2026-12-06-yeniden-tasarim.md` (§1 sorular 2–3, §5 veri modeli, §7 telefon yerleşimi "Ödünçte" çipi, §8 notlar ve ödünç, §10 Aşama 4).

**Önceki aşamalar:** Kitap deposu (`library`, `watchLibrary`), raf deposu deseni (`shelves.svelte.ts`: `$state.raw` liste + `loaded`, `watchX`/`stopX`, oturumda başlatılır/durdurulur), `image.ts` (`decodeImage`, `resizeImage`), `covers.ts` deseni, `ConfirmDialog`, `Toast`, `foldTr`, e2e yardımcıları (`seedBooks`, REST ile tohumlama).

## Global Constraints

- Aşama 1–3 kısıtları geçerli (Türkçe, ≥ 12 px, ≥ 44 px dokunma, AA kontrast, ilk yük JS ≤ 150 KB gzip, Firestore/Storage yalnız dinamik import, 1.x yolları salt-okunur, push/deploy yok).
- Veri modeli (spec §5): not `text, page, photoPaths[], createdAt, updatedAt`; ödünç `bookId, personId, lentAt, dueAt?, returnedAt?, note`; kişi `name`.
- Storage: `users/{uid}/notes/{noteId}/{photoId}.webp` (yedek `.jpg`), ≤ 1,5 MB; yalnız sahibi.
- Kurallar: sahibine ve doğrulanmış e-postaya; alanlar tip ve uzunlukla doğrulanır; `updatedAt` sunucu zamanı; `createdAt` değişmez.
- Hesap silme yeni koleksiyonları ve not fotoğraflarını da siler.

## Review Focus

1. **Kitap çöpe atılır / kalıcı silinir**: notları ve ödünç geçmişi kaybolmaz ama çöpteki kitabın notu "Notlar" aramasında görünmez; kalıcı silinen kitabın notları ve not fotoğrafları da silinir. → Task 3 entegrasyon, Task 4 e2e.
2. **Aynı kitap ikinci kez ödünç verilmek istenir** (zaten ödünçteyken): engellenir, önce "Geri geldi" istenir. → Task 1 `activeLoanFor`, Task 5 e2e.
3. **Kişi adı büyük/küçük harf ya da Türkçe karakter farkıyla yazılır** ("ahmet", "Ahmet ", "AHMET"): yeni kişi açılmaz, mevcut önerilir/kullanılır. → Task 1 `findPerson` testleri.
4. **İade tarihi bugün** → gecikmiş sayılmaz; yarın gecikmiş; iade edilen hiç gecikmiş sayılmaz; saat dilimi kayması yok (yerel gün). → Task 1 `isOverdue`.
5. **Çevrimdışı not/ödünç** yazılır, bağlantı gelince gider; fotoğraf çevrimdışı seçilemez, not yine kaydedilir. → Task 4 e2e.

---

## Dosya Yapısı

```
src/lib/notes/logic.ts        Note tipi, sortNotes, searchNotes, noteInputError (saf)
src/lib/loans/logic.ts        Loan, Person tipleri; activeLoanFor, isOverdue, daysSince, findPerson,
                              suggestPeople, loansOfPerson, loansOfBook, personNameError (saf)
src/lib/notes/store.svelte.ts notes deposu, watchNotes/stopNotes, createNote/updateNote/deleteNote
src/lib/notes/photos.ts       uploadNotePhoto, deleteNotePhotos
src/lib/loans/store.svelte.ts loans + people depoları, watchLoans/stopLoans, lendBook, returnLoan
src/lib/ui/NoteForm.svelte, NoteCard.svelte, LoanCard.svelte
src/routes/(app)/kitap/[id]/not/+page.svelte             yeni not
src/routes/(app)/kitap/[id]/not/[noteId]/+page.svelte    not düzenle
src/routes/(app)/kitap/[id]/odunc/+page.svelte           ödünç ver
src/routes/(app)/notlar/+page.svelte                     bütün notlar + arama
src/routes/(app)/odunc/+page.svelte                      ödünçteki kitaplar, kişiler, geçmiş
src/routes/(app)/odunc/kisi/[id]/+page.svelte            kişi geçmişi
firestore.rules, storage.rules, src/lib/data/account.ts
```

**Spec sapması (Ruling):** notlar spec'teki `users/{uid}/books/{bookId}/notes/{noteId}` yerine düz `users/{uid}/notes/{noteId}` (`bookId` alanıyla) — "tüm notlarda arama" tek dinleyiciyle yapılır (koleksiyon grubu sorgusu ve iç içe hesap silme gerekmez), Storage yolu spec'tekiyle aynıdır.

---

### Task 1: Saf mantık

**Files:** Create `src/lib/notes/logic.ts`, `src/lib/loans/logic.ts`, `tests/unit/notes-logic.test.ts`, `tests/unit/loans-logic.test.ts`

**Interfaces — Produces:**
- `interface Note { id; bookId: string; text: string; page: number | null; photoPaths: string[]; photoUrls: string[]; createdAt: Date | null; updatedAt: Date | null }`
- `sortNotes(notes): Note[]` — sayfası olanlar sayfaya göre artan, sonra sayfasızlar yeniden eskiye.
- `searchNotes(notes, books: Book[], query): { note: Note; book: Book }[]` — çöpte olmayan kitapların notları; sorgu not metninde, kitap adında ya da yazarda (`foldTr`, bütün sözcükler); boş sorguda hepsi, yeniden eskiye.
- `noteInputError(text, page, pageCount): { text?: string; page?: string }` — metin boş ve fotoğraf yoksa "Notu yaz ya da fotoğraf ekle."; metin > 5.000 "Not en fazla 5.000 karakter olabilir."; sayfa 1..20.000 ve `pageCount` varsa ≤ `pageCount` ("Sayfa, kitabın sayfa sayısından büyük olamaz.").
- `interface Person { id; name: string; createdAt: Date | null }`, `interface Loan { id; bookId; personId; lentAt: Date; dueAt: Date | null; returnedAt: Date | null; note: string; createdAt; updatedAt }`
- `activeLoanFor(loans, bookId): Loan | null` (iade edilmemiş).
- `isOverdue(loan, now): boolean` — iade edilmemiş, `dueAt` var, yerel gün olarak `dueAt` < bugün.
- `daysSince(d, now): number` — yerel gün farkı.
- `findPerson(people, name): Person | null` — `foldTr(trim)` eşitliği.
- `suggestPeople(people, loans, query): Person[]` — sorgu öneki eşleşen, en son ödünç verilen önce, en çok 6.
- `personNameError(name)`: boş → "Kime verdiğini yaz."; > 60 → "Ad en fazla 60 karakter olabilir.".
- `loansOfPerson(loans, personId)`, `loansOfBook(loans, bookId)`: yeniden eskiye `lentAt`.

- [ ] **Step 1:** Testler (Review Focus 2, 3, 4 dahil: "ahmet"/"AHMET "/"Ahmet" aynı kişi; "ışık"/"IŞIK"; dueAt bugün → gecikmemiş, dün → gecikmiş, iade edilmiş → gecikmemiş; ikinci aktif ödünç `activeLoanFor` ile yakalanır; arama çöpteki kitabın notunu döndürmez).
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Uygula. **Step 4:** `npm test` → PASS. **Step 5:** Commit `feat(notlar-odunc): saf mantık`.

### Task 2: Kurallar ve hesap silme

**Files:** Modify `firestore.rules`, `storage.rules`, `src/lib/data/account.ts`, `tests/rules/firestore.test.ts`, `tests/rules/storage.test.ts`, `tests/integration/*` (hesap silme)

- `notes/{noteId}`: alanlar `bookId` (1..128), `text` (≤ 5.000), `page` (null ya da 1..20.000 tamsayı), `photoPaths` (liste ≤ 6), `photoUrls` (liste ≤ 6), `createdAt`, `updatedAt` (`== request.time`). Silme serbest (sahibi).
- `loans/{loanId}`: `bookId`, `personId` (1..128), `lentAt` (timestamp), `dueAt`/`returnedAt` (null ya da timestamp), `note` (≤ 500), `createdAt`, `updatedAt`. Silme serbest (sahibi).
- `people/{personId}`: `name` (1..60), `createdAt`, `updatedAt`.
- Storage `users/{uid}/notes/{noteId}/{name}`: ad `^[A-Za-z0-9_-]{1,40}[.](webp|jpg)$`, tür eşleşir, ≤ 1,5 MB; silme sahibi.
- `deleteUserTree`: Storage'da `users/{uid}/covers` ve `users/{uid}/notes` silinir; `SUBCOLLECTIONS`'a `notes`, `loans`, `people`.

- [ ] **Step 1:** Kural testleri: sahibi yazar/okur, başkası ve doğrulanmamış erişemez, şemaya uymayan (uzun metin, sayfa 0, bilinmeyen alan, `updatedAt` istemci zamanı) reddedilir; Storage not fotoğrafı türü/boyutu; hesap silme entegrasyonu notlar/ödünçler/kişiler ve not fotoğraflarını da siler.
- [ ] **Step 2:** `npm run test:rules` → FAIL. **Step 3:** Uygula. **Step 4:** PASS. **Step 5:** Commit `feat(notlar-odunc): kurallar`.

### Task 3: Depolar ve yazmalar

**Files:** Create `src/lib/notes/store.svelte.ts`, `src/lib/notes/photos.ts`, `src/lib/loans/store.svelte.ts`, `src/lib/notes/convert.ts`, `src/lib/loans/convert.ts`; Modify `src/lib/auth/session.svelte.ts`, `src/lib/books/write.ts`; Test `tests/integration/notes-loans.test.ts`, `tests/unit/notes-convert.test.ts`

**Interfaces — Produces:**
- `notes` deposu (`list`, `loaded`), `watchNotes(uid)`, `stopNotes()`; `createNote(uid, id, {bookId, text, page})`, `updateNote(uid, id, patch)`, `deleteNote(uid, note)` (fotoğrafları da siler), `newNoteId(uid)`.
- `uploadNotePhoto(uid, noteId, file): Promise<{ path; url }>` — 1600 px, q 0.82, ≤ 1,5 MB; WebP ya da JPEG; ardından `arrayUnion` ile `photoPaths`/`photoUrls`.
- `loans` deposu (`list`, `loaded`), `people` deposu; `watchLoans(uid)`, `stopLoans()`.
- `lendBook(uid, { bookId, name, lentAt, dueAt, note }): Promise<string>` — `findPerson` yoksa kişi belgesi açar (aynı toplu yazmada).
- `returnLoan(uid, loanId, when)`.
- `deleteBookForever` kitabın notlarını (ve fotoğraflarını) da siler; ödünç geçmişi kalır (kitap adı bulunamazsa "Silinmiş kitap").
- Oturum: giriş yapınca `watchNotes`, `watchLoans`; çıkış/hesap silmede `stop*`.

- [ ] **Step 1:** Birim (convert: Timestamp → Date, eksik alan varsayılanları) ve entegrasyon (lendBook kişi açar ve var olanı kullanır; returnLoan; kalıcı kitap silme notları siler).
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS. **Step 5:** Commit `feat(notlar-odunc): depolar ve yazmalar`.

### Task 4: Notlar arayüzü

**Files:** Create `NoteForm.svelte`, `NoteCard.svelte`, rotalar `kitap/[id]/not`, `kitap/[id]/not/[noteId]`; Modify `kitap/[id]/+page.svelte` (Notlar kartı), `notlar/+page.svelte`; Test `tests/e2e/notes.spec.ts`

**Davranış:**
- Detayda "Notlar" kartı: notlar `sortNotes` sırasıyla (sayfa rozeti "s. 45", metnin ilk 3 satırı, fotoğraf küçük resimleri), "Not ekle" bağlantısı; not yoksa "Henüz not yok.".
- Not formu: "Not" (çok satırlı), "Sayfa", "Fotoğraf ekle" (en çok 6, çevrimdışı pasif "Fotoğraf eklemek için internet gerekiyor."), "Kaydet"; düzenlemede "Notu sil" (onaylı).
- `/notlar`: "Notlarda ara" alanı, sonuçlar kitap adı + sayfa + alıntı, kitabın detayına bağlantı; boşsa "Henüz not yok." / "Aramana uyan not yok."
- Kaydet beklemeden detaya döner (çevrimdışı kuyruk).

- [ ] **Step 1: e2e:** not ekle (metin + sayfa) → detayda görünür; fotoğraflı not (Storage'da `users/{uid}/notes/{id}/…webp`); düzenle ve sil; `/notlar` araması Türkçe duyarsız ("ISIK" → "ışık"); çöpteki kitabın notu aramada yok; çevrimdışı not ekleme.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS. **Step 5:** Commit `feat(notlar): notlar arayüzü`.

### Task 5: Ödünç arayüzü

**Files:** Create `LoanCard.svelte`, rotalar `kitap/[id]/odunc`, `odunc/kisi/[id]`; Modify `kitap/[id]/+page.svelte` (Ödünç kartı), `odunc/+page.svelte`, `(app)/+page.svelte` (Ödünçte çipi), `BookRow.svelte` (ödünç işareti); Test `tests/e2e/loans.spec.ts`

**Davranış:**
- Detayda "Ödünç" kartı: ödünçteyse "{ad} · {N} gündür" (+ "Gecikti" rozeti, iade tarihi), "Geri geldi" düğmesi; değilse "Ödünç ver" bağlantısı. Altında bu kitabın geçmişi ("Ahmet · 3 Mart – 20 Mart").
- Ödünç ver formu: "Kime" (önceki kişiler öneri listesi olarak, dokununca seçilir), "Verdiğin gün" (bugün), "İade tarihi (isteğe bağlı)", "Not"; kitap zaten ödünçteyse form yerine "Bu kitap şu an {ad}'de." ve "Geri geldi".
- `/odunc`: "Ödünçteki kitaplar" (gecikenler önce, rozetle, her satırda "Geri geldi"), "Kişiler" (her kişi: şu an kaç kitap, bağlantı kişi sayfasına), "Geçmiş" (son 20 iade).
- Kişi sayfası: kişinin adı, şu an elindekiler, geçmiş.
- Kitap listesinde "Ödünçte" çipi (sayıyla) ve satırda "Ödünçte · {ad}" yazısı.

- [ ] **Step 1: e2e:** ödünç ver (yeni kişi) → detayda ve listede "Ödünçte"; gecikmiş ödünç (tohumlanmış `dueAt` dün) rozeti; "Geri geldi" → geçmişe düşer; ikinci ödünçte önceki kişi önerilir ve "ahmet" yazınca yeni kişi açılmaz; kişi sayfası geçmişi; zaten ödünçteki kitap için form engeli.
- [ ] **Step 2:** FAIL. **Step 3:** Uygula. **Step 4:** PASS. **Step 5:** Commit `feat(odunc): ödünç arayüzü`.

### Task 6: Aşama 4 doğrulaması

- [ ] **Step 1:** Bütün takımlar yeşil, emülatörlü takımlar üst üste iki kez; paket ≤ 150 KB.
- [ ] **Step 2:** Commit `test: Aşama 4 doğrulaması`.
