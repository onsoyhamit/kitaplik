// Firestore ayrı modülde: ilk çizim beklemesin diye yalnız gerektiğinde (dinamik import ile) yüklenir.
import {
	initializeFirestore,
	connectFirestoreEmulator,
	persistentLocalCache,
	persistentMultipleTabManager,
	terminate,
	waitForPendingWrites,
	type Firestore
} from 'firebase/firestore';
import { emulated, getApp } from './app.ts';
import { emulatorHost } from './config.ts';

let db: Firestore | undefined;

export function getDb(): Firestore {
	if (!db) {
		db = initializeFirestore(getApp(), {
			localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
		});
		if (emulated) connectFirestoreEmulator(db, emulatorHost(globalThis.location?.hostname), 8080);
	}
	return db;
}

/** terminate() edilmiş örneği bırakır; sonraki getDb() yenisini kurar (çıkış sonrası yeni oturum için). */
export function resetDb(): void {
	db = undefined;
}

/** Bu sekmenin Firestore örneğini kapatır; yerel önbellek kilidi bırakılır ki çıkış yapan sekme silebilsin. */
let releasing: Promise<void> = Promise.resolve();

/**
 * Bu sekmenin Firestore örneğini kapatır. Kapatma sürerken yeniden çağrılırsa aynı kapatmayı bekler
 * (önbellek, kapatma bitmeden silinmeye çalışılmasın).
 */
export function releaseDb(): Promise<void> {
	const d = db;
	db = undefined;
	if (d) releasing = terminate(d);
	return releasing;
}

/** Bu cihazda Firestore'un disk önbelleği duruyor mu? Tarayıcı listeleyemiyorsa false. */
export async function hasLocalCache(): Promise<boolean> {
	if (typeof indexedDB === 'undefined' || typeof indexedDB.databases !== 'function') return false;
	return (await indexedDB.databases()).some((d) => d.name?.startsWith('firestore/'));
}

/** Sunucuya henüz gitmemiş yazma var mı? `ms` içinde gönderilemezse (çevrimdışı) true. */
export async function hasPendingWrites(ms: number): Promise<boolean> {
	if (!db) return false;
	return Promise.race([
		waitForPendingWrites(db).then(
			() => false,
			() => false
		),
		new Promise<boolean>((r) => setTimeout(() => r(true), ms))
	]);
}
