import { describe, expect, it, test } from 'vitest';
import { emulatorHost, readFirebaseConfig } from '#lib/firebase/config.ts';

const fullEnv = {
	PUBLIC_FIREBASE_API_KEY: 'key',
	PUBLIC_FIREBASE_AUTH_DOMAIN: 'kitapligim55.firebaseapp.com',
	PUBLIC_FIREBASE_PROJECT_ID: 'kitapligim55',
	PUBLIC_FIREBASE_STORAGE_BUCKET: 'kitapligim55.firebasestorage.app',
	PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '1',
	PUBLIC_FIREBASE_APP_ID: '1:1:web:1'
};

test('eksik anahtar adını söyler', () => {
	expect(() => readFirebaseConfig({ PUBLIC_FIREBASE_API_KEY: 'x' })).toThrow('PUBLIC_FIREBASE_PROJECT_ID');
});

test('boş değer de eksik sayılır', () => {
	expect(() => readFirebaseConfig({ ...fullEnv, PUBLIC_FIREBASE_APP_ID: '  ' })).toThrow(
		'PUBLIC_FIREBASE_APP_ID'
	);
});

test('tam yapılandırmayı döndürür', () => {
	const c = readFirebaseConfig(fullEnv);
	expect(c.projectId).toBe('kitapligim55');
	expect(c.apiKey).toBe('key');
	expect(c.storageBucket).toBe('kitapligim55.firebasestorage.app');
	expect(c.appId).toBe('1:1:web:1');
});

describe('emulatorHost', () => {
	it('sayfa telefondan ağ adresiyle açılınca emülatöre de o adresle bağlanır', () => {
		expect(emulatorHost('192.168.1.105')).toBe('192.168.1.105');
	});
	it('adres bilinmiyorsa localhost kullanır', () => {
		expect(emulatorHost('')).toBe('localhost');
		expect(emulatorHost(undefined)).toBe('localhost');
	});
});
