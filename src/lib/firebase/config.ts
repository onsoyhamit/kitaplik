import type { FirebaseOptions } from 'firebase/app';

const KEYS = {
	apiKey: 'PUBLIC_FIREBASE_API_KEY',
	authDomain: 'PUBLIC_FIREBASE_AUTH_DOMAIN',
	projectId: 'PUBLIC_FIREBASE_PROJECT_ID',
	storageBucket: 'PUBLIC_FIREBASE_STORAGE_BUCKET',
	messagingSenderId: 'PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
	appId: 'PUBLIC_FIREBASE_APP_ID'
} as const;

/** Ortam değişkenlerinden Firebase yapılandırmasını okur; eksik anahtarı adıyla bildirir. */
export function readFirebaseConfig(env: Record<string, string | undefined>): FirebaseOptions {
	const missing = Object.values(KEYS).filter((k) => !env[k]?.trim());
	if (missing.length)
		throw new Error(`Firebase yapılandırması eksik: ${missing.join(', ')} (.env dosyasına bakın)`);
	const out: Record<string, string> = {};
	for (const [field, key] of Object.entries(KEYS)) out[field] = env[key]!.trim();
	return out as FirebaseOptions;
}

export const useEmulators = (env: Record<string, string | undefined>) => env.PUBLIC_USE_EMULATORS === 'true';

/** Emülatör adresi: sayfa hangi adresle açıldıysa o (telefondan ağ adresiyle denemek için), yoksa localhost. */
export const emulatorHost = (hostname: string | undefined) => hostname || 'localhost';
