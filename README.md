# Kitaplığım 2.0

Kişisel kitaplık uygulaması: kitaplar, okuma durumu, notlar ve ödünç takibi. Telefona kurulabilen, çevrimdışı çalışan bir web uygulaması (PWA).

> Bu dal (`v2`) yeniden yazım aşamasındadır. Tasarım: `docs/plan/2026-12-06-yeniden-tasarim.md`.

## Geliştirme

Gereksinimler: Node.js ≥ 20. Emülatör gerektiren testler için ayrıca Java 11+ (Firebase CLI `npm install` ile gelir).

```bash
npm install
cp .env.example .env      # değerleri doldur
npm run dev               # http://localhost:5173
```

| Komut | Ne yapar |
|---|---|
| `npm run check` | Tip denetimi |
| `npm run lint` | Biçim ve lint |
| `npm test` | Birim testleri |
| `npm run test:rules` | Firebase emülatörüyle kural ve entegrasyon testleri |
| `npm run test:e2e` | Playwright uçtan uca testler (telefon + masaüstü); emülatör yoksa giriş gerektirenler atlanır |
| `npm run test:e2e:emu` | Uçtan uca testlerin tamamı, Firebase emülatörüyle |
| `npm run build` | `build/` klasörüne üretim çıktısı |
| `npm run bundle` | İlk yük bütçesi (≤ 160 KB gzip); `build` sonrası |
| `npm run emulators` | Emülatörleri elle başlatır (arayüz: http://localhost:4000) |

`PUBLIC_USE_EMULATORS=true` ile derlenen uygulama yalnız yerel emülatörlere bağlanır; canlı projeye dokunmaz.
