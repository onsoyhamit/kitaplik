// Canlı profil: users/{uid} belgesini dinler, ayarları cihaza uygular.
// Firestore burada da tembel yüklenir (ilk çizim beklemez).
import type { Unsubscribe } from 'firebase/firestore';
import { applySettings } from '../design/apply-theme.ts';
import type { Settings } from './profile-logic.ts';

export interface ProfileDoc {
	displayName?: string;
	settings?: Settings;
}

export const profile = $state<{ data: ProfileDoc | null }>({ data: null });

let unsub: Unsubscribe | undefined;
let watching: string | undefined;

export async function watchProfile(uid: string): Promise<void> {
	if (watching === uid) return;
	stopProfile();
	watching = uid;
	const [{ doc, onSnapshot }, { getDb }] = await Promise.all([
		import('firebase/firestore'),
		import('../firebase/db.ts')
	]);
	if (watching !== uid) return;
	unsub = onSnapshot(
		doc(getDb(), 'users', uid),
		(snap) => {
			profile.data = (snap.data() as ProfileDoc | undefined) ?? null;
			if (profile.data?.settings) applySettings(profile.data.settings);
		},
		(e) => console.warn('Profil dinlenemedi.', e)
	);
}

export function stopProfile(): void {
	unsub?.();
	unsub = undefined;
	watching = undefined;
	profile.data = null;
}
