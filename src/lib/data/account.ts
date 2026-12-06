import { collection, deleteDoc, doc, getDocs, writeBatch } from 'firebase/firestore';
import { getDb } from '../firebase/db.ts';

/** Kullanıcının kendi users/{uid} ağacı. 1.x'ten kalanlar dahil; v2 alt koleksiyonları sonraki aşamalarda eklenir. */
const SUBCOLLECTIONS = ['library', 'covers', 'notePhotos'] as const;
const BATCH = 400;

/**
 * Kullanıcının bütün verisini siler: önce alt koleksiyonlar, en son profil belgesi.
 * Kurallar eski yolların silinmesine yalnız son 5 dakikada giriş yapılmışsa izin verir;
 * çağıran taraf önce yeniden kimlik doğrulamalıdır.
 */
export async function deleteUserTree(uid: string): Promise<void> {
	const db = getDb();
	for (const name of SUBCOLLECTIONS) {
		const snap = await getDocs(collection(db, 'users', uid, name));
		for (let i = 0; i < snap.docs.length; i += BATCH) {
			const batch = writeBatch(db);
			for (const d of snap.docs.slice(i, i + BATCH)) batch.delete(d.ref);
			await batch.commit();
		}
	}
	await deleteDoc(doc(db, 'users', uid));
}
