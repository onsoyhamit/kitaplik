# Kitaplığım 2.0

Kişisel kitaplık uygulaması: kitaplar, okuma durumu, notlar ve ödünç takibi. Telefona kurulabilen, çevrimdışı çalışan bir web uygulaması (PWA).

> Bu dal (`v2`) yeniden yazım aşamasındadır. Tasarım: `docs/plan/2026-12-06-yeniden-tasarim.md`.

## Geliştirme

Gereksinimler: Node.js ≥ 20. Güvenlik kuralı testleri ve emülatör için ayrıca Java 11+ ve Firebase CLI.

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
| `npm run test:e2e` | Playwright uçtan uca testler (telefon + masaüstü) |
| `npm run build` | `build/` klasörüne üretim çıktısı |
