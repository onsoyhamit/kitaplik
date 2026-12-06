/**
 * Google girişi yönlendirmesinin iOS/Safari'de çalışması için authDomain sayfanın kendi adresi olmalı
 * (WebKit üçüncü taraf depolamayı engeller). Firebase Hosting her adreste /__/auth/ yardımcılarını sunar;
 * önizleme kanalları da dahil. Hosting dışı adreste (yerel geliştirme) yapılandırılmış değer kalır.
 */
export function resolveAuthDomain(configured: string, host: string): string {
	return /\.(web\.app|firebaseapp\.com)$/.test(host) ? host : configured;
}
