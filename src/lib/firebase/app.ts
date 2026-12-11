import { lang } from '#lib/i18n/index.ts';
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
	browserLocalPersistence,
	connectAuthEmulator,
	indexedDBLocalPersistence,
	initializeAuth,
	type Auth
} from 'firebase/auth';
import { emulatorHost, readFirebaseConfig, useEmulators } from './config.ts';
import { resolveAuthDomain } from './auth-domain.ts';

const env = import.meta.env as unknown as Record<string, string | undefined>;
export const emulated = useEmulators(env);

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

function liveConfig() {
	const c = readFirebaseConfig(env);
	const host = typeof location === 'undefined' ? '' : location.host;
	return { ...c, authDomain: resolveAuthDomain(c.authDomain ?? '', host) };
}

export function getApp(): FirebaseApp {
	if (!app) app = getApps()[0] ?? initializeApp(emulated ? DEMO : liveConfig());
	return app;
}

export function getAuthClient(): Auth {
	if (!auth) {
		// getAuth yerine: açılır pencere/yönlendirme çözücüsü (Google'ın iframe betiği) her açılışta inmesin;
		// yalnız Google ile girişte çağrılara verilir (session.svelte.ts).
		auth = initializeAuth(getApp(), { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
		auth.languageCode = lang;
		if (emulated)
			connectAuthEmulator(auth, `http://${emulatorHost(globalThis.location?.hostname)}:9099`, {
				disableWarnings: true
			});
	}
	return auth;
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
