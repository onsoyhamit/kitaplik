/** Şifre kuralı: en az 8 karakter, en az bir harf (Türkçe dahil) ve bir rakam. */
export function validatePassword(pw: string): string | null {
	if (pw.length < 8) return 'Şifre en az 8 karakter olmalı.';
	if (!/\p{L}/u.test(pw)) return 'Şifre en az bir harf içermeli.';
	if (!/\d/.test(pw)) return 'Şifre en az bir rakam içermeli.';
	return null;
}
