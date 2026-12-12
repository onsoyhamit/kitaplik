// Canlı profil: users/{uid} belgesini dinler, ayarları cihaza uygular.
// Firestore burada da tembel yüklenir (ilk çizim beklemez).
import type { Unsubscribe } from 'firebase/firestore';
import { readNameCopy, saveNameCopy } from '../books/quick-copy.ts';
import { applySettings, settingsDirty } from '../design/apply-theme.ts';
import type { Settings } from './profile-logic.ts';

export interface ProfileDoc {
	displayName?: string;
	settings?: Settings;
}

export const profile = $state<{
	data: ProfileDoc | null;
	/** Bu cihazda seçilmiş, henüz hesaba yazılmamış ayar: sunucudan gelen eski değer onu ezmez. */
	pending: Settings | null;
}>({ data: null, pending: null });

/** Ekranda geçerli ayar: bekleyen yerel seçim, yoksa profildeki. */
export function effectiveSettings(): Settings | undefined {
	// Yazılmamış yerel seçim varsa profildeki eski değer gösterilmez (çağıran cihaz kaydına düşer).
	return profile.pending ?? (settingsDirty() ? undefined : profile.data?.settings);
}

const local = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

/** Ekranda görünen ad: profildeki; henüz okunmadıysa cihazdaki kopyası; o da yoksa giriş hesabınınki. */
export function shownName(user: { uid: string; displayName: string | null } | null): string {
	if (!user) return '';
	return profile.data?.displayName || readNameCopy(local(), user.uid) || user.displayName || '';
}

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
			if (profile.data?.displayName) saveNameCopy(local(), uid, profile.data.displayName);
			if (!profile.pending && !settingsDirty() && profile.data?.settings)
				applySettings(profile.data.settings);
		},
		(e) => console.warn('Profil dinlenemedi.', e)
	);
}

export function stopProfile(): void {
	unsub?.();
	unsub = undefined;
	watching = undefined;
	profile.data = null;
	profile.pending = null;
}
