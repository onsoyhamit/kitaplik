import { expect, test } from 'vitest';
import { isDisposableEmail } from 'disposable-email-domains-js';
import { authErrorMessage } from '../../src/lib/auth/errors.ts';

// Hazır liste güncellenince gerçek kullanıcıların sağlayıcıları engellenmeye başlarsa bu test yakalar.
test('sık kullanılan sağlayıcılar engellenmez, bilinen geçici adresler engellenir', () => {
	const ok = [
		'gmail.com',
		'hotmail.com',
		'outlook.com',
		'outlook.com.tr',
		'hotmail.com.tr',
		'yahoo.com',
		'icloud.com',
		'yandex.com',
		'mynet.com',
		'proton.me',
		'protonmail.com',
		'ogr.edu.tr',
		'privaterelay.appleid.com',
		'test.dev'
	];
	expect(ok.filter((d) => isDisposableEmail(`ali@${d}`))).toEqual([]);
	const bad = ['mailinator.com', 'guerrillamail.com', '10minutemail.com', 'yopmail.com', 'MAILINATOR.COM '];
	expect(bad.filter((d) => !isDisposableEmail(`ali@${d}`))).toEqual([]);
});

test('geçici adres için anlaşılır bir mesaj gösterilir', () => {
	expect(authErrorMessage('app/disposable-email')).toBe(
		'Geçici (tek kullanımlık) e-posta adresiyle kayıt olunamıyor. Kendi e-postanı yaz.'
	);
});
