const GOOGLE_HINT = 'Google ile kaydolduysan "Google ile devam et"i kullan.';
const WRONG = `E-posta veya şifre hatalı. ${GOOGLE_HINT}`;

const MESSAGES: Record<string, string | null> = {
	'auth/invalid-credential': WRONG,
	'auth/wrong-password': WRONG,
	'auth/user-not-found': WRONG,
	'auth/invalid-email': 'E-posta adresi geçerli görünmüyor.',
	'auth/missing-password': 'Şifreni yaz.',
	'app/disposable-email': 'Geçici (tek kullanımlık) e-posta adresiyle kayıt olunamıyor. Kendi e-postanı yaz.',
	'auth/weak-password': 'Şifre en az 8 karakter olmalı.',
	'auth/email-already-in-use': `Bu e-postayla zaten bir hesap var. Giriş yap; ${GOOGLE_HINT}`,
	'auth/account-exists-with-different-credential':
		'Bu e-posta başka bir yöntemle kayıtlı. E-posta ve şifrenle giriş yap.',
	'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.',
	'auth/network-request-failed': 'İnternet bağlantısı yok. Bağlanınca tekrar dene.',
	'auth/popup-blocked': 'Tarayıcı giriş penceresini engelledi. Açılır pencerelere izin verip tekrar dene.',
	'auth/requires-recent-login': 'Bu işlem için yeniden giriş yapman gerekiyor.',
	'auth/user-disabled': 'Bu hesap devre dışı bırakılmış.',
	'auth/unauthorized-domain': 'Bu adresten Google ile giriş henüz açılmadı.',
	// Kullanıcı kendi vazgeçti: mesaj gösterme.
	'auth/popup-closed-by-user': null,
	'auth/cancelled-popup-request': null,
	'auth/user-cancelled': null
};

/** Firebase Auth hata kodunu kullanıcıya gösterilecek Türkçe mesaja çevirir; null = gösterme. */
export function authErrorMessage(code: string): string | null {
	return code in MESSAGES ? MESSAGES[code] : 'Bir şeyler ters gitti. Tekrar dene.';
}

export function errorCode(e: unknown): string {
	return typeof e === 'object' && e && 'code' in e ? String((e as { code: unknown }).code) : '';
}
