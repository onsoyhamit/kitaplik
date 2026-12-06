# Kitaplığım 2.0 — Aşama 1: İskelet ve Giriş · Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Boş ama kurulabilir, çevrimdışı açılan bir SvelteKit PWA. Google veya e-posta/şifreyle giriş yapılabilir, yalnızca sahibinin erişebildiği bir profil belgesi oluşturulur ve sonraki aşamaların üzerine kurulacağı uygulama kabuğu hazır olur.

**Architecture:** SvelteKit; `adapter-static` ile tek sayfa uygulama (SSR kapalı, `index.html` fallback). Firebase (Auth, Firestore kalıcı önbellek, App Check) `src/lib/firebase/` altında tembel başlatılır. Oturum durumu tek bir Svelte 5 rune deposunda (`session`) tutulur. Yönlendirme koruması kök layout'tadır. Güvenlik kuralları emülatörde test edilir.

**Tech Stack:** TypeScript (strict), Svelte 5, SvelteKit 2, Vite, `@vite-pwa/sveltekit`, Firebase JS SDK (modüler, kurulum anındaki güncel ana sürüm, ≥ 11), Vitest, `@firebase/rules-unit-testing`, Playwright, Firebase Emulator Suite, GitHub Actions.

**Spec:** `docs/plan/2026-12-06-yeniden-tasarim.md`

**Önkoşul (Aşama 0, kod değil):** Telefon ve masaüstü için giriş ekranı, kitap listesi ve kitap detayı taslakları kullanıcıya gösterilip onaylanmış olmalı. Task 2'deki renk ve tipografi değerleri taslakta değişirse buradaki değerler güncellenir.

**Kullanıcının elle yapacağı Firebase konsol adımları** (ajan konsol ayarlarını değiştirmez; başlamadan önce kullanıcıya listelenir):
1. Authentication → Sign-in method → **Google** etkinleştirilir.
2. Authentication → Settings → Authorized domains: `localhost`, `kitapligim55.web.app`, önizleme kanalı alan adları.
3. Storage etkinleştirilir (Aşama 2'de kullanılacak; şimdiden açılması kural deploy'unu kolaylaştırır).

## Global Constraints

- Arayüzdeki tüm metinler **Türkçe**; kod tanımlayıcıları İngilizce.
- Node.js ≥ 20; paket yöneticisi `npm`.
- Kod dalı: `v2`. 1.x dosyaları bu dalda silinir; `main` Aşama 6'ya kadar canlı 1.x'i yayınlamaya devam eder. Yeni CI `v2`'de yalnızca **önizleme kanalına** deploy eder, canlıya asla.
- Firebase projesi: `kitapligim55` (yeniden kullanılır).
- **1.x verisi silinmez ve değiştirilmez:** `users/{uid}/library/*`, `users/{uid}/covers/*`, `users/{uid}/notePhotos/*` için yeni kurallar yalnızca sahibine okuma izni verir; yazma ve silme kapalı. 2.0 kodu bu yollara yazmaz. Tek istisna, kullanıcının açık onayıyla kendi hesabını silmesi (Task 8). 1.x Auth hesapları korunur.
- Veri yolu: her kullanıcı verisi `users/{uid}/…` altında; okuma ve yazma yalnızca `request.auth.uid == uid` **ve** `email_verified == true`.
- Şifre kuralı: en az 8 karakter, en az bir harf ve bir rakam.
- Yazı ölçeği (px): `12 · 14 · 16 · 18 · 22 · 28 · 36`; **12 px altında yazı yok**. Dokunma hedefi ≥ 44 px.
- Metin/zemin kontrastı **≥ 4,5:1** (WCAG AA).
- Fontlar: Fraunces (başlık), DM Sans (gövde); yerelde WOFF2, latin + latin-ext alt kümesi. Harici font isteği yok.
- Performans bütçesi: ilk yükte JS **≤ 150 KB gzip**.
- Köşe yarıçapı ölçeği: `6px`, `12px`. Animasyonlar 1.x'teki gibi korunur (daktilo başlık, sayaç, sırayla belirme, satır kayması, kapak dönüşü); animasyonlar veri yüklenmesini beklemez; `prefers-reduced-motion` açıkken kapanır. Ayrıntı: spec §7.
- Okuma durumu renkleri (tokenlar `--st-no`, `--st-wip`, `--st-ok`, `--on-st`): açık `#B3412F / #995C0C / #2E7D4F / #FFFFFF`, koyu (Mürekkep) `#F08C7E / #F2C46B / #7FD49B / #0F1A2B`. Gecikme uyarısı (`--warn / --warn-bg`): açık `#9A4A1E / #F6E3D3`, koyu `#F4A27E / #3A2530`.
- App Check ilk çizimi bekletmez.

## Review Focus

1. **iOS'ta ana ekrana eklenmiş (standalone) PWA'da Google girişi:** açılır pencere (popup) engellenir; standalone modda yönlendirmeli (redirect) giriş kullanılmalı ve geri dönüşte oturum açık gelmeli. → Task 5'te `pickGoogleMethod` testi.
2. **E-postasını doğrulamamış kullanıcı:** uygulama sayfalarına giremez, `/dogrula`'da kalır; doğrulamayı başka bir sekmede yapınca sekmeye dönüldüğünde içeri alınır. → Task 6 e2e.
3. **Çevrimdışı açılış, daha önce giriş yapılmış:** giriş ekranı değil, uygulama kabuğu görünür. → Task 7 e2e.
4. **Aynı e-postayla önce şifre, sonra Google:** anlaşılır Türkçe mesaj veya otomatik birleşme; çökme ya da İngilizce hata yok. → Task 5 `authErrorMessage` testi (`auth/account-exists-with-different-credential`).
5. **1.x kullanıcısı 2.0'a giriş yapar:** `users/{uid}` belgesi eski biçimde (`{uid, createdAt}`) zaten vardır. Eski alanlar korunarak eksik alanlar eklenmeli; uygulama çökmemeli, eski veri değişmemeli. → Task 4 kural testi + Task 5 `ensureProfile` entegrasyon testi.
6. **Ortak cihazda çıkış:** çıkışta yerel Firestore önbelleği silinir; bir sonraki kullanıcı önceki verileri görmez. → Task 5 `signOutAndClear` testi.

---

## Dosya Yapısı

```
package.json, svelte.config.js, vite.config.ts, tsconfig.json, playwright.config.ts
firebase.json, .firebaserc, firestore.rules, storage.rules, firestore.indexes.json
.env.example                       PUBLIC_FIREBASE_* değişkenleri
static/fonts/*.woff2, static/icons/*  (1.x ikonları buraya taşınır)
src/app.html                       font preload, theme-color, kök data-theme
src/lib/styles/tokens.css          renk, tipografi, boşluk, yarıçap değişkenleri
src/lib/styles/base.css            reset + temel öğeler
src/lib/design/themes.ts           tema renkleri (TS kaynak) + kontrast hesabı
src/lib/firebase/config.ts         env'den yapılandırma
src/lib/firebase/app.ts            getApp/getAuthClient/getDb + emülatör bağlantısı + App Check
src/lib/auth/errors.ts             authErrorMessage
src/lib/auth/password.ts           validatePassword
src/lib/auth/session.svelte.ts     oturum deposu + giriş/çıkış işlemleri
src/lib/data/profile.ts            ensureProfile
src/lib/ui/AppShell.svelte         alt sekme çubuğu (mobil) / yan menü (≥1024px)
src/lib/ui/Button.svelte, TextField.svelte, PasswordField.svelte
src/routes/+layout.ts              ssr=false, prerender=false
src/routes/+layout.svelte          oturum başlatma + yönlendirme koruması
src/routes/giris/+page.svelte, kayit/, sifre-sifirla/, dogrula/
src/routes/(app)/+layout.svelte    AppShell
src/routes/(app)/+page.svelte      "Kitaplar" yer tutucu (Aşama 2)
src/routes/(app)/profil/+page.svelte  ad, tema, çıkış, hesap silme
tests/unit/*.test.ts, tests/rules/*.test.ts, tests/e2e/*.spec.ts
scripts/check-bundle.mjs
.github/workflows/ci.yml
```

---

### Task 1: Proje iskeleti, test altyapısı ve 1.x temizliği

**Files:**
- Delete: 1.x dosyalarının tamamı (`index.html`, `sw.js`, `vendor/`, `tools/`, `manifest.webmanifest`, `.github/workflows/firebase-hosting-*.yml`, `firestore.rules`, `firebase.json`). `docs/` ve ikonlar korunur; ikonlar `static/icons/`'a taşınır.
- Create: `package.json`, `svelte.config.js`, `vite.config.ts`, `tsconfig.json`, `playwright.config.ts`, `src/app.html`, `src/routes/+layout.ts`, `src/routes/+page.svelte` (geçici), `tests/unit/smoke.test.ts`, `tests/e2e/smoke.spec.ts`, `.env.example`, `README.md` (geliştirici kurulumu kısa)

**Interfaces:**
- Produces: npm betikleri `dev`, `build`, `preview`, `check` (svelte-check), `lint`, `test` (vitest), `test:rules`, `test:e2e`, `emulators`.

- [ ] **Step 1:** `git switch -c v2` (yerel `main` güncel olmalı).
- [ ] **Step 2:** 1.x dosyalarını sil, ikonları `static/icons/` altına taşı.
- [ ] **Step 3:** SvelteKit iskeletini kur (TypeScript strict, ESLint, Prettier, Vitest, Playwright). `adapter-static` ile `fallback: 'index.html'`. `+layout.ts`: `export const ssr = false; export const prerender = false;`. `app.html`: `<html lang="tr">`.
- [ ] **Step 4: Testleri yaz**

```ts
// tests/unit/smoke.test.ts
test('test altyapısı çalışıyor', () => expect(1 + 1).toBe(2));
// tests/e2e/smoke.spec.ts
test('uygulama açılıyor', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Kitaplığım');
});
```

- [ ] **Step 5:** `npm run check && npm test && npm run build && npm run test:e2e` → hepsi geçer. Playwright projeleri: `mobile` (Pixel 7) ve `desktop` (1280×800).
- [ ] **Step 6:** Commit: `chore: v2 iskeleti, 1.x dosyaları kaldırıldı`

### Task 2: Tasarım tokenları, fontlar ve kontrast testi

**Files:**
- Create: `src/lib/design/themes.ts`, `src/lib/styles/tokens.css`, `src/lib/styles/base.css`, `static/fonts/` (Fraunces 600, DM Sans 400/500/600; latin + latin-ext WOFF2), `tests/unit/themes.test.ts`
- Modify: `src/app.html` (font `preload`, `data-theme`), `src/routes/+layout.svelte` (CSS importları)

**Interfaces:**
- Produces:
  - `type ThemeName = 'light' | 'dark'`
  - `type ThemeColors = { bg, surface, text, muted, accent, onAccent, border: string }`
  - `const THEMES: Record<ThemeName, ThemeColors>`
  - `function contrastRatio(fg: string, bg: string): number` (WCAG göreli parlaklık)
  - CSS değişkenleri: `--bg --surface --text --muted --accent --on-accent --border --st-no --st-wip --st-ok --on-st`, `--fs-12 … --fs-36`, `--r-sm: 6px`, `--r-lg: 12px`, `--e: cubic-bezier(.22,.8,.24,1)`
  - `ThemeColors`'a `stNo, stWip, stOk, onSt` alanları eklenir; kontrast testi bunlar için `contrastRatio(st*, bg) >= 3` ve `contrastRatio(onSt, st*) >= 3` kontrol eder.
  - `src/lib/ui/motion.ts`: `typewriter(node, text)` ve `countUp(node, n)` Svelte action'ları (1.x davranışı: harf başına 26–44 ms, sayaç 750 ms ease-out-cubic), `reducedMotion()` yardımcı; `tokens.css`'te `in`, `rowIn`, `coverIn`, `blink` keyframe'leri.
  - Tema seçimi: `<html data-theme="light|dark">`; "sistem" seçeneği `prefers-color-scheme` ile çözülür (Task 8).

Başlangıç değerleri (Aşama 0 taslağı değiştirirse güncellenir):

| | bg | surface | text | muted | accent | onAccent | border |
|---|---|---|---|---|---|---|---|
| light | `#F7F3EC` | `#EFE8DC` | `#2A2420` | `#5E544B` | `#2F6D78` | `#FFFFFF` | `#D9CFBF` |
| dark ("Mürekkep") | `#0F1A2B` | `#172540` | `#EDE6D6` | `#A9B3C6` | `#8FD0E0` | `#0F1A2B` | `#2B3B5C` |

Koyu temada alt sekme çubuğu `surface` renginde, seçili filtre çipi `accent` zeminli olur (açık temada seçili çip `text` zeminli).

- [ ] **Step 1: Başarısız testi yaz**

```ts
for (const [name, t] of Object.entries(THEMES)) {
  test(`${name}: metin renkleri AA geçer`, () => {
    for (const fg of [t.text, t.muted, t.accent])
      for (const bg of [t.bg, t.surface]) expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(t.onAccent, t.accent)).toBeGreaterThanOrEqual(4.5);
  });
}
test('contrastRatio siyah/beyaz = 21', () => expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1));
test('tokens.css 12px altında yazı boyutu tanımlamaz', () => {
  const css = readFileSync('src/lib/styles/tokens.css', 'utf8');
  const sizes = [...css.matchAll(/--fs-(\d+):/g)].map(m => +m[1]);
  expect(Math.min(...sizes)).toBe(12);
});
```

- [ ] **Step 2:** `npx vitest run tests/unit/themes.test.ts` → FAIL (modül yok).
- [ ] **Step 3:** `themes.ts` ve `tokens.css`'i yaz. `tokens.css`'teki renkler `THEMES` ile birebir aynı olmalı. Tek kaynak `themes.ts`; CSS elle senkron tutulur ve test (ek assertion) iki dosyadaki hex değerlerini karşılaştırır.
- [ ] **Step 4:** Test → PASS. `npm run build` sonrası ağ sekmesinde `fonts.googleapis.com` isteği olmadığını Playwright ile doğrula: `expect(requests.some(u => u.includes('googleapis.com/css'))).toBe(false)`.
- [ ] **Step 5:** Commit: `feat: tasarım tokenları, yerel fontlar, kontrast testi`

### Task 3: Firebase istemcisi ve emülatör

**Files:**
- Create: `src/lib/firebase/config.ts`, `src/lib/firebase/app.ts`, `firebase.json`, `.firebaserc`, `firestore.indexes.json`, `tests/unit/firebase-config.test.ts`

**Interfaces:**
- Produces:
  - `function readFirebaseConfig(env: Record<string, string | undefined>): FirebaseOptions` (eksik değişkende hangi anahtarın eksik olduğunu söyleyen `Error` fırlatır)
  - `function getAuthClient(): Auth`, `function getDb(): Firestore`. İkisi de ilk çağrıda başlatır (singleton). Firestore `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` ile başlatılır.
  - `function startAppCheck(): void`. İlk çizimden sonra `requestIdleCallback` (yoksa `setTimeout(…, 0)`) içinde reCAPTCHA Enterprise ile başlatılır. `PUBLIC_USE_EMULATORS === 'true'` ise çalışmaz.
  - `PUBLIC_USE_EMULATORS=true` iken Auth `localhost:9099`'a, Firestore `localhost:8080`'e bağlanır.
- `firebase.json`: hosting `site: kitapligim55`, `public: build`, SPA rewrite `** → /index.html`; `sw.js`, `index.html` ve `manifest.webmanifest` için `Cache-Control: no-cache`, `/_app/immutable/**` için `public, max-age=31536000, immutable`. Güvenlik başlıkları 1.x'ten aynen alınır (CSP Task 7'de son hâlini alır). Emülatörler: auth 9099, firestore 8080, storage 9199, ui 4000.

- [ ] **Step 1: Başarısız testi yaz**

```ts
test('eksik anahtar adını söyler', () => {
  expect(() => readFirebaseConfig({ PUBLIC_FIREBASE_API_KEY: 'x' })).toThrow('PUBLIC_FIREBASE_PROJECT_ID');
});
test('tam yapılandırmayı döndürür', () => {
  expect(readFirebaseConfig(fullEnv).projectId).toBe('kitapligim55');
});
```

- [ ] **Step 2:** Test → FAIL. **Step 3:** Uygula. **Step 4:** Test → PASS. `npm run emulators` emülatörleri açar.
- [ ] **Step 5:** Commit: `feat: firebase istemcisi, emülatör ayarı, tembel App Check`

### Task 4: Güvenlik kuralları (profil) ve kural testleri

**Files:**
- Create: `firestore.rules`, `storage.rules`, `tests/rules/firestore.test.ts`, `tests/rules/storage.test.ts`

**Interfaces:**
- Produces: `users/{uid}` profil şeması. Alanlar: `displayName: string (1–40)`, `createdAt: timestamp | int` (1.x `int` yazıyordu), `settings: map { theme: 'system'|'light'|'dark', fontScale: 0.9|1|1.15|1.3 }`, isteğe bağlı eski alan `uid: string` (== uid). `create` ve `update` sahibine açık; `update` mevcut `uid` ve `createdAt` alanlarını değiştiremez. `delete` yalnızca sahibine.
- Eski yollar: `users/{uid}/library/{doc}`, `users/{uid}/covers/{id}`, `users/{uid}/notePhotos/{id}` → `allow read: if isOwner(uid) && isVerified()`; `allow write: if false`. (Kullanıcının kendi hesabını silmesi için gereken silme izni Task 8'de, yalnızca `delete` olarak ve testle birlikte açılır.) Sonraki aşamalar bu dosyaya alt koleksiyon kuralları ekler. Ortak yardımcılar `isOwner(uid)` ve `isVerified()` bu task'ta tanımlanır.
- Storage: yalnızca `users/{uid}/**` altında sahibine izin; geri kalan her şey ret (görsel kuralları Aşama 2'de).

- [ ] **Step 1: Başarısız testleri yaz** (`initializeTestEnvironment`, proje `demo-kitapligim`)

```ts
const alice = () => env.authenticatedContext('alice', { email_verified: true }).firestore();
const bob = () => env.authenticatedContext('bob', { email_verified: true }).firestore();
const aliceUnverified = () => env.authenticatedContext('alice', { email_verified: false }).firestore();
const valid = { displayName: 'Alice', createdAt: serverTimestamp(), settings: { theme: 'system', fontScale: 1 } };

test('sahip kendi profilini yazar ve okur', async () => {
  await assertSucceeds(setDoc(doc(alice(), 'users/alice'), valid));
  await assertSucceeds(getDoc(doc(alice(), 'users/alice')));
});
test('başka kullanıcı okuyamaz/yazamaz', async () => {
  await assertFails(getDoc(doc(bob(), 'users/alice')));
  await assertFails(setDoc(doc(bob(), 'users/alice'), valid));
});
test('doğrulanmamış e-posta erişemez', async () => {
  await assertFails(setDoc(doc(aliceUnverified(), 'users/alice'), valid));
});
test('giriş yapmamış erişemez', async () => {
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'users/alice')));
});
test('kullanıcı listesi alınamaz', async () => {
  await assertFails(getDocs(collection(alice(), 'users')));
});
test('şemaya uymayan profil reddedilir', async () => {
  await assertFails(setDoc(doc(alice(), 'users/alice'), { ...valid, isAdmin: true }));
  await assertFails(setDoc(doc(alice(), 'users/alice'), { ...valid, displayName: 'x'.repeat(41) }));
  await assertFails(setDoc(doc(alice(), 'users/alice'), { ...valid, settings: { theme: 'neon', fontScale: 1 } }));
});
test('1.x profil belgesi eski alanlar korunarak tamamlanır', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'users/alice'), { uid: 'alice', createdAt: 1700000000000 }));
  await assertSucceeds(setDoc(doc(alice(), 'users/alice'), { displayName: 'Alice', settings: { theme: 'system', fontScale: 1 } }, { merge: true }));
  await assertFails(updateDoc(doc(alice(), 'users/alice'), { createdAt: 1 }));
  await assertFails(updateDoc(doc(alice(), 'users/alice'), { uid: 'bob' }));
});
test('1.x verisi sahibince okunur ama değiştirilemez/silinemez', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'users/alice/library/main'), { books: [], set: {} }));
  await assertSucceeds(getDoc(doc(alice(), 'users/alice/library/main')));
  await assertFails(setDoc(doc(alice(), 'users/alice/library/main'), { books: [{ t: 'x' }], set: {} }));
  await assertFails(deleteDoc(doc(alice(), 'users/alice/library/main')));
  await assertFails(getDoc(doc(bob(), 'users/alice/library/main')));
  await assertFails(deleteDoc(doc(alice(), 'users/alice/covers/c1')));
  await assertFails(deleteDoc(doc(alice(), 'users/alice/notePhotos/p1')));
});
test('tanımsız yollar kapalı', async () => {
  await assertFails(setDoc(doc(alice(), 'other/x'), { a: 1 }));
});
// storage.test.ts: bob, users/alice/x.webp yükleyemez; alice yükleyebilir; kök yol kapalı.
```

- [ ] **Step 2:** `npm run test:rules` (= `firebase emulators:exec --only firestore,storage "vitest run tests/rules"`) → FAIL.
- [ ] **Step 3:** Kuralları yaz. **Step 4:** → PASS.
- [ ] **Step 5:** Commit: `feat: sahip-yalnız profil kuralları ve testleri`

### Task 5: Oturum deposu ve hesap işlemleri

**Files:**
- Create: `src/lib/auth/errors.ts`, `src/lib/auth/password.ts`, `src/lib/auth/session.svelte.ts`, `src/lib/data/profile.ts`, `tests/unit/auth-errors.test.ts`, `tests/unit/password.test.ts`, `tests/unit/google-method.test.ts`, `tests/integration/session.test.ts` (emülatör)

**Interfaces:**
- Consumes: `getAuthClient`, `getDb` (Task 3).
- Produces:
  - `type SessionStatus = 'loading' | 'signedOut' | 'unverified' | 'signedIn'`
  - `const session: { status: SessionStatus; user: User | null }` ($state)
  - `function initSession(): void`. `onAuthStateChanged`'e abone olur; `signedIn` olunca `ensureProfile` çağırır.
  - `function pickGoogleMethod(standalone: boolean, ios: boolean): 'popup' | 'redirect'`. `standalone && ios` ise `'redirect'`.
  - `signInWithGoogle(): Promise<void>`, `signInWithEmail(email, password): Promise<void>`, `registerWithEmail(name, email, password): Promise<void>` (hesap oluşturur, `updateProfile` ve `sendEmailVerification` çağırır), `resendVerification()`, `resetPassword(email)`, `refreshVerification(): Promise<boolean>` (`user.reload()`), `signOutAndClear(): Promise<void>` (`signOut`, ardından `terminate(db)` ve `clearIndexedDbPersistence(db)`), `deleteAccount(password?: string): Promise<void>` (profil belgesini, sonra Auth kullanıcısını siler; Google kullanıcısında `reauthenticateWithPopup`)
  - `function authErrorMessage(code: string): string | null`
  - `function validatePassword(pw: string): string | null`
  - `function ensureProfile(uid: string, displayName: string): Promise<void>`. Belge yoksa `createdAt: serverTimestamp()` ve varsayılan `settings` ile oluşturur. Belge varsa yalnızca eksik olan `displayName` ve `settings` alanlarını `merge: true` ile ekler; var olan alanlara (1.x'in `uid`, `createdAt` alanları dahil) dokunmaz.

- [ ] **Step 1: Başarısız birim testlerini yaz**

```ts
expect(authErrorMessage('auth/invalid-credential')).toBe('E-posta veya şifre hatalı.');
expect(authErrorMessage('auth/wrong-password')).toBe('E-posta veya şifre hatalı.');
expect(authErrorMessage('auth/email-already-in-use')).toBe('Bu e-postayla zaten bir hesap var. Giriş yapmayı dene.');
expect(authErrorMessage('auth/account-exists-with-different-credential')).toBe('Bu e-posta başka bir yöntemle kayıtlı. E-posta ve şifrenle giriş yap.');
expect(authErrorMessage('auth/too-many-requests')).toBe('Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.');
expect(authErrorMessage('auth/network-request-failed')).toBe('İnternet bağlantısı yok. Bağlanınca tekrar dene.');
expect(authErrorMessage('auth/popup-closed-by-user')).toBeNull();
expect(authErrorMessage('auth/bilinmeyen')).toBe('Bir şeyler ters gitti. Tekrar dene.');

expect(validatePassword('abc12345')).toBeNull();
expect(validatePassword('ab1')).toBe('Şifre en az 8 karakter olmalı.');
expect(validatePassword('abcdefgh')).toBe('Şifre en az bir rakam içermeli.');
expect(validatePassword('12345678')).toBe('Şifre en az bir harf içermeli.');
expect(validatePassword('çşğüöı12')).toBeNull();

expect(pickGoogleMethod(true, true)).toBe('redirect');
expect(pickGoogleMethod(false, true)).toBe('popup');
expect(pickGoogleMethod(true, false)).toBe('popup');
```

- [ ] **Step 2:** → FAIL. **Step 3:** Uygula. **Step 4:** → PASS.
- [ ] **Step 5: Emülatör entegrasyon testleri**

```ts
test('kayıt → doğrulanmamış durum', async () => {
  await registerWithEmail('Ali', 'ali@test.dev', 'abc12345');
  await waitFor(() => session.status === 'unverified');
});
test('doğrulama sonrası profil oluşur', async () => {
  await verifyViaEmulator('ali@test.dev'); // emülatör oobCodes REST uç noktası
  expect(await refreshVerification()).toBe(true);
  await waitFor(() => session.status === 'signedIn');
  expect((await getDoc(doc(getDb(), 'users', session.user!.uid))).data()?.displayName).toBe('Ali');
});
test('1.x kullanıcısı girişte profilini tamamlar, eski verisi değişmez', async () => {
  // emülatörde: 1.x biçiminde kullanıcı + users/{uid} {uid, createdAt:int} + library/main tohumlanır
  const { uid, before } = await seedLegacyUser('eski@test.dev', 'abc12345');
  await signInWithEmail('eski@test.dev', 'abc12345');
  await waitFor(() => session.status === 'signedIn');
  const p = (await getDoc(doc(getDb(), 'users', uid))).data()!;
  expect(p.uid).toBe(uid);
  expect(p.createdAt).toBe(before.profile.createdAt);
  expect(p.settings).toEqual({ theme: 'system', fontScale: 1 });
  expect((await getDoc(doc(getDb(), 'users', uid, 'library', 'main'))).data()).toEqual(before.library);
});
test('signOutAndClear yerel önbelleği siler', async () => {
  await signOutAndClear();
  expect(session.status).toBe('signedOut');
  expect(await indexedDbHasFirestoreData()).toBe(false);
});
```

- [ ] **Step 6:** `npm run test:rules` (entegrasyon testleri de emülatörle koşar) → PASS.
- [ ] **Step 7:** Commit: `feat: oturum deposu, google ve e-posta girişi, türkçe hata mesajları`

### Task 6: Giriş ekranları, yönlendirme koruması ve uygulama kabuğu

**Files:**
- Create: `src/lib/ui/Button.svelte`, `TextField.svelte`, `PasswordField.svelte` (göster/gizle), `src/lib/ui/AppShell.svelte`, `src/routes/giris/+page.svelte`, `kayit/+page.svelte`, `sifre-sifirla/+page.svelte`, `dogrula/+page.svelte`, `src/routes/(app)/+layout.svelte`, `(app)/+page.svelte`, `tests/unit/guard.test.ts`, `tests/e2e/auth.spec.ts`
- Modify: `src/routes/+layout.svelte`

**Interfaces:**
- Consumes: `session`, hesap işlemleri (Task 5).
- Produces:
  - `function guardRoute(status: SessionStatus, path: string): string | null`. Gidilecek yolu ya da `null` döndürür. Misafir yolları: `/giris`, `/kayit`, `/sifre-sifirla`.
  - `AppShell` sekmeleri: Kitaplar `/`, Ödünç `/odunc`, Ekle (⊕, `/ekle`), Notlar `/notlar`, Profil `/profil`. Henüz olmayan sayfalar "Yakında" yer tutucusudur. 1024 px ve üzerinde aynı öğeler sol yan menüde gösterilir.
  - `loading` durumunda iskelet görünüm gösterilir; "Yükleniyor…" yazısı yok.

- [ ] **Step 1: Başarısız birim testi**

```ts
expect(guardRoute('loading', '/')).toBeNull();
expect(guardRoute('signedOut', '/')).toBe('/giris');
expect(guardRoute('signedOut', '/kayit')).toBeNull();
expect(guardRoute('unverified', '/')).toBe('/dogrula');
expect(guardRoute('unverified', '/giris')).toBe('/dogrula');
expect(guardRoute('signedIn', '/giris')).toBe('/');
expect(guardRoute('signedIn', '/dogrula')).toBe('/');
expect(guardRoute('signedIn', '/profil')).toBeNull();
```

- [ ] **Step 2:** → FAIL. **Step 3:** `guardRoute`'u ve ekranları yaz. Giriş ekranında birincil düğme "Google ile devam et", altında e-posta/şifre formu. Kayıtta ad, e-posta ve şifre; `validatePassword` hatası alanın altında görünür. `/dogrula` sayfası sekmeye dönüldüğünde ve 5 saniyede bir `refreshVerification` çağırır; "Tekrar gönder" düğmesi 60 saniye bekleme süresiyle çalışır. **Step 4:** → PASS.
- [ ] **Step 5: e2e (emülatöre karşı, mobil ve masaüstü)**
  - Giriş yapmadan `/` açılınca `/giris`'e gidilir.
  - Kayıt → `/dogrula` → emülatörden doğrulama → aynı sekmeye odak verilince `/` (Kitaplar) görünür.
  - Yanlış şifre → "E-posta veya şifre hatalı." görünür.
  - Google ile giriş (emülatörün sahte hesap penceresi) → `/`.
  - Masaüstünde yan menü, mobilde alt sekme çubuğu görünür.
  - axe-core ile giriş ve kayıt sayfalarında kritik erişilebilirlik hatası yok.
- [ ] **Step 6:** Commit: `feat: giriş ekranları, yönlendirme koruması, uygulama kabuğu`

### Task 7: PWA, önbellek stratejisi ve performans bütçesi

**Files:**
- Create: `scripts/check-bundle.mjs`, `tests/e2e/offline.spec.ts`, `src/lib/ui/UpdateToast.svelte`
- Modify: `vite.config.ts` (`@vite-pwa/sveltekit`), `firebase.json` (CSP son hâli), `src/routes/+layout.svelte`

**Interfaces:**
- Produces:
  - Manifest: ad "Kitaplığım", `display: standalone`, `lang: tr`, `theme_color`/`background_color` = light `bg`, ikonlar `static/icons/`.
  - Service worker: uygulama kabuğu önbellekten gelir (precache); gezinmeler `index.html`'e döner; `registerType: 'prompt'`. Yeni sürüm hazır olunca `UpdateToast` "Yeni sürüm hazır · Yenile" gösterir; otomatik sayfa yenileme yok.
  - `node scripts/check-bundle.mjs`: `build/` içinde `index.html`'in doğrudan yüklediği JS'in gzip toplamını ölçer; 150 KB'ı aşarsa çıkış kodu 1.
  - CSP: `script-src 'self'` + reCAPTCHA alanları; `connect-src`'de Firebase, Google Books ve Open Library; `font-src 'self'`; `style-src`'de `fonts.googleapis.com` yok.

- [ ] **Step 1: Başarısız e2e**

```ts
test('daha önce giriş yapmış kullanıcı çevrimdışı açınca kabuğu görür', async ({ page, context }) => {
  await signInViaEmulator(page);           // yardımcı: doğrulanmış kullanıcıyla giriş
  await page.goto('/'); await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(page).not.toHaveURL(/giris/);
});
test('yeni sürüm sayfayı kendiliğinden yenilemez', async ({ page }) => { /* sw güncellemesi tetiklenir → UpdateToast görünür, form alanındaki metin korunur */ });
```

- [ ] **Step 2:** → FAIL. **Step 3:** Uygula. **Step 4:** `npm run build && node scripts/check-bundle.mjs && npm run test:e2e` → PASS. Bütçe çıktısı örneği: `İlk yük JS: 112.4 KB gzip (sınır 150)`.
- [ ] **Step 5:** Commit: `feat: pwa kabuğu, güncelleme bildirimi, bundle bütçesi`

### Task 8: Profil sayfası (ad, tema, yazı boyutu, çıkış, hesap silme)

**Files:**
- Create: `src/routes/(app)/profil/+page.svelte`, `src/lib/data/settings.ts`, `src/lib/design/apply-theme.ts`, `tests/unit/apply-theme.test.ts`, `tests/e2e/profile.spec.ts`

**Interfaces:**
- Consumes: `ensureProfile`, `signOutAndClear`, `deleteAccount`, `THEMES`.
- Produces:
  - `function resolveTheme(pref: 'system'|'light'|'dark', prefersDark: boolean): ThemeName`
  - `function applySettings(s: { theme; fontScale }): void`. `data-theme`'i, `html { font-size }` değerini (16 px × fontScale) ve `meta[name=theme-color]`'ı ayarlar; `localStorage`'a da yazar ki sonraki açılışta ilk çizimden önce uygulanabilsin (`app.html`'de küçük satır içi betik).
  - `function updateSettings(uid: string, patch: Partial<Settings>): Promise<void>`

- [ ] **Step 1: Başarısız test**

```ts
expect(resolveTheme('system', true)).toBe('dark');
expect(resolveTheme('system', false)).toBe('light');
expect(resolveTheme('light', true)).toBe('light');
```

- [ ] **Step 2:** → FAIL. **Step 3:** Uygula. Hesap silme iki adımlı onaylıdır ("Hesabımı ve tüm verilerimi sil" → onay penceresi, e-posta kullanıcısından şifre istenir). Silme, kullanıcının kendi `users/{uid}` ağacının tamamını kapsar (1.x'ten kalan `library`, `covers`, `notePhotos` dahil), sonra Auth hesabını siler. Bunun için `firestore.rules`'ta eski yollara **yalnızca `delete`** izni eklenir (`isOwner(uid) && isVerified() && request.auth.token.auth_time` son 5 dakika içinde). Task 4'teki "1.x verisi silinemez" testi buna göre güncellenir: oturum yeni açılmışsa silme başarılı, eski oturumda başarısız. Bu, kullanıcının kendi isteği dışında eski verinin silinebileceği tek yoldur. **Step 4:** → PASS.
- [ ] **Step 5: e2e:** tema "Koyu" seçilince sayfa yenilendikten sonra da koyu kalır ve ilk çizimde açık tema yanıp sönmez. Yazı boyutu %130 seçilince gövde metni 20,8 px olur. Çıkış → `/giris`. Hesap silme → `/giris`, aynı bilgilerle tekrar giriş başarısız olur.
- [ ] **Step 6:** Commit: `feat: profil, tema ve yazı boyutu, çıkış ve hesap silme`

### Task 9: CI ve önizleme dağıtımı

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Produces: `v2` dalına her push'ta şu adımlar koşar: `npm ci` → `lint` → `check` → `test` → `test:rules` → `build` → `check-bundle` → `test:e2e` (emülatörle). Hepsi geçerse Firebase Hosting **önizleme kanalı** `v2` adresine deploy edilir (7 gün geçerli) ve URL iş özetine yazılır. Canlı (`live`) kanala deploy adımı **yoktur**.
- Gizli değerler: `FIREBASE_SERVICE_ACCOUNT_KITAPLIGIM55` (1.x'teki mevcut secret), `PUBLIC_FIREBASE_*`.

- [ ] **Step 1:** Workflow'u yaz.
- [ ] **Step 2:** `v2`'yi push etmeden önce kullanıcıdan onay al (push dışarıya açık bir işlemdir). Onaydan sonra push et ve Actions çalışmasının yeşil bittiğini, önizleme URL'sinin açıldığını kontrol et.
- [ ] **Step 3:** Firestore ve Storage kurallarının canlıya deploy'u **ayrıca kullanıcı onayıyla** yapılır. Kurallar projede tektir: yeni kurallar yüklendiğinde canlıdaki 1.x uygulaması eski verileri **okuyabilir ama kaydedemez** hâle gelir (veri korunur, silinmez). Bu yüzden kural deploy'u Aşama 6'da, 2.0 canlıya geçerken yapılır. O zamana kadar 2.0 yalnızca emülatörde ve önizlemede test edilir. Önizleme canlı veritabanını kullandığı için önizlemede 2.0 kurallarına ihtiyaç duyan akışlar, kullanıcıyla ayrıca konuşulmadan denenmez.
- [ ] **Step 4:** Commit: `ci: test hattı ve önizleme dağıtımı`

---

## Sonraki planlar

Her biri ayrı bir plan dosyası olarak yazılır:
- Aşama 2 Kitaplar
- Aşama 3 Hızlı ekleme
- Aşama 4 Notlar ve ödünç
- Aşama 5 Cila
- Aşama 6 Yayın (kuralların deploy'u ve canlıya geçiş; 1.x verisi ve hesapları korunur)
