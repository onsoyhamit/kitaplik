// Storage ayrı modülde: yalnız kapak işlemlerinde (dinamik import ile) yüklenir.
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import { emulated, getApp } from './app.ts';
import { emulatorHost } from './config.ts';

let storage: FirebaseStorage | undefined;

export function getStorageClient(): FirebaseStorage {
	if (!storage) {
		storage = getStorage(getApp());
		if (emulated) connectStorageEmulator(storage, emulatorHost(globalThis.location?.hostname), 9199);
	}
	return storage;
}
