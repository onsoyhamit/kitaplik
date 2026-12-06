# Kitaplığım 2.0 — Yeniden Tasarım Planı

_Tarih: 6 Aralık 2026 · Durum: taslak, onay bekliyor · Kod yazılmadı_

## 1. Amaç ve neden

Evde çok kitap var ve hangilerinin okunduğu, kitaplar hakkında alınan notlar ve kime ödünç verildiği unutuluyor. Uygulama bu üç soruyu saniyeler içinde yanıtlamalı:

1. **Bu kitap bende var mı, okudum mu?**
2. **Bu kitap hakkında ne düşünmüştüm?** (notlar, sayfa fotoğrafları)
3. **Hangi kitabım kimde, ne zamandan beri?**

Mevcut sürüm (1.4.9) bu işleri yapıyor. Ancak açılışta takılıyor, veri modeli büyümeye uygun değil ve tek dosyalık yapı geliştirmeyi zorlaştırıyor. 2.0'da kod sıfırdan yazılacak. Eski veriler 2.0'a taşınmayacak ama **silinmeyecek**; olduğu yerde korunacak.

## 2. Hedefler, kapsam dışı olanlar, başarısızlık ölçütleri

**Hedefler**
- Telefonda anında açılsın: ikinci açılıştan itibaren kitaplık **1 saniyenin altında** görünsün (orta seviye Android, 4G).
- Hızlı kitap ekleme: barkod okut, bilgiler gelsin, kaydet. Hedef kitap başına 10 saniyenin altında. Arka arkaya okutma modu olsun.
- Kayıtlar yalnızca sahibine görünsün. Bu kural sunucuda zorunlu olsun ve otomatik testlerle doğrulansın.
- Telefon ve masaüstü tarayıcıda iyi görünsün. Masaüstünde gerçek bir masaüstü yerleşimi olsun.
- Çevrimdışı çalışsın; bağlantı gelince eşitlensin.
- E-posta/şifre ve **Google ile giriş** desteklensin.

**Kapsam dışı (şimdilik)**
- Sosyal özellikler, kitap paylaşımı, başkalarının kitaplığını görme.
- App Store / Play Store yayını. Kurulabilir web uygulaması (PWA) yeterli.
- Kitap satın alma, öneri motoru.

**Başarısızlık sayılacak durumlar** (uygulama teknik olarak çalışsa bile)
- Bir kullanıcının verisinin başka bir hesapta görünmesi.
- Kaydedilen bir kitabın, notun veya ödünç kaydının kaybolması (ör. iki cihazda aynı anda düzenleme).
- 1.x kullanıcılarının verisinin veya hesaplarının silinmesi ya da bozulması.
- Açılışın 1.4.9'dan yavaş olması.
- Telefonda küçük yazılar ya da okunmayan kontrast.

## 3. Yaklaşımlar

| | A. Firebase + yeni ön yüz (**seçilen**) | B. Supabase (Postgres) + yeni ön yüz | C. Yerel uygulama (Flutter / React Native) |
|---|---|---|---|
| Kurulum | Mevcut Firebase projesi (kitapligim55) temizlenip yeniden kullanılır | Sıfırdan yeni proje | A veya B'den biri yine gerekir |
| Çevrimdışı | Firestore yerel önbelleği hazır | Ayrıca yazılması gerekir | İyi |
| Masaüstü tarayıcı | Var | Var | Zayıf veya ek iş |
| Gizlilik kuralı | Firestore kuralları ve emülatör testleri | Postgres satır düzeyi güvenliği (RLS) | Arka uca bağlı |
| Maliyet | Kişisel kullanımda ücretsiz katman yeter | Ücretsiz katman yeter | Mağaza hesabı ve yayın yükü |

**Neden A:** Eski veri korunmayacağı için taşıma artık bir etken değil; karar çevrimdışı çalışmaya dayanıyor. Firestore'un yerel önbelleği ve cihazlar arası eşitlemesi hazır gelir; telefonda "anında açılış" hedefini en kolay bu sağlar. Google ile giriş Firebase Auth'ta tek ayar. Mevcut proje, alan adı ve hosting de yeniden kullanılabilir. B'nin ilişkisel yapısı güzel ama çevrimdışı desteğini ayrıca yazmak gerekir. C ise masaüstü tarayıcı isteğiyle çelişiyor ve getirdiği fayda emeğe değmiyor.

## 4. Teknoloji seçimleri

| Katman | Seçim | Neden |
|---|---|---|
| Dil | **TypeScript** | Veri modeli hataları (ör. yanlış alan adı) derleme aşamasında yakalanır |
| Arayüz | **Svelte 5** + SvelteKit (statik çıktı, SPA modu) | Çok küçük çıktı üretir; ekranın tamamı değil, yalnızca değişen kısım güncellenir |
| Derleme | **Vite** | Kod bölme ve hızlı geliştirme |
| PWA | **vite-plugin-pwa** (Workbox) | Uygulama kabuğu önbellekten anında açılır, güncelleme arka planda iner |
| Veri | Firebase Auth + **Firestore** (kalıcı yerel önbellek) + **Firebase Storage** | Görseller veritabanından çıkıp dosya deposuna taşınır |
| Güvenlik | Firestore ve Storage kuralları + App Check (açılışı bloklamadan) | |
| Barkod | Önce tarayıcının yerleşik `BarcodeDetector`'ı; yoksa ZXing, yalnızca tarama açılınca yüklenir | Açılışa yük bindirmez |
| Kitap bilgisi | Google Books, yedek olarak Open Library | Mevcut sürümde zaten çalışıyor |
| Arama | İstemcide, Türkçe karakterlere duyarsız (`İ/ı`, `ş`, `ğ`…) | Birkaç bin kitaba kadar anında sonuç verir; sunucu gerekmez |
| Test | Vitest (birim), **Firebase Emulator** (kural testleri), Playwright (telefon ve masaüstü uçtan uca) | Gizlilik kuralı her değişiklikte otomatik doğrulanır |
| Dağıtım | GitHub Actions → Firebase Hosting (önizleme kanalı → canlı) | |

## 5. Veri modeli

Kısa anahtarlar (`t`, `a`, `r`…) bırakılıyor; alan adları açık yazılacak. Her kitap ayrı bir belge olacak, böylece 1 MB belge sınırı ve 500 kitap sınırı ortadan kalkıyor ve her değişiklik yalnızca o kitabı yazıyor.

```
users/{uid}                         profil: displayName, createdAt, settings{theme, accent, fontScale}
users/{uid}/books/{bookId}          title, authors[], publisher, isbn, coverPath, coverUrlExternal,
                                    status: 'unread' | 'reading' | 'read', startedAt, finishedAt,
                                    shelfIds[], link1000kitap, createdAt, updatedAt, deletedAt
users/{uid}/books/{bookId}/notes/{noteId}
                                    text, page, photoPaths[], createdAt, updatedAt
users/{uid}/loans/{loanId}          bookId, personId, lentAt, dueAt?, returnedAt?, note
users/{uid}/people/{personId}       name   (ödünç verirken önceki kişileri önermek ve kişi bazlı geçmiş için)
users/{uid}/shelves/{shelfId}       name, order
```

**Storage yerleşimi**

```
users/{uid}/covers/{bookId}/thumb.webp   (~160 px, listede kullanılır)
users/{uid}/covers/{bookId}/full.webp    (~800 px, detayda kullanılır)
users/{uid}/notes/{noteId}/{photoId}.webp
```

- Fotoğraflar telefonda küçültülür ve WebP'ye çevrilir; listede yalnızca küçük boyut iner.
- "Okuyorum / okundu" bir durum alanı (`status`) olacak. Okunma tarihleri saklanacak; ileride okuma istatistikleri için temel olur.
- Ödünç kaydı kitaptan ayrı tutulacak. Böylece "Ahmet'te şu an hangi kitaplar var?" ve "bu kitabı kimler aldı?" soruları kolayca yanıtlanır.
- Silme yumuşak silme olacak: `deletedAt` alanı doldurulur, kayıt 30 gün çöp kutusunda bekler.

**Kurallar:** Her yol `users/{uid}/…` altında; okuma ve yazma yalnızca `request.auth.uid == uid` ve doğrulanmış e-posta ile mümkün (Google hesapları zaten doğrulanmış sayılır; e-posta/şifre ile kayıt olanlar doğrulama bağlantısına tıklamalı). Her koleksiyonun alanları tip ve uzunluk açısından doğrulanır. Storage'da yalnızca kendi klasörüne, yalnızca görsel türünde ve boyut sınırı içinde yazılabilir. Kural testleri şunları kanıtlamalı: (a) başka bir uid okuyamaz ve yazamaz, (b) e-postası doğrulanmamış hesap erişemez, (c) şemaya uymayan veri reddedilir.

## 6. Hız tasarımı (takılmanın çözümü)

1. **Uygulama kabuğu önbellekten açılır.** HTML, JS ve CSS'te "önce önbellek, arkada güncelle" stratejisi kullanılır. Yeni sürüm hazır olunca kullanıcı rahatsız edilmeden bir sonraki açılışta devreye girer; açık formdayken sayfa yenilenmez.
2. **Son bilinen kitaplık anında görünür.** Oturum ve Firestore yerel önbelleği okunur, liste hemen çizilir; sunucu yanıtı gelince yalnızca farklar güncellenir. "Yükleniyor…" ekranı yerine iskelet görünüm gösterilir.
3. **App Check ve reCAPTCHA ilk çizimi bekletmez.** Arka planda başlatılır.
4. **Kod bölme.** Giriş/kayıt, barkod tarayıcı, istatistik ve içe/dışa aktarma ayrı parçalar olarak yalnızca gerektiğinde yüklenir.
5. **Fontlar yerelde** durur: alt kümeye kırpılmış WOFF2, Türkçe karakterler dahil, önceden yüklenir (`preload`).
6. **Görseller tembel yüklenir.** Listede yalnızca küçük kapak, ekrana girince iner. Çok uzun listeler sanal kaydırma ile çizilir.
7. **Performans bütçesi** CI'da denetlenir:
   - ilk yükte en fazla 150 KB sıkıştırılmış JS,
   - LCP 1,5 saniyenin altında,
   - Lighthouse performans puanı 90 ve üzeri (mobil profil).

## 7. Tasarım dili

- **Kişilik:** Sakin, sıcak, "kitap" hissi veren bir görünüm: kağıt tonları, tek vurgu rengi, gürültüsüz. Neon parlama ve ağır gölgeler kaldırılır.
- **Yazı tipleri:** Başlıklarda **Fraunces**, gövdede **DM Sans** kalır. İkili iyi işliyor.
- **Yazı ölçeği** (rem, temel 16 px): `12 · 14 · 16 · 18 · 22 · 28 · 36`. **12 px'in altında yazı yok.** Kullanıcı Profil'den ölçeği büyütebilir (%90 / %100 / %115 / %130).
- **Renk ve temalar:** Açık (kağıt zemin, petrol mavisi vurgu), Koyu ve Sistem. Koyu tema **"Mürekkep"**: gece mavisi zemin `#0F1A2B`, kartlar `#172540`, krem yazı `#EDE6D6`, buz mavisi vurgu `#8FD0E0`; alt çubuk ve kartlar zeminden ayrı tonda, tek renk hissi vermez. Ayrıca vurgu rengi seçimi (petrol mavisi, kehribar, orman yeşili). Her renk çifti **WCAG AA** (normal metinde 4,5:1) sağlamalı ve bu test ile denetlenir.
- **Biçim:** Tek bir köşe yarıçapı ölçeği (6 / 12 px) ve tek bir gölge seviyesi. Dokunma hedefleri en az 44 px.
- **Başlık (1.x'teki gibi):** Ortada küçük italik "Hamit'in Kütüphanesi" (kullanıcının adından Türkçe iyelik ekiyle üretilir) daktilo efektiyle yazılır, yanında büyük vurgu renginde "Kitaplığım", altında italik "Toplam N kitap" sayacı. Ad yoksa "Kişisel Kütüphane". Üst yazı 1.x'te 10,5 px idi; 12 px kuralı gereği 14 px.
- **Hareket (1.x'teki gibi korunur):** daktilo efekti ve yanıp sönen imleç, kitap sayısının 0'dan sayarak gelmesi, sayfa öğelerinin sırayla belirmesi (60 ms arayla), liste satırlarının soldan kayarak gelmesi, detayda kapağın dönerek açılması, sekmeler arası kaydırma geçişleri. Animasyonlar veriyi beklemez; içerik hazır olur olmaz oynar. `prefers-reduced-motion` açıkken hepsi kapanır.
- **Okuma durumu:** Detay sayfasında büyük düğmeler yok. Üç küçük yuvarlak sembol düğmesi (44 px dokunma alanı): **kırmızı ✕ Okunmadı**, **turuncu ∞ Okuyorum**, **yeşil ✓ Okundu**. Seçili olan dolu renkli, diğerleri yalnız çerçeveli; yanında seçili durumun adı yazar. Listede aynı renklerde nokta + yazı. Renkler: açık temada `#B3412F / #995C0C / #2E7D4F`, koyu temada `#F08C7E / #F2C46B / #7FD49B` (hepsi zeminde ≥ 3:1, simge için yeterli).

**Telefon yerleşimi (alt sekmeler)**
```
┌─────────────────────────┐
│ Kitaplığım        🔍    │
│ [Tümü][Okuyorum][Ödünçte]│
│ ▭ Başlık · Yazar     ●  │
│ ▭ Başlık · Yazar     ●  │
│ ▭ ...                   │
├─────────────────────────┤
│ Kitaplar  Ödünç  ⊕  Notlar  Profil │
└─────────────────────────┘
```
**Masaüstü yerleşimi (≥ 1024 px)**
```
┌──────────┬──────────────────────────┬──────────────┐
│ Kitaplar │ kapak ızgarası / liste   │ seçili kitap │
│ Ödünç    │ arama · filtre · sırala  │ detay, notlar│
│ Notlar   │                          │ ödünç        │
│ Raflar   │                          │              │
│ Profil   │                          │              │
└──────────┴──────────────────────────┴──────────────┘
```

## 8. Özellikler

**İlk sürüm (2.0), mevcut sürümle eşit ve daha iyi**
- Hesap: **Google ile giriş** (giriş ekranında birincil düğme) ve e-posta/şifre (kayıt, e-posta doğrulama, şifre sıfırlama). Aynı e-postayla iki yöntem kullanılırsa hesaplar birleştirilir. Hesap ve tüm veriyi silme.
- Kitaplar: ekle, düzenle, sil (çöp kutusu), kapak (katalogdan ya da fotoğraftan), raflar.
- Ekleme: barkod tarama (tekli + **arka arkaya okutma modu**), ISBN, başlık veya yazarla bilgi getirme, elle giriş.
- Okuma durumu: okunmadı / okuyorum / okundu, başlama ve bitiş tarihi.
- Notlar: kitap başına birden fazla not, sayfa numarası, fotoğraf; tüm notlarda arama.
- Ödünç: kime (önceki kişiler önerilir), ne zaman, isteğe bağlı iade tarihi, gecikme rozeti, kişi ve kitap bazlı geçmiş, "geri geldi" tek dokunuşla.
- Arama, filtre ve sıralama; Türkçe karakter duyarsız.
- İçe/dışa aktarma: JSON (tam yedek), CSV.
- Çevrimdışı çalışma, kurulabilir PWA.

**Sonraki sürümler**
- Okuma istatistikleri (yıllık okunan, ortalama süre).
- Gecikmiş ödünç için bildirim (web push).
- Okumak istediklerim listesi.
- Yıl sonu "okuma özeti".

## 9. Eski sürüm (1.x)

Taşıma yapılmayacak, ama **eski veriler ve hesaplar silinmeyecek.**

- **Hesaplar korunur:** 1.x kullanıcıları aynı e-posta ve şifreyle 2.0'a giriş yapabilir. 2.0'da kitaplıkları boş başlar.
- **Eski veri yerinde kalır:** `users/{uid}/library/main`, `users/{uid}/covers/*` ve `users/{uid}/notePhotos/*` hiçbir aşamada silinmez veya değiştirilmez. 2.0 bu yollara yazmaz.
- **Kurallar eski veriyi korur:** Yeni güvenlik kuralları bu eski yollar için yalnızca sahibine **okuma** izni verir, yazma ve silme kapalıdır. Böylece veri bozulamaz ve ileride istenirse bir "1.x'ten içe aktar" özelliği eklenebilir.
- **Profil belgesi çakışması:** 1.x `users/{uid}` belgesinde `{uid, createdAt}` alanlarını tutuyor. 2.0 aynı belgeyi kullanır; eski alanlara dokunmadan eksik alanları (`displayName`, `settings`) ekler. Kurallar eski `uid` alanını kabul eder.
- **Kullanıcının kendi isteğiyle hesap silmesi:** 2.0'daki "Hesabımı sil" işlemi, kullanıcının açık onayıyla hem yeni hem eski verisini siler. Toplu veya otomatik silme yoktur.
- 1.x kodu git geçmişinde kalır. Eski adres `kitapligim.web.app`, `kitapligim55.web.app`'e yönlendirilir.

## 10. Yol haritası

| Aşama | İçerik | Bitti sayılır… |
|---|---|---|
| **0. Hazırlık** | Yeni dal veya klasör, Firebase emülatörü, tasarım tokenları, 3–4 ekranın görsel taslağı | Taslaklar onaylandı |
| **1. İskelet** | SvelteKit + TS + PWA kabuğu, yönlendirme, hesap akışları (Google + e-posta), güvenlik kuralları ve kural testleri | Google ve e-postayla giriş yapılıyor, başka uid erişemiyor (test yeşil), kabuk çevrimdışı açılıyor |
| **2. Kitaplar** | Liste, detay, ekle/düzenle/sil, arama-filtre-sıralama, kapaklar (Storage) | 1.000 sahte kitapla liste akıcı, LCP bütçe içinde |
| **3. Hızlı ekleme** | Barkod (tekli + seri), bilgi getirme, elle giriş | Gerçek telefonda 10 kitap 2 dakikanın altında eklenebiliyor |
| **4. Notlar ve ödünç** | Notlar ve fotoğraflar, ödünç akışı, kişiler, geçmiş, gecikme rozeti | Uçtan uca testler yeşil |
| **5. Cila** | Masaüstü yerleşimi, temalar, JSON/CSV içe/dışa aktarma, erişilebilirlik, performans bütçesi | Lighthouse ≥ 90, kontrast testleri yeşil, yedek alınıp geri yüklenebiliyor |
| **6. Yayın** | Önizleme kanalında birkaç gün kullanım, ardından `kitapligim55.web.app`'e geçiş | Canlıda; 1.x hesapları giriş yapabiliyor, eski veri yerinde ve değişmemiş |

Her aşama ayrı bir dal ve PR olarak ilerler ve sonunda telefonda denenebilir bir önizleme bağlantısı verilir.

## 11. Kullanıcının verdiği kararlar

- Eski veriler 2.0'a taşınmayacak ama **silinmeyecek**; eski hesaplar da korunacak.
- Google ile giriş eklenecek.
- Kod, dil ve mimari seçimi geliştiriciye bırakıldı; tek dosya zorunluluğu yok.

## 12. Geliştiriciye bırakılanlar

Bileşen yapısı, durum yönetimi ayrıntıları, dosya adları, test kapsamının ayrıntısı ve barkod kütüphanesinin sürümü.
