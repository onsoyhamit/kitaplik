# Kitaplığım 2.0 — Aşamalar boyunca verdiğim kararlar ve ertelenen küçük bulgular

Kaynak: `.superpowers/archive/` aşama kayıtları (yerel, git dışında). Her kararın sonunda "maliyet": karar yanlışsa ne olur.

## Aşama 2

### Kararlar

- Task 1: Ruling: plan/taslaktaki örnek ISBN 978-975-470-000-4 sağlama toplamı geçersiz; testlerde geçerli 9789754700008 kullanıldı, plan güncellendi — maliyet yok
- Task 2: Ruling: Storage'da sahibine users/{uid}/** okuma (listeleme) açık, yazma yalnız covers/{bookId}/{thumb|full}.webp — hesap silmede listAll gerekiyor; not fotoğrafları yolu Aşama 4'te eklenir — maliyet yok
- Task 3: Ruling: deleteBookForever kapak silme hatasını yutar (konsola yazar), kitap yine silinir — kullanıcı çöpten silmeyi bitmiş görmeli; Storage'da yetim dosya kalabilir — maliyet: arada kalan küçük dosyalar, hesap silmede temizlenir.
- Task 3: Ruling: ilk çöp temizliği yalnız önbellekten değil sunucudan gelen ilk anlık görüntüde çalışır — önbellekteki eski listeyle yanlış/eksik silme olmasın — maliyet: çevrimdışı açılışta temizlik bir sonraki çevrimiçi açılışa kalır.
- Task 3: Ruling: statusPatch dönüş tipi Partial<Pick<Book,'status'|'startedAt'|'finishedAt'>> yapıldı — updateBook yamasına tip uyumu — maliyet: yok.
- Task 3: Ruling: test yardımcıları Storage'da uygulamanın kovasını (gs://demo-kitapligim.appspot.com) kullanır — rules-unit-testing varsayılanı gs://demo-kitapligim farklı kovaydı — maliyet: yok.
- Task 4: Ruling: liste listenin cihazdaki küçük bir kopyasından (localStorage `kitapligim.books.{uid}`) hemen çizilir, Firestore gelince güncellenir; çıkışta/hesap silmede/oturum kapanınca silinir — 1.000 kitapta Firestore önbellek okuması ~1,1 sn sürüyordu, ilk satır 1.778 ms'ydi (hedef ≤ 1.500) — maliyet: cihazda ikinci bir kopya (çıkışta silinir; e2e doğrular), anlık eski görüntü.
- Task 4: Ruling: ilk 40 satır hemen, kalanı bir sonraki görevde çizilir; library.books $state.raw — 1.000 bileşenin ilk çizimi ~460 ms — maliyet: yok.
- Task 4: Ruling: arama süresi testi 3 ölçümün ortancasını alır — paralel e2e koşusunda tek ölçüm 200 ms'e sıçradı, tek başına 66–121 ms — maliyet: tek seferlik yavaşlık yakalanmaz.
- Task 4: Ruling: raf seçici Task 9'a kaldı (raf deposu orada); detay rotası için yer tutucu sayfa eklendi (Task 5 doldurur); test:e2e:emu artık storage emülatörünü de açar (hesap silme kapakları da siliyor) — maliyet: yok.
- Task 5: Ruling: kit `paths.relative=false` — /kitap/{id} doğrudan açılınca (yenileme, paylaşılan bağlantı) dosyalar /kitap/_app/... diye aranıp 404 veriyordu; canlıda da kırılırdı; deep-link e2e eklendi — maliyet: yok (alt dizine kurulum yok).
- Task 5: Ruling: liste süzmede tam liste tek `hidden` ile gizlenir, sonuçlar ayrı listede çizilir — 999 satırı tek tek gizlemek/silmek ~320 ms'lik çizim karesi doğuruyordu; şimdi çizim dahil 27–45 ms; arama testi çizim karesini de ölçer, ölçümler arası liste oturtulur — maliyet: süzme açıkken iki liste DOM'da.
- Task 5: Ruling: detay yazmaları (write.ts) tembel import — statik import Firestore'u ilk yüke çekiyordu (271 KB) — maliyet: ilk dokunuşta küçük gecikme.
- Task 5: Ruling: Toast genel bir depo (`toast.svelte.ts`) + AppShell'de tek Toast — çöpe atınca liste sayfasına geçildiği için bildirim sayfa değişiminden sağ çıkmalı — maliyet: yok. Raf çipleri Task 9'a; Düzenle rotası Task 6'ya kadar "yakında" yer tutucu.
- Task 6: Ruling: düzenleme yalnız değişen alanları yazar (diffInput, form açıldığı andaki hâle göre) — başka cihazın aynı anda değiştirdiği alanlar ezilmesin (spec'in alan bazlı yazma ilkesi) — maliyet: yok.
- Task 6: Ruling: ekle/düzenle sayfası açılınca yazma modülü ve detay rotası kodu önceden yüklenir (preloadCode) — çevrimdışıyken kaydedince detaya geçiş, kod indirilmemişse başarısız oluyordu (masaüstü e2e) — maliyet: birkaç KB erken indirme.
- Task 6: Ruling: TextField'a isteğe bağlı id eklendi (ilk hatalı alana odak için) — maliyet: yok. Raflar alanı raf deposu boşken gizli (Task 9 bağlar); kapak alanı Task 7'de.
- Task 7: Ruling: WebP kodlayamayan tarayıcı (iOS Safari canvas) için JPEG yedeği: thumb.jpg/full.jpg, image/jpeg, aynı boyut sınırları; storage.rules ve kural testi buna göre — spec yalnız WebP diyordu ama hedef kitle mobil, iPhone'da kapak hiç yüklenemezdi — maliyet: iki ek dosya adı, kurallarda biraz daha geniş yüzey.
- Task 7: Ruling: test görseli depoya ikili dosya olarak konmadı; e2e sırasında tarayıcıda 3000×4000 JPEG (>1 MB) ve sahte HEIC baytları üretilir — maliyet: yok.
- Task 7: Ruling: dosya seçilir seçilmez çözme denenir; çözülemezse mesaj alanın altında, dosya bırakılır ve kitap kapaksız kaydedilir; sığmayan kapakta kalite kademeli düşürülür — maliyet: yok.
- Task 7: Ruling: Kaydet düğmesi telefonda alt sekme çubuğunun üstünde yapışık — uzun formda düğme sekme çubuğunun altında kalıyordu (mobil e2e) — maliyet: yok. (test:e2e:emu storage'ı Task 4'te zaten açmıştı.)
- Task 8: Ruling: onay için yeniden kullanılabilir ConfirmDialog (yerel <dialog>); profilde yeni "Kitaplık" kartında "Çöp kutusu · N" — maliyet: yok. Süresi dolan çöp testi ilk koşuda geçti (davranış Task 3'te yazılmıştı); kapak silmeyi de doğrular.
- Task 9: Ruling: raf deposu `shelves.svelte.ts` (rune'lu, Firestore tembel), saf mantık `shelves-logic.ts` (nextOrder, sortShelves, swapTarget, shelfNameError) — plan `shelves.ts` diyordu; rune için .svelte.ts gerekli — maliyet: yok. Raflar sayfası masaüstü yan menüde ve profilde; telefonda alt sekme yok (5 sekme dolu).
- Task 9: Ruling: hesap silmede alt koleksiyonlar paralel silinir; e2e hesap silme bekleme süresi 20 sn — yeniden kimlik doğrulamadan sonra emülatörde ilk sorgu ~4 sn sürüyor (akış yeniden kuruluyor), sıralı silme 5 sn'yi aşıyordu — maliyet: yok.
- Task 9: Ruling: 1.000 kitap testinde yenilemeden önce hızlı açılış kopyasının yazılması beklenir — kopya 800 ms gecikmeli yazıldığından yük altında test kopyasız ölçüm yapabiliyordu — maliyet: yok.
- Final: Ruling: Minor 5 (gizli kaldığın sayfa/tarih hatası kaydı engelliyor) Important'a yükseltildi — kullanıcı mesajsız kaydedemiyordu — maliyet yok
- Final: Ruling: I5 (kapak değişince eski adres) emülatörde yeniden üretilemedi; e2e testi düzeltmesiz geçti (üzerine yazma yeni belirteç üretiyor) — test koruma olarak eklendi, kod değişmedi — maliyet: canlı Storage farklı davranırsa kapak değişikliği eski görüntüyü gösterebilir; önizlemede elle denenmeli

### Ertelenen küçük bulgular

- cihaz saati 30+ gün ileri ise çöp temizliği erken silebilir
- kapak silme hatası yutulunca dosya belirteçli adresle okunabilir kalır
- formda 21+ raf seçimi kurallarda reddedilir, yalnız genel bildirim
- kurallarda authors/shelfIds öğelerinin tip/uzunluk denetimi yok
- raf silme bayat listede/çevrimdışında yarım kalabilir
- çıkıştan sonra süren kapak yüklemesi Firestore'u yeniden açabilir
- liste arama durumu (sessionStorage) çıkışta temizlenmiyor
- düzenle sayfası aynı bileşende başka [id]'ye geçerse eski initial kullanılır
- coverUrlExternal her https adresini kabul eder, CSP dışı kapaklar yer tutucu görünür
- kapak yer tutucusunda uzun Türkçe sözcük harf ortasından bölünüyor ("Tutu/nama/yanla/r")

## Aşama 3

### Kararlar

- Task 1: Ruling: plan örnek ISBN'i 978-605-360-108-2 sağlaması geçersizdi; testlerde 978-0-306-40615-7 kullanıldı, plan güncellendi — maliyet yok
- Task 3: Ruling: ISBN aramasında tek sonuç kendiliğinden forma gelir (seçim düğmesi yok); çift ISBN uyarısı BookForm'un duplicateOf özelliğiyle hem katalogdan gelen hem elle yazılan ISBN için çalışır — maliyet: yok. Not: e2e önce yazıldı ama derleme meşgulken ilk kez arayüzden sonra koşuldu (RED gözlenmedi); iki test hatası test tarafındaydı (sunucu yazması beklenmiyordu, tek sonuç kendiliğinden seçiliyor).
- Task 4: Ruling: aynı ISBN kamerada durdukça tekrar bildirilmez; ancak 3 sn görünmeyip yeniden okutulursa bildirilir (plan: 3 sn içinde ikinci kez değil) — seri modda kitap kamerada beklerken çift kayıt olmasın — maliyet: yok
- Task 4: Ruling: kamera izni yoksa/kamera yoksa ScannerView mesajı + Kapat; kapatınca katalog alanı odaklanır — maliyet: yok. İlk yük 119,8 KB (Aşama 2 sonu 115,3; artış Aşama 2 düzeltmeleri + ISBN eşleme), ZXing ayrı tembel parça.
- Task 4: Ruling: Kapat/izin testleri scan-camera.spec.ts'te kitapsız videoyla — tek videoda tarayıcı kitabı okuyup kendiliğinden kapanabiliyordu (masaüstünde kararsız) — maliyet: yok
- Task 5: Ruling: Geri al kitabı kalıcı silmek yerine çöpe atar — yumuşak silme ilkesi ve Aşama 2 inceleme kuralı (çöpte olmayan kitap yalnız yeni girişle silinir) — maliyet: yanlış eklenen kitap 30 gün çöpte görünür
- Task 5: Ruling: geri alınan ve katalogda bulunmayan ISBN o oturumda tekrar okutulunca yeni satır/kitap oluşturmaz; bağlantı yokken okutulan yeniden denenir (aynı satır) — kitap genelde kameranın önünde kalıyor — maliyet: geri alınanı yeniden eklemek için Ekle sayfası gerekir
- Task 5: Ruling: durum yazıları renkli değil (renkli nokta + metin) — durum renkleri yalnız simge için ≥3:1, yazı için AA değil — maliyet: yok
- Task 6: Ruling: mobil form testinde yapışık Kaydet çubuğu Okundu tıklamasını kesiyordu; html scroll-padding denendi (yapışık düğmeyi kaydırırken sayfa oynadı, 15 mobil hata) ve geri alındı; yerine form alanlarına scroll-margin-bottom — kullanıcıda da odaklanan alan çubuğun altında kalmaz — maliyet: yok
- Task 6: Ruling: kapak değiştirme testi sunucu belgesini yoklayarak bekler (ekran yazmadan önce değişebiliyor) — test zamanlaması, ürün davranışı değil — maliyet: yok
- Task 6: Ruling: Aşama 3 tam e2e koşusu Aşama 4 doğrulamasıyla birleştirildi (aynı takım, Windows'ta --grep-invert tırnak sorunu) — maliyet: Aşama 3'ün ayrı "iki kez yeşil" kaydı yok
- Final: fixed I2 tek ISBN'lik tekrar bastırma (iki kitapta sürekli titreşim) — Map ile her ISBN ayrı; Ruling: otomatik testi yok (sahte kamera kare başına tek barkod üretiyor) — maliyet: gerilemede yakalanmaz
- Final: fixed I3 okutucu gerçek modal değildi — scan-camera.spec "tam ekran okutucu modaldır" (Ruling: test düzeltmeden sonra yazıldı, RED gözlenmedi; tam koşuda doğrulanacak)
- Final: Ruling: inceleme "Declined to judge": kapak adresleri her listede Google/archive.org'a IP gönderir — plan URL saklamayı seçti — maliyet: gizlilik açısından kullanıcı kapakları dış sunucudan görür; ileride kapakları Storage'a kopyalamak düşünülebilir

### Ertelenen küçük bulgular

- /ekle'de ISBN bulunamayınca yazılan alanlar silinir (form ISBN ile yeniden kurulur)
- katalog modülü /ekle parçasında statik (ilk yükte değil)
- seri mod kitaplık yüklenmeden okutulursa çift kayıt olabilir
- iki kaynak da asılı kalırsa 16 sn bekleme
- Safari < 16'da AbortSignal.timeout yok → katalog hep "ulaşılamadı"
- ZXing ana iş parçacığında (düşük telefonda takılma olası)
- /ekle?isbn= yalnız açılışta okunur
- cleanIsbn('ISBN-10: …') "10"u da alır
- profil sayfasında signOutSafely import bloğu arasında; hasPendingWrites zamanlayıcısı temizlenmiyor

## Aşama 4

### Kararlar

- Ruling: notlar düz users/{uid}/notes (bookId alanıyla), spec'teki books/{id}/notes yerine — tek dinleyiciyle tüm notlarda arama, hesap silme düz — maliyet: kitap başına not sorgusu where(bookId) ister (tek alan dizini, otomatik)
- Task 3: Ruling: convert.ts (toNote/toLoan/toPerson) testinden önce yazıldı (oturum sıkıştırması sırasında) — testler sonradan eklendi ve yeşil; RED gözlenmedi — maliyet: dönüştürücüde test edilmemiş dal kalabilir
- Task 2: Ruling: kural testleri ve kurallar Aşama 3 e2e koşusu emülatör portlarını tutarken yazıldı; kurallar testlerden önce yazıldı, RED gözlenmedi — maliyet: test bir kuralı yakalamıyor olabilir (son incelemede bakılacak)
- Task 3: Ruling: hesap silme ve kalıcı silme kodu entegrasyon testi koşulmadan önce yazıldı (emülatör meşguldü); RED yerine mutasyonla doğrulandı — maliyet: yok denecek kadar az
- Task 4/5: Ruling: notlar ve ödünç arayüzü tek committe — ikisi de detay sayfasını ve aynı e2e koşusunu paylaşıyor — maliyet: inceleme ayrımı biraz zorlaşır
- Task 4/5: Ruling: e2e testleri (notes.spec, loans.spec) arayüzden önce yazıldı ama ilk kez arayüzden sonra koşuldu (RED gözlenmedi) — maliyet: test yanlış şeyi ölçüyor olabilir; son incelemede bakılacak
- Task 4/5: Ruling: not fotoğrafları formdan çıkınca arka planda yüklenir (kapak deseni), not hemen kaydedilir; düzenlemede fotoğraf kaldırılabilir; en çok 6 — maliyet: yükleme yarıda kalırsa notta fotoğraf eksik kalır (bildirim gösterilir)
- Task 4/5: Ruling: "Ödünçte" çipi yalnız ödünçte kitap varken (ya da seçiliyken) görünür; liste görünümü 'lent' durumunu saklar — maliyet: yok
- Task 4/5: Ruling: ödünç formunda verdiğin gün ileri tarih olamaz, iade tarihi verdiğin günden önce olamaz (plan söylemiyordu) — maliyet: yok
- Task 4/5: Ruling: ilk yük ölçüsü 119,8 → 140,0 KB (≤150): betik bütün sayfa düğümlerini sayıyor, yeni 6 rota + bileşenler — Aşama 5 için bütçe sıkı — maliyet: Aşama 5'te sayfa eklerken sınır aşılabilir
- Task 6: Ruling: tam doğrulama — static 0, rules 2/2 yeşil, e2e1 2 hata (cf97794'te düzeltildi), e2e2 110/113: notes foto, notes çevrimdışı, signout-pending (masaüstü) — bu sırada aynı makinede vitest/check koşuyordu; üçü tek başına --repeat-each=2 ile 4/4 yeşil (rerun.log). Yük altında kırılganlık olarak kaydedildi; iki tam yeşil koşu Aşama 5 doğrulamasında (aynı testler dahil) aranacak — maliyet: gerçek bir yarış gizlenmiş olabilir (fotoğraf testinde ikinci okumada photoPaths boş göründü)
- Final: fixed I2 kişiler gelmeden ödünç verme çift kişi açabiliyordu — loans.loaded iki dinleyici de gelince true — Ruling: RED gözlenmedi (anlık sıralama deterministik üretilemiyor); kod incelemesiyle — maliyet: düşük
- Final: Ruling: I5 not fotoğrafında küçük boyut ayrımı (spec §5) bu turda yapılmadı; yalnız dokununca tam boyut yeni sekmede açılır — iki boyut kural, Storage yolu ve göç ister — maliyet: çok fotoğraflı kitapta detay sayfası mobil veride MB'larca iner

### Ertelenen küçük bulgular

- kalıcı silme çevrimdışı yarıda kalırsa notlar sunucuda sahipsiz kalabilir
- kapak yükleme yardımcısında da çıkış koruması yok
- eşzamanlı yüklemelerde 6 fotoğraf sınırı aşılabilir; ilk hatada kalan dosyalar denenmez
- "now" sayfa açılışında donar; gece yarısından sonra "Gecikti" görünmez; LoanCard formatDay new Date(0)
- iki çevrimdışı cihazdan aynı kitap iki kez ödünç verilirse eski kayıt aktif kalır
- seri okutmada doğrulamadan geçemeyen katalog kaydı "Katalogda yok" gösterir
- notes-loans entegrasyon testinde ödünç/kişi silme ve n9 fotoğrafı doğrulanmıyor
- kurallarda photoPaths öğe tipi, bookId değişmezliği ve bazı ret durumları test edilmiyor
- ödünç sayfasında çöpteki kitap normal başlık gibi görünür

## Aşama 5

### Kararlar

- Ruling: kurallarda createdAt == request.time → createdAt <= request.time (beş koleksiyon) — yedekten geri yüklenen kayıtlar özgün tarihini ve "Son eklenen" sırasını korur; Aşama 1 testindeki "istemci createdAt reddedilir" beklentisi "gelecek createdAt reddedilir" oldu — maliyet: kullanıcı kendi kaydını geriye tarihleyebilir (yalnız kendi verisi, zararsız)
- Task 3: Ruling: backup-io.ts ve profil Yedek kartı (BackupCard.svelte) testlerden önce yazıldı (emülatör Aşama 4 doğrulamasıyla meşguldü); entegrasyon ve e2e ilk kez koddan sonra koşuldu, RED gözlenmedi — maliyet: test yanlış şeyi ölçüyor olabilir
- Task 3: Ruling: geri yüklemede var olan kayıt merge ile yazılır, createdAt'e dokunulmaz (kurallar değiştirmeye izin vermez); yeni kayıtta createdAt yedekten (ileri tarihse sunucu zamanı) — maliyet: yok
- Task 3: Ruling: CSV içe aktarma yazmaları beklemez (çevrimdışı kuyruk), JSON geri yükleme çevrimiçi ister (parti onayı beklenir) — maliyet: çevrimdışı CSV yüklemesi uzun kuyruk oluşturabilir
- Task 3: Ruling: kart profil sayfası içinde ayrı bileşen (BackupCard.svelte), backup modülleri tıklanınca yüklenir — ilk yük büyümesin — maliyet: yok
- Task 2: Ruling: vurgu adları Deniz/Kehribar/Orman; deniz mevcut tema vurgusu; renkler: kehribar #8A4A0F/#F0B866, orman #2E6B45/#8ED3A5 (hepsi zemin ve yüzeyde ≥ 5,2:1) — maliyet: yalnız görsel tercih
- Task 1: Ruling: rota grubu (kitaplik) açıp sayfaları taşımak yerine (app)/+layout masaüstünde (≥1024, matchMedia) ana sayfa ve /kitap/[id]/** için listeyi sol sütunda çizer; liste BookList.svelte'ye çıktı — 29 resolve çağrısına dokunmadan aynı davranış — maliyet: düzen route.id önekine bağlı
- Task 1: Ruling: masaüstü bölme e2e testi koddan önce yazıldı ama ilk kez koddan sonra koşuldu (emülatör meşguldü), RED gözlenmedi — maliyet: test yanlış şeyi ölçüyor olabilir
- Task 4: Ruling: axe testi giriş sonrası 12 sayfada × açık/koyu × telefon/masaüstü; ciddi/kritik bulgu çıkmadı, düzeltme gerekmedi; animasyonlar için 900 ms bekleme — maliyet: animasyon ortası kontrast yanlış ölçülürse gözden kaçar
- Task 5: Ruling: Lighthouse ölçüm makinesi yavaş (benchmarkIndex 620–820); varsayılan 4× CPU ile /giris 87–90, Lighthouse'un CPU ayarı belgesine göre 2× ile 97–100 — ikisi de docs/perf'e yazıldı; LCP her iki ayarda ~1 sn — maliyet: gerçek orta seviye telefonda puan 90'ın biraz altında kalabilir
- Task 5: Ruling: Auth getAuth → initializeAuth (indexedDB + localStorage kalıcılığı, sessionStorage kalıcılığı bırakıldı); çözücü yalnız Google çağrılarında; getRedirectResult yalnız sessionStorage işareti varken — maliyet: işaret kaybolursa (10 dk'dan uzun Google ekranı) iOS ana ekran yönlendirme dönüşünde oturum yine onAuthStateChanged ile gelir ama hesap silme onayı yeniden sorulmaz
- Task 5: Ruling: oturum izi (localStorage kitapligim.session) yoksa giriş sayfaları Auth'u beklemeden çizilir, Auth boşta (en geç 2 sn) açılır; giriş denemesi Auth'u hemen açar — maliyet: izi olmayan oturumlu kullanıcı (1.x'ten gelen, depolamayı silen) bir an giriş formunu görüp yönlendirilir
- Task 5: Ruling: giriş kartı animasyonu saydamlıksız (yalnız yükselme) — yazı ilk çizimde okunur; LCP 3,1 → 1,0 sn — maliyet: yalnız görsel
- Task 5: Ruling: önbellekli kitaplık Lighthouse ile ölçülemez (giriş), Playwright + CDP (4× CPU, 1,6 Mbps) ile LCP ölçülür (PERF=1 ile koşan test) — ortanca 1488 ms (sınır 1500, makine yavaş, bir ölçümde 1524) — maliyet: sınırda; gerçek cihazda ölçülmedi
- Task 6: Ruling: ana sayfaların kodu (11 rota) giriş sonrası 800 ms'de önceden indirilir (39d490b) — çevrimdışı gezinmede "500" görünmesin; çift kapak görseli için e2e .last() — maliyet: ilk açılışta ~birkaç yüz KB ek indirme (boşta)
- Final: Ruling: I2 için inceleyicinin önerdiği boşta getRedirectResult ısınması uygulanmadı — denendi: Firebase bekleyen yönlendirme yoksa çözücüyü başlatmadan döner (iframe inmez, e2e hata ayıklamasıyla görüldü); çözücüyü initializeAuth'a geri koymak mobilde TBT'yi geri getirir — maliyet: engellenen pencere yerine sayfa Google'a gider (kullanıcı için bir ek sayfa geçişi)
- Final: fixed I3 yönlendirme işareti kaybolursa yönlendirmeyle giriş kayboluyordu — getRedirectResult her açılışta sorulur (bekleyen yönlendirme yoksa ucuz, iframe yok), işaret yalnız hatanın gösterilip gösterilmeyeceğini belirler; google.ts yorumu düzeltildi — ayrı test yok (yönlendirme dönüşü emülatörde kurulamıyor), her e2e açılışı bu yoldan geçer — Ruling: kanıt testi yok — maliyet: dönüş yolu yalnız gerçek cihazda doğrulanır (yayın listesi §2)
- Final: Ruling: Minor 11 (yayın listesi §4 1.x kapak/fotoğrafları Storage'da arıyordu; Firestore belgeleri) ve Minor 10 (§4 eski sw.js beklentisi) Important'a yükseltildi ve düzeltildi — yayın sırasında "veri kayboldu" sanılmasına yol açar — maliyet: yok
- Final: Ruling: emülatör projesine hookTimeout 30 sn; loans e2e 'Ödünç' bağlantısı exact — iki kırılma test kusuru, ürün kusuru değil — maliyet: yok
- Final: Ruling: (inceleyicinin değerlendirmediği) CSV ayırıcısı ',' — Türkçe Excel tek sütun açar ama içe aktarma ';' ve sekmeyi de okur; plan ',' dedi — maliyet: Excel'de açan kullanıcı "Veri → Metni sütunlara" kullanmalı
- Final: Ruling: (inceleyicinin değerlendirmediği) geri yükleme yeni kayıtları yedekteki eski değerle ezer — onay metninde yazıyor — maliyet: yok

### Ertelenen küçük bulgular

- yedekte 1–9999 dışı yıl Timestamp.fromDate'i parti ortasında kırar (yalnız elle üretilmiş dosya)
- geri yükleme sırasında bağlantı koparsa batch.commit beklemede kalır, düğme döner durur
- raf oluşturma tarihi yedeğe null yazılır (geri yüklemede sunucu zamanı)
- onay penceresi tür bazında sayı yerine toplam gösterir
- CSV'de kurala uymayan satırlar (validateBookInput) hiçbir sayıda raporlanmaz
- CSV Excel gidiş-dönüşü: ISBN bilimsel gösterim, GG.AA.YYYY tarih okunmaz, "Soyad, Ad" bölünür, cp1254 kaydı başlıkları bozar
- yan yana görünümde iki h1 (Masthead + kitap) ve aside main içinde
- masaüstünde ana sayfaya dönünce sekme başlığı önceki kitapta kalır
- BookRow aria-current yalnız /kitap/[id]'de; alt sayfalarda işaretlenmez; kullanılmayan href türetmesi
- App Check, konuk ekranında erken giriş tıklamasından sonra başlar (izleme kipinde sorun değil; zorunlu kılmadan önce bakılmalı)

## Aşama 6

- Ruling: 1.x service worker'ı için "kendini silen" `/sw.js` (kitaplik-* önbelleklerini siler, kaydı kaldırır, açık sekmeleri yeniler) hem `static/` hem `legacy-redirect/` altında — eski telefonlarda 1.x kabuğu takılı kalmasın — maliyet: tarayıcı /sw.js'i yeniden indirmezse çalışmaz; o durumda 2.0'ın kendi service worker'ı 1.x önbelleğini siler (inceleme Minor 10)
- Ruling: eski adres (kitapligim.web.app) yönlendirmesi ayrı `firebase.legacy.json` ile dağıtılır — CI ve ana `firebase.json` değişmez, yanlışlıkla eski siteye 2.0 gitmez — maliyet: yayında ikinci bir komut
- Ruling: önizleme kanalı canlı (1.x) kurallarla konuşur; önizlemede yalnız giriş ve görünüm denenir, işlevler emülatörde (inceleme I6 ile netleşti) — maliyet: işlevlerin canlı Firebase'de ilk denemesi geçişten sonra
- Ruling: kurallar ve barındırma aynı komutla dağıtılır — 2.0 kuralları 1.x yollarını salt okunur yapar, kurallar önce giderse açık 1.x sekmeleri kayıt yapamaz — maliyet: geçiş anında açık 1.x sekmesinin son değişikliği reddedilebilir (geri dönüş §5)
- Ruling: Google OAuth yönlendirme adresleri yayın listesine eklendi (inceleme I7) — authDomain sayfa adresi olduğu için gerekli — maliyet: yok
