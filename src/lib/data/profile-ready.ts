// Profil belgesi (users/{uid}) oluşturulmadan ayar/ad yazması "belge yok" hatası verir.
// Yazmalar, oturumdaki profil tamamlanana kadar burada bekler.
const waits = new Map<string, { promise: Promise<void>; resolve: () => void }>();

function entry(uid: string) {
	let e = waits.get(uid);
	if (!e) {
		let resolve!: () => void;
		const promise = new Promise<void>((r) => (resolve = r));
		e = { promise, resolve };
		waits.set(uid, e);
	}
	return e;
}

export function profileReady(uid: string): Promise<void> {
	return entry(uid).promise;
}

export function markProfileReady(uid: string): void {
	entry(uid).resolve();
}

/** Çıkışta: sonraki oturum profili yeniden doğrulanana kadar bekler. */
export function forgetProfileReady(): void {
	waits.clear();
}
