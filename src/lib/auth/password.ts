import { t } from '#lib/i18n/index.ts';
/** Şifre kuralı: en az 8 karakter, en az bir harf (Türkçe dahil) ve bir rakam. */
export function validatePassword(pw: string): string | null {
	if (pw.length < 8) return t('Şifre en az 8 karakter olmalı.');
	if (!/\p{L}/u.test(pw)) return t('Şifre en az bir harf içermeli.');
	if (!/\d/.test(pw)) return t('Şifre en az bir rakam içermeli.');
	return null;
}
