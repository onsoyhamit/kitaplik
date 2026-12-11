import { collection, deleteDoc, doc, getDocs, limit, query, writeBatch } from 'firebase/firestore';
import { getDb } from '../firebase/db.ts';

/** Storage'daki kapak ve not fotoğraflarını (users/{uid}/covers/**, users/{uid}/notes/**) siler. */
async function deleteStorageFiles(uid: string): Promise<void> {
	const [{ deleteObject, listAll, ref }, { getStorageClient }] = await Promise.all([
		import('firebase/storage'),
		import('../firebase/storage.ts')
	]);
	const walk = async (r: ReturnType<typeof ref>): Promise<void> => {
		const res = await listAll(r);
		await Promise.all(res.prefixes.map(walk));
		await Promise.all(res.items.map((i) => deleteObject(i)));
	};
	const s = getStorageClient();
	await Promise.all([walk(ref(s, `users/${uid}/covers`)), walk(ref(s, `users/${uid}/notes`))]);
}

/** Kullanıcının kendi users/{uid} ağacı: v2 koleksiyonları ve 1.x'ten kalanlar. */
const SUBCOLLECTIONS = [
	'books',
	'shelves',
	'notes',
	'loans',
	'people',
	'meta',
	'library',
	'covers',
	'notePhotos'
] as const;
/** Kapak ve not fotoğrafı belgeleri büyük (data URL); bir seferde az indirilir, iş parça parça ilerler. */
const PAGE = 25;

/**
 * Kullanıcının bütün verisini siler: önce alt koleksiyonlar, en son profil belgesi.
 * Kurallar eski yolların silinmesine yalnız son 5 dakikada giriş yapılmışsa izin verir;
 * çağıran taraf önce yeniden kimlik doğrulamalıdır.
 */
export async function deleteUserTree(uid: string): Promise<void> {
	const db = getDb();
	await deleteStorageFiles(uid);
	// Koleksiyonlar birbirinden bağımsız: paralel silinir (toplam süre en yavaşı kadar).
	await Promise.all(
		SUBCOLLECTIONS.map(async (name) => {
			const col = collection(db, 'users', uid, name);
			for (;;) {
				const snap = await getDocs(query(col, limit(PAGE)));
				if (snap.empty) break;
				const batch = writeBatch(db);
				for (const d of snap.docs) batch.delete(d.ref);
				await batch.commit();
			}
		})
	);
	await deleteDoc(doc(db, 'users', uid));
}
