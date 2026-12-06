// iOS ana ekran uygulamasında Google yeniden girişi yönlendirmeyle yapılır; sayfa yeniden yüklenir.
// Silme isteği oturum deposunda bekler, dönüşte aynı kullanıcı 5 dakika içindeyse onay yeniden sorulur.
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'kitapligim.pendingDelete';
const WINDOW_MS = 5 * 60_000;

export function markPendingDelete(store: Store, uid: string, now: number): void {
	store.setItem(KEY, JSON.stringify({ uid, at: now }));
}

/** Bekleyen silme bu kullanıcıya ve süresi içindeyse true; kayıt her durumda silinir. */
export function takePendingDelete(store: Store, uid: string, now: number): boolean {
	const raw = store.getItem(KEY);
	store.removeItem(KEY);
	if (!raw) return false;
	try {
		const p = JSON.parse(raw) as { uid?: unknown; at?: unknown };
		return p.uid === uid && typeof p.at === 'number' && now - p.at <= WINDOW_MS;
	} catch {
		return false;
	}
}
