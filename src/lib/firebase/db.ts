// Firestore ayrı modülde: ilk çizim beklemesin diye yalnız gerektiğinde (dinamik import ile) yüklenir.
import {
	initializeFirestore,
	connectFirestoreEmulator,
	persistentLocalCache,
	persistentMultipleTabManager,
	terminate,
	type Firestore
} from 'firebase/firestore';
import { emulated, getApp } from './app.ts';

let db: Firestore | undefined;

export function getDb(): Firestore {
	if (!db) {
		db = initializeFirestore(getApp(), {
			localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
		});
		if (emulated) connectFirestoreEmulator(db, 'localhost', 8080);
	}
	return db;
}

/** terminate() edilmiş örneği bırakır; sonraki getDb() yenisini kurar (çıkış sonrası yeni oturum için). */
export function resetDb(): void {
	db = undefined;
}

/** Bu sekmenin Firestore örneğini kapatır; yerel önbellek kilidi bırakılır ki çıkış yapan sekme silebilsin. */
export async function releaseDb(): Promise<void> {
	const d = db;
	db = undefined;
	if (d) await terminate(d);
}
