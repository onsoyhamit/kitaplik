import { t } from '#lib/i18n/index.ts';
import { doc, updateDoc } from 'firebase/firestore';
import { getDb } from '../firebase/db.ts';
import {
	applySettings,
	clearSettingsDirty,
	markSettingsDirty,
	readStoredSettings
} from '../design/apply-theme.ts';
import type { Settings } from './profile-logic.ts';
import { profileReady } from './profile-ready.ts';
import { profile } from './profile-store.svelte.ts';

let seq = 0;

/**
 * Ayarı hemen cihaza uygular, sonra profile yazar. Profil belgesi hazır olunca yazılır; çevrimdışıyken yazma kuyruğa girer;
 * dönen söz ancak sunucu onaylayınca biter, arayüz onu beklememelidir.
 */
export async function updateSettings(
	uid: string,
	current: Settings | undefined,
	patch: Partial<Settings>
): Promise<void> {
	const next: Settings = { ...(current ?? readStoredSettings()), ...patch };
	const mine = ++seq;
	profile.pending = next;
	markSettingsDirty();
	applySettings(next);
	try {
		await profileReady(uid);
		await updateDoc(doc(getDb(), 'users', uid), { settings: next });
		if (mine === seq) clearSettingsDirty();
	} finally {
		// Son seçim yazıldıysa (ya da yazılamadıysa) bekleme kalkar; sonraki seçim sürüyorsa onunki geçerli.
		if (mine === seq) profile.pending = null;
	}
}

export async function updateDisplayName(uid: string, name: string): Promise<void> {
	const clean = Array.from(name.trim()).slice(0, 40).join('');
	if (!clean) throw new Error(t('Ad boş olamaz.'));
	await profileReady(uid);
	await updateDoc(doc(getDb(), 'users', uid), { displayName: clean });
}
