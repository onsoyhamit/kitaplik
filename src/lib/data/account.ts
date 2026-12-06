import { collection, deleteDoc, doc, getDocs, limit, query, writeBatch } from 'firebase/firestore';
import { getDb } from '../firebase/db.ts';

/** Kullanıcının kendi users/{uid} ağacı. 1.x'ten kalanlar dahil; v2 alt koleksiyonları sonraki aşamalarda eklenir. */
const SUBCOLLECTIONS = ['library', 'covers', 'notePhotos'] as const;
/** Kapak ve not fotoğrafı belgeleri büyük (data URL); bir seferde az indirilir, iş parça parça ilerler. */
const PAGE = 25;

/**
 * Kullanıcının bütün verisini siler: önce alt koleksiyonlar, en son profil belgesi.
 * Kurallar eski yolların silinmesine yalnız son 5 dakikada giriş yapılmışsa izin verir;
 * çağıran taraf önce yeniden kimlik doğrulamalıdır.
 */
export async function deleteUserTree(uid: string): Promise<void> {
	const db = getDb();
	for (const name of SUBCOLLECTIONS) {
		const col = collection(db, 'users', uid, name);
		for (;;) {
			const snap = await getDocs(query(col, limit(PAGE)));
			if (snap.empty) break;
			const batch = writeBatch(db);
			for (const d of snap.docs) batch.delete(d.ref);
			await batch.commit();
		}
	}
	await deleteDoc(doc(db, 'users', uid));
}
