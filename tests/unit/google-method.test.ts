import { describe, expect, test } from 'vitest';
import { markRedirectPending, pickGoogleMethod, takeRedirectPending } from '#lib/auth/google.ts';

test('iOS ana ekran uygulamasında yönlendirme kullanılır', () => {
	expect(pickGoogleMethod(true, true)).toBe('redirect');
});

test('diğer durumlarda açılır pencere', () => {
	expect(pickGoogleMethod(false, true)).toBe('popup');
	expect(pickGoogleMethod(true, false)).toBe('popup');
	expect(pickGoogleMethod(false, false)).toBe('popup');
});

describe('bekleyen yönlendirme işareti', () => {
	const mem = () => {
		const m = new Map<string, string>();
		return {
			getItem: (k: string) => m.get(k) ?? null,
			setItem: (k: string, v: string) => void m.set(k, v),
			removeItem: (k: string) => void m.delete(k)
		};
	};
	test('işaret yoksa yönlendirme sonucu sorulmaz', () => {
		expect(takeRedirectPending(mem(), 1000)).toBe(false);
	});
	test('işaret bir kez alınır', () => {
		const s = mem();
		markRedirectPending(s, 1000);
		expect(takeRedirectPending(s, 2000)).toBe(true);
		expect(takeRedirectPending(s, 2000)).toBe(false);
	});
	test('10 dakikadan eski işaret geçersiz', () => {
		const s = mem();
		markRedirectPending(s, 0);
		expect(takeRedirectPending(s, 11 * 60_000)).toBe(false);
	});
});
