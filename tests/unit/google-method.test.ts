import { expect, test } from 'vitest';
import { pickGoogleMethod } from '#lib/auth/google.ts';

test('iOS ana ekran uygulamasında yönlendirme kullanılır', () => {
	expect(pickGoogleMethod(true, true)).toBe('redirect');
});

test('diğer durumlarda açılır pencere', () => {
	expect(pickGoogleMethod(false, true)).toBe('popup');
	expect(pickGoogleMethod(true, false)).toBe('popup');
	expect(pickGoogleMethod(false, false)).toBe('popup');
});
