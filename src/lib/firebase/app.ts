import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import {
	initializeFirestore,
	connectFirestoreEmulator,
	persistentLocalCache,
	persistentMultipleTabManager,
	type Firestore
} from 'firebase/firestore';
import { readFirebaseConfig, useEmulators } from './config.ts';

const env = import.meta.env as unknown as Record<string, string | undefined>;
const emulated = useEmulators(env);

/** Emülatörde gerçek proje anahtarı gerekmez; "demo-" önekli proje hiçbir canlı kaynağa dokunamaz. */
const DEMO = {
	apiKey: 'demo-key',
	authDomain: 'demo-kitapligim.firebaseapp.com',
	projectId: 'demo-kitapligim',
	storageBucket: 'demo-kitapligim.appspot.com',
	messagingSenderId: '0',
	appId: '1:0:web:0'
};

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;

function getApp(): FirebaseApp {
	if (!app) app = getApps()[0] ?? initializeApp(emulated ? DEMO : readFirebaseConfig(env));
	return app;
}

export function getAuthClient(): Auth {
	if (!auth) {
		auth = getAuth(getApp());
		auth.languageCode = 'tr';
		if (emulated) connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
	}
	return auth;
}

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

let appCheckStarted = false;

/** App Check'i ilk çizimi bekletmeden, tarayıcı boşa çıkınca başlatır. */
export function startAppCheck(): void {
	if (appCheckStarted || emulated || typeof window === 'undefined') return;
	const key = env.PUBLIC_RECAPTCHA_KEY?.trim();
	if (!key) return;
	appCheckStarted = true;
	const run = async () => {
		try {
			const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check');
			initializeAppCheck(getApp(), {
				provider: new ReCaptchaEnterpriseProvider(key),
				isTokenAutoRefreshEnabled: true
			});
		} catch (e) {
			console.warn('App Check başlatılamadı.', e);
		}
	};
	if ('requestIdleCallback' in window) window.requestIdleCallback(() => void run());
	else setTimeout(() => void run(), 0);
}
