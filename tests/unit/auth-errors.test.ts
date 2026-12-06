import { expect, test } from 'vitest';
import { authErrorMessage } from '#lib/auth/errors.ts';

test('bilinen hata kodları Türkçe mesaja çevrilir', () => {
	expect(authErrorMessage('auth/invalid-credential')).toBe('E-posta veya şifre hatalı.');
	expect(authErrorMessage('auth/wrong-password')).toBe('E-posta veya şifre hatalı.');
	expect(authErrorMessage('auth/email-already-in-use')).toBe(
		'Bu e-postayla zaten bir hesap var. Giriş yapmayı dene.'
	);
	expect(authErrorMessage('auth/account-exists-with-different-credential')).toBe(
		'Bu e-posta başka bir yöntemle kayıtlı. E-posta ve şifrenle giriş yap.'
	);
	expect(authErrorMessage('auth/too-many-requests')).toBe(
		'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.'
	);
	expect(authErrorMessage('auth/network-request-failed')).toBe(
		'İnternet bağlantısı yok. Bağlanınca tekrar dene.'
	);
});

test('kullanıcının kapattığı pencere hata sayılmaz', () => {
	expect(authErrorMessage('auth/popup-closed-by-user')).toBeNull();
});

test('bilinmeyen kod genel mesaj verir', () => {
	expect(authErrorMessage('auth/bilinmeyen')).toBe('Bir şeyler ters gitti. Tekrar dene.');
});
