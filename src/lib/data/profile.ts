import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDb } from '../firebase/app.ts';
import { profilePatch } from './profile-logic.ts';

/** Profil belgesini oluşturur ya da yalnız eksik alanlarını tamamlar (merge). */
export async function ensureProfile(uid: string, displayName: string): Promise<void> {
	const ref = doc(getDb(), 'users', uid);
	const snap = await getDoc(ref);
	const patch = profilePatch(snap.exists() ? snap.data() : undefined, displayName);
	if (!patch) return;
	if (patch.kind === 'create') await setDoc(ref, { ...patch.data, createdAt: serverTimestamp() });
	else await setDoc(ref, patch.data, { merge: true });
}
