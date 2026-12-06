import { doc, updateDoc } from 'firebase/firestore';
import { getDb } from '../firebase/db.ts';
import { applySettings, readStoredSettings } from '../design/apply-theme.ts';
import type { Settings } from './profile-logic.ts';

/**
 * Ayarı hemen cihaza uygular, sonra profile yazar. Çevrimdışıyken yazma kuyruğa girer;
 * dönen söz ancak sunucu onaylayınca biter, arayüz onu beklememelidir.
 */
export function updateSettings(
	uid: string,
	current: Settings | undefined,
	patch: Partial<Settings>
): Promise<void> {
	const next: Settings = { ...(current ?? readStoredSettings()), ...patch };
	applySettings(next);
	return updateDoc(doc(getDb(), 'users', uid), { settings: next });
}

export function updateDisplayName(uid: string, name: string): Promise<void> {
	const clean = Array.from(name.trim()).slice(0, 40).join('');
	if (!clean) return Promise.reject(new Error('Ad boş olamaz.'));
	return updateDoc(doc(getDb(), 'users', uid), { displayName: clean });
}
