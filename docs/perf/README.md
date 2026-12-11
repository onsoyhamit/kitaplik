# Performans ölçümleri (Aşama 5)

Ölçüm: 2026-12-07, emülatörlü derleme (`PUBLIC_USE_EMULATORS=true`), `vite preview`, Lighthouse 13.7.0 (mobil profil, simüle yavaşlatma).
Yeniden ölçmek için:

```
npx firebase emulators:exec --only auth,firestore,storage --project demo-kitapligim "bash scripts/perf.sh"
```

## Ölçüm makinesi

Lighthouse bu makineyi beklediğinden yavaş buluyor (benchmarkIndex 620–820; uyarı: "The tested device appears to have a slower CPU than Lighthouse expects").
Varsayılan 4× CPU yavaşlatması bu makinede gerçek orta seviye telefondan daha yavaş bir cihazı taklit ediyor. Bu yüzden iki sonuç da yazıldı:
Lighthouse'un [CPU yavaşlatma ayarı belgesine](https://github.com/GoogleChrome/lighthouse/blob/main/docs/throttling.md#cpu-throttling) göre bu seviyedeki makine için 2× önerilir.

## Giriş ekranı (`/giris`, ilk ziyaret)

| Ayar | Performans | Erişilebilirlik | En iyi uygulamalar | LCP | TBT |
|---|---|---|---|---|---|
| Varsayılan (4× CPU) | 87 / 89 / 90 | 100 | 100 | 0,98–1,02 sn | 430–530 ms |
| Makineye göre ayarlı (2× CPU) | 100 / 97 / 99 | 100 | 100 | 0,94–1,01 sn | 60–190 ms |

Bu aşamada yapılan iyileştirmeler (öncesi: 4× CPU'da 73–77 puan, TBT 1,1–1,6 sn, LCP 3,1 sn):

- Firebase Auth `getAuth` yerine `initializeAuth` ile açılır; Google'ın `gapi` iframe betiği (≈ 0,8 sn ana iş parçacığı) yalnız Google ile girişte iner.
- Bu cihazda oturum izi yoksa giriş sayfaları Auth'u beklemeden çizilir; Auth tarayıcı boşa çıkınca açılır.
- Giriş kartı saydamlıktan gelmez (yalnız yükselir): yazı ilk çizimde okunur.

## Önbellekli kitaplık (giriş yapılmış, 200 kitap, yeniden açılış)

Lighthouse giriş gerektiren sayfayı ölçemediği için Playwright ile ölçülür (`tests/e2e/perf-library.spec.ts`, `PERF=1`):
Pixel 7 öykünmesi, 4× CPU, 1,6 Mbps / 150 ms ağ, üç yeniden yükleme. Sonuç `library-cached.json` dosyasında.

| Koşu | LCP |
|---|---|
| Son ölçüm | 1028 / 1488 / 1488 ms (ortanca 1488 ms, sınır 1500 ms) |

## İlk yük

`npm run bundle`: ilk yük JS 159,2 KB gzip (sınır 160 KB; 2026-12-11, İngilizce desteği ve tanıtım turuyla).
