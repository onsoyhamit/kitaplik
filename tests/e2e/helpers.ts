import { expect, test, type Page } from '@playwright/test';

const PROJECT = 'demo-kitapligim';
const AUTH = 'http://127.0.0.1:9099';

export async function emulatorUp(): Promise<boolean> {
	try {
		await fetch(AUTH, { signal: AbortSignal.timeout(1000) });
		return true;
	} catch {
		return false;
	}
}

/** Emülatör gerektiren testleri, emülatör yoksa gerekçesiyle atlar. */
export function requireEmulator() {
	test.beforeAll(async () => {
		test.skip(!(await emulatorUp()), 'Firebase emülatörü çalışmıyor (npm run test:e2e:emu ile koşulur)');
	});
}

export function uniqueEmail(tag: string): string {
	return `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.dev`;
}

export async function verifyEmail(email: string): Promise<void> {
	// Uygulama /dogrula'ya, doğrulama e-postası gönderilmeden önce geçebilir: kod gelene kadar bekle.
	let code: { oobLink: string } | undefined;
	for (let i = 0; i < 50 && !code; i++) {
		const res = await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`);
		const { oobCodes } = (await res.json()) as {
			oobCodes: { email: string; requestType: string; oobLink: string }[];
		};
		code = oobCodes.filter((c) => c.email === email && c.requestType === 'VERIFY_EMAIL').at(-1);
		if (!code) await new Promise((r) => setTimeout(r, 200));
	}
	if (!code) throw new Error(`Doğrulama kodu yok: ${email}`);
	await fetch(code.oobLink);
}

/** Emülatörde doğrulanmış e-posta hesabı açar. */
export async function createVerifiedUser(email: string, password: string, displayName = 'Deneme') {
	const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email, password, displayName, returnSecureToken: true })
	});
	const { localId } = (await res.json()) as { localId: string };
	await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
		method: 'POST',
		headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
		body: JSON.stringify({ localId, emailVerified: true })
	});
	return localId;
}

/** Profil'e gider ve istenen açılır bölümü açar. */
export async function openProfile(
	page: Page,
	section: 'Veriler' | 'Uygulama görünümü' | 'Hesabım ve güvenlik'
): Promise<void> {
	await page.getByRole('link', { name: 'Profil', exact: true }).first().click();
	await page.locator('summary', { hasText: section }).click();
}

/** Arayüzden e-posta/şifreyle girip kitap listesini (Kütüphane'm sekmesi) açar. */
export async function signInViaEmulator(page: Page, email: string, password: string): Promise<void> {
	await page.goto('/giris');
	await page.getByLabel('E-posta').fill(email);
	await page.getByLabel('Şifre', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Giriş yap' }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole('heading', { name: /Kütüphanesi$/ })).toBeVisible();
	await page.getByRole('link', { name: "Kütüphane'm", exact: true }).click();
	await expect(page).toHaveURL(/\/kutuphane$/);
}
