import { expect, test } from 'vitest';
import { guardRoute, guestFirst } from '#lib/auth/guard.ts';

test('yüklenirken yönlendirme yok', () => {
	expect(guardRoute('loading', '/')).toBeNull();
	expect(guardRoute('loading', '/giris')).toBeNull();
});

test('çıkış yapmış kullanıcı misafir sayfalarına gider', () => {
	expect(guardRoute('signedOut', '/')).toBe('/giris');
	expect(guardRoute('signedOut', '/profil')).toBe('/giris');
	expect(guardRoute('signedOut', '/dogrula')).toBe('/giris');
	expect(guardRoute('signedOut', '/kayit')).toBeNull();
	expect(guardRoute('signedOut', '/giris')).toBeNull();
	expect(guardRoute('signedOut', '/sifre-sifirla')).toBeNull();
});

test('doğrulanmamış kullanıcı doğrulama sayfasında kalır', () => {
	expect(guardRoute('unverified', '/')).toBe('/dogrula');
	expect(guardRoute('unverified', '/giris')).toBe('/dogrula');
	expect(guardRoute('unverified', '/dogrula')).toBeNull();
});

test('giriş yapmış kullanıcı uygulamaya gider', () => {
	expect(guardRoute('signedIn', '/giris')).toBe('/');
	expect(guardRoute('signedIn', '/kayit')).toBe('/');
	expect(guardRoute('signedIn', '/dogrula')).toBe('/');
	expect(guardRoute('signedIn', '/profil')).toBeNull();
	expect(guardRoute('signedIn', '/')).toBeNull();
});

test('sondaki eğik çizgi fark etmez', () => {
	expect(guardRoute('signedIn', '/giris/')).toBe('/');
	expect(guardRoute('signedOut', '/kayit/')).toBeNull();
});

test('bu cihazda oturum izi yoksa giriş sayfaları oturum beklenmeden çizilir', () => {
	expect(guestFirst('loading', '/giris', false)).toBe(true);
	expect(guestFirst('loading', '/kayit/', false)).toBe(true);
});

test('oturum izi varsa ya da sayfa giriş sayfası değilse beklenir', () => {
	expect(guestFirst('loading', '/giris', true)).toBe(false);
	expect(guestFirst('loading', '/', false)).toBe(false);
	expect(guestFirst('loading', '/dogrula', false)).toBe(false);
	expect(guestFirst('signedOut', '/giris', false)).toBe(false);
});
