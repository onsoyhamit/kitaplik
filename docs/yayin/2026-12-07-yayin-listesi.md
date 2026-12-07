# Kitaplığım 2.0 — Yayın listesi (Aşama 6)

Bu listedeki **hiçbir adım henüz yapılmadı.** Push, dağıtım (deploy) ve Firebase konsolu ayarları senin onayınla, bu sırayla yapılır.
Spec: `docs/plan/2026-12-06-yeniden-tasarim.md` §9 (1.x verisi silinmez) ve §10 Aşama 6.

## 0. Yayından önce

- [ ] `v2` dalındaki commit'leri incele (Aşama 3–6). Bütün takımlar yerelde iki kez yeşil koştu (`.superpowers/archive/` kayıtları).
- [ ] `.env` dosyasında canlı değerler dolu (`.env.example`'daki anahtarlar). `.env` commit edilmez.
- [ ] GitHub depo gizli değerleri (Settings → Secrets → Actions): `PUBLIC_FIREBASE_*` (6 anahtar), `PUBLIC_RECAPTCHA_KEY`, `FIREBASE_SERVICE_ACCOUNT_KITAPLIGIM55`.

## 1. Firebase konsolu (bir kez)

- [ ] **Authentication → Sign-in method:** E-posta/Şifre açık (1.x'ten beri), **Google** sağlayıcısı açık.
- [ ] **Authentication → Settings → Authorized domains:** `kitapligim55.web.app`, `kitapligim55.firebaseapp.com` ve önizleme kanalı alan adı (`kitapligim55--v2-*.web.app`; CI ilk dağıtımda adresi yazar).
- [ ] **Google OAuth yönlendirme adresleri** (Google Cloud konsolu → APIs & Services → Credentials → Firebase'in oluşturduğu "Web client" → *Authorized redirect URIs*): `https://kitapligim55.web.app/__/auth/handler` ve önizleme kanalının `https://kitapligim55--v2-….web.app/__/auth/handler` adresi. Uygulama Google girişini sayfanın kendi alan adı üzerinden yapar (`authDomain` = sayfa adresi); bu adresler eklenmezse Google `redirect_uri_mismatch` hatası verir. Yalnız "Authorized domains" yetmez.
- [ ] **App Check:** reCAPTCHA Enterprise anahtarı `PUBLIC_RECAPTCHA_KEY` ile aynı; önce **izleme** kipinde bırak, birkaç gün sonra Firestore ve Storage için zorunlu kıl.
- [ ] **Storage:** kova `kitapligim55.firebasestorage.app` (`.env.example` ile aynı).
- [ ] **Hosting:** `kitapligim55` ve `kitapligim` siteleri aynı projede (1.x'ten beri).

## 2. Önizleme (birkaç gün)

1. [ ] `git push origin v2` → CI testleri koşar, geçerse `v2` önizleme kanalına dağıtır (7 gün; canlıya dokunmaz).
2. [ ] **Önizlemede yalnız giriş denenebilir.** Önizleme canlı kurallarla (1.x kuralları) konuşur; 1.x kuralları 2.0 koleksiyonlarını (`books`, `shelves`, `notes`, `loans`, `people`) ve profil güncellemesini reddeder. Kurallar önizleme için önceden dağıtılmaz (açık 1.x sekmelerini bozar, aşağıdaki nota bak). Önizleme adresinde telefonda:
   - [ ] 1.x hesabıyla e-posta/şifre girişi açılıyor (kitaplık boş görünür; kayıt yapılamaz, bu beklenen).
   - [ ] Google ile giriş: tarayıcıda pencereyle, iPhone ana ekran uygulamasında yönlendirmeyle; Safari pencereyi engellerse aynı sekmede Google'a gider.
   - [ ] Görünüm: tema, yazı boyutu, masaüstünde liste + detay yan yana.
3. [ ] **İşlevler emülatörde denenir** (kitap ekleme, barkod, kapak ve not fotoğrafı, ödünç, çevrimdışı, yedek/CSV): `npm run test:e2e:emu` bunların hepsini koşar. Elle denemek için `npm run build` ve `npm run preview` ile emülatöre karşı aç, ya da 3. adımdan hemen sonra canlıda dene.

> **Kurallar ve 1.x birlikte:** 2.0 kuralları 1.x yollarını (`users/{uid}/library/*`, `covers/*`, `notePhotos/*`) **salt okunur** yapar. Kurallar dağıtıldığı anda hâlâ açık olan 1.x sekmeleri kayıt yapamaz. Bu yüzden kurallar ve barındırma **aynı anda** dağıtılır (3. adım).

## 3. Canlıya geçiş (tek seferde)

```powershell
npm run lint; npm run check; npm test; npm run test:rules; npm run test:e2e:emu
```

```powershell
npm run build; npm run bundle
```

```powershell
npx firebase deploy --project kitapligim55 --only "hosting,firestore:rules,firestore:indexes,storage"
```

- [ ] Hemen ardından eski adresin yönlendirmesi (1.x service worker'ını da temizler):

```powershell
npx firebase deploy --project kitapligim55 --config firebase.legacy.json --only hosting
```

## 4. Geçişten sonra denetim

- [ ] `https://kitapligim55.web.app` 2.0'ı açıyor; daha önce 1.x açılmış bir telefonda da. 1.x service worker'ı ağdan önce sayfayı istediği için 2.0 gelir; 2.0'ın kendi service worker'ı yerleşirken "Yeni sürüm" bildirimi görünebilir, "Yenile" deyince 1.x önbelleği (`kitaplik-*`) silinir. Eski `/sw.js` (kendini silen sürüm) yalnız tarayıcı onu yeniden indirirse çalışır; iki yol da kendiliğinden düzelir.
- [ ] `https://kitapligim.web.app` → `kitapligim55.web.app`'e gidiyor.
- [ ] 1.x hesabıyla giriş yapılıyor.
- [ ] **Eski veri yerinde:** Firebase konsolu → Firestore → bir 1.x kullanıcısının `users/{uid}/library/main` belgesi duruyor ve değişmemiş (güncellenme zamanı geçişten önce). Aynı kullanıcının Firestore'daki `users/{uid}/covers/*` ve `users/{uid}/notePhotos/*` belgeleri (1.x kapak ve not fotoğrafları Storage'da değil, Firestore'da belge olarak durur) yerinde.
- [ ] Kurallar: konsolda "Rules playground" ile başka bir uid'nin `users/{uid}/books` yolunu okumak **reddedilir**.

## 5. Geri dönüş

- Barındırma: Firebase konsolu → Hosting → `kitapligim55` → sürüm geçmişi → önceki (1.x) sürümü **Rollback**.
- Kurallar: konsolda Firestore ve Storage kurallarının geçmişinden önceki sürüme dön (1.x kuralları). 2.0'ın yazdığı yeni koleksiyonlar 1.x'i etkilemez.
- Eski adres: `firebase.legacy.json` dağıtımı da aynı yoldan geri alınır.

## Bilinen açıklar

Bütün kararlar ve ertelenen küçük bulgular tek dosyada: `docs/yayin/2026-12-07-kararlar-ve-acik-kalanlar.md`. Yayından önce bakılması önerilen başlıcaları:

- Not fotoğraflarında küçük boyut yok (spec §5): detay sayfası fotoğrafın tam boyutunu indirir.
- Google girişinin yönlendirme dönüşü ve pencere engellenince yönlendirmeye geçiş emülatörde test edildi; gerçek iPhone'da (Safari sekmesi ve ana ekran uygulaması) ve macOS Safari'de, hesap silme onayıyla birlikte denenmeli.
- Performans: giriş ekranı Lighthouse puanı yavaş ölçüm makinesinde 87–90 (makineye göre ayarlı 97–100); bkz. `docs/perf/README.md`.
