// Emülatör yardımcıları: yalnız demo-kitapligim projesine, localhost üzerinden konuşur.
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { listAll, ref, uploadBytes } from 'firebase/storage';

const PROJECT = 'demo-kitapligim';
const AUTH = 'http://127.0.0.1:9099';
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

export async function waitFor(cond: () => boolean, ms = 8000): Promise<void> {
	const end = Date.now() + ms;
	while (!cond()) {
		if (Date.now() > end) throw new Error('waitFor: koşul zamanında sağlanmadı');
		await new Promise((r) => setTimeout(r, 25));
	}
}

export async function clearAuth(): Promise<void> {
	await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' });
}

/** Emülatörün gönderdiği doğrulama bağlantısını açar. */
export async function verifyViaEmulator(email: string): Promise<void> {
	const res = await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`);
	const { oobCodes } = (await res.json()) as {
		oobCodes: { email: string; requestType: string; oobLink: string }[];
	};
	const code = oobCodes.filter((c) => c.email === email && c.requestType === 'VERIFY_EMAIL').at(-1);
	if (!code) throw new Error(`Doğrulama kodu yok: ${email}`);
	await fetch(code.oobLink);
}

let testEnv: RulesTestEnvironment | undefined;
async function rulesOff() {
	testEnv ??= await initializeTestEnvironment({
		projectId: PROJECT,
		firestore: { host: '127.0.0.1', port: 8080 },
		storage: { host: '127.0.0.1', port: 9199 }
	});
	return testEnv;
}

/** 1.x biçiminde doğrulanmış kullanıcı + profil {uid, createdAt:int} + library/main tohumlar. */
export async function seedLegacyUser(email: string, password: string) {
	const signUp = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email, password, returnSecureToken: true })
	});
	const { localId: uid } = (await signUp.json()) as { localId: string };
	await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
		method: 'POST',
		headers: OWNER,
		body: JSON.stringify({ localId: uid, emailVerified: true })
	});
	const before = {
		profile: { uid, createdAt: 1700000000000 },
		library: { books: [{ id: 'b1', t: 'Tutunamayanlar', a: 'Oğuz Atay', r: 2 }], set: { th: 'gece' } }
	};
	const env = await rulesOff();
	await env.withSecurityRulesDisabled(async (c) => {
		await setDoc(doc(c.firestore(), 'users', uid), before.profile);
		await setDoc(doc(c.firestore(), 'users', uid, 'library', 'main'), before.library);
	});
	return { uid, before };
}

/** Uygulamanın emülatör yapılandırmasındaki kova (app.ts DEMO.storageBucket). */
const APP_BUCKET = 'gs://demo-kitapligim.appspot.com';

/** Doğrulanmış e-posta/şifre kullanıcısı açar; uid döner. */
export async function seedVerifiedUser(email: string, password: string): Promise<string> {
	const signUp = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ email, password, returnSecureToken: true })
	});
	const { localId: uid } = (await signUp.json()) as { localId: string };
	await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
		method: 'POST',
		headers: OWNER,
		body: JSON.stringify({ localId: uid, emailVerified: true })
	});
	return uid;
}

/** Kurallar kapalıyken Firestore'a yazar. */
export async function writeAsAdmin(path: string, data: Record<string, unknown>): Promise<void> {
	const env = await rulesOff();
	await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), path), data));
}

/** Kurallar kapalıyken Storage'a dosya koyar. */
export async function uploadAsAdmin(path: string, bytes: Uint8Array): Promise<void> {
	const env = await rulesOff();
	await env.withSecurityRulesDisabled((c) =>
		uploadBytes(ref(c.storage(APP_BUCKET), path), bytes, { contentType: 'image/webp' }).then(() => undefined)
	);
}

/** Kurallar kapalıyken Storage klasöründeki (alt klasörler dahil) dosya yolları. */
export async function listAsAdmin(path: string): Promise<string[]> {
	const env = await rulesOff();
	const out: string[] = [];
	await env.withSecurityRulesDisabled(async (c) => {
		const walk = async (r: ReturnType<typeof ref>) => {
			const res = await listAll(r);
			out.push(...res.items.map((i) => i.fullPath));
			for (const p of res.prefixes) await walk(p);
		};
		await walk(ref(c.storage(APP_BUCKET), path));
	});
	return out;
}

/** Aynı kullanıcı adına, uygulamadan bağımsız ikinci bir istemci (başka cihaz gibi), kurallar açık. */
export async function secondClient(uid: string) {
	const env = await rulesOff();
	return env.authenticatedContext(uid, { email_verified: true }).firestore();
}

export async function readAsAdmin(path: string): Promise<Record<string, unknown> | undefined> {
	const env = await rulesOff();
	let data: Record<string, unknown> | undefined;
	await env.withSecurityRulesDisabled(async (c) => {
		data = (await getDoc(doc(c.firestore(), path))).data();
	});
	return data;
}

/** Bu süreçte Firestore'un IndexedDB veritabanı kaldı mı? */
export async function indexedDbHasFirestoreData(): Promise<boolean> {
	const dbs = await indexedDB.databases();
	return dbs.some((d) => d.name?.startsWith('firestore/'));
}

export async function teardown(): Promise<void> {
	await testEnv?.cleanup();
}
