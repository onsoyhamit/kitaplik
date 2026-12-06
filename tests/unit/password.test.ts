import { expect, test } from 'vitest';
import { validatePassword } from '#lib/auth/password.ts';

test('geçerli şifre', () => {
	expect(validatePassword('abc12345')).toBeNull();
	expect(validatePassword('çşğüöı12')).toBeNull();
});

test('kısa şifre', () => {
	expect(validatePassword('ab1')).toBe('Şifre en az 8 karakter olmalı.');
});

test('rakamsız şifre', () => {
	expect(validatePassword('abcdefgh')).toBe('Şifre en az bir rakam içermeli.');
});

test('harfsiz şifre', () => {
	expect(validatePassword('12345678')).toBe('Şifre en az bir harf içermeli.');
});
