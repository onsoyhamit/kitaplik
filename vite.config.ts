import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { defineConfig } from 'vitest/config';

type CspDirectives = NonNullable<NonNullable<Parameters<typeof sveltekit>[0]>['csp']>['directives'];

/** İçerik güvenlik politikası. Emülatör derlemesinde emülatör kapıları eklenir (telefondan ağ adresiyle de). */
function cspDirectives(emulated: boolean): CspDirectives {
	const emu = emulated
		? (['http://*:9099', 'http://*:8080', 'http://*:9199'] as string[] as NonNullable<
				NonNullable<CspDirectives>['connect-src']
			>)
		: [];
	return {
		'default-src': ['self'],
		'script-src': [
			'self',
			'https://www.gstatic.com',
			'https://www.google.com',
			'https://www.recaptcha.net',
			'https://apis.google.com'
		],
		'style-src': ['self', 'unsafe-inline'],
		'font-src': ['self'],
		'img-src': [
			'self',
			'data:',
			'blob:',
			'https://covers.openlibrary.org',
			// Open Library kapakları archive.org'a yönlendirir; yıldızlı kural kök adresi kapsamaz.
			'https://archive.org',
			'https://*.archive.org',
			'https://books.google.com',
			'https://*.googleusercontent.com',
			'https://*.gstatic.com',
			'https://firebasestorage.googleapis.com',
			...emu
		],
		'connect-src': [
			'self',
			'https://*.googleapis.com',
			'https://*.google.com',
			'https://*.firebaseapp.com',
			'https://*.firebasestorage.app',
			'https://openlibrary.org',
			'https://covers.openlibrary.org',
			...emu
		],
		'frame-src': [
			'self',
			'https://*.firebaseapp.com',
			'https://www.google.com',
			'https://recaptcha.google.com',
			'https://www.recaptcha.net',
			...emu
		],
		'worker-src': ['self'],
		'manifest-src': ['self'],
		'object-src': ['none'],
		'base-uri': ['self'],
		'form-action': ['self'],
		...(emulated ? {} : { 'upgrade-insecure-requests': true })
	};
}

export default defineConfig({
	// İstemciye yalnız PUBLIC_ önekli değişkenler gömülür (Firebase web anahtarları gizli değildir).
	envPrefix: 'PUBLIC_',
	plugins: [
		sveltekit({
			// Tek sayfa uygulama: tüm yollar index.html'e düşer (Firebase Hosting rewrite ile aynı).
			adapter: adapter({ fallback: 'index.html' }),
			// Mutlak yollar: /kitap/abc gibi iç içe bir adres doğrudan açılınca dosyalar /kitap/_app/... diye aranmasın.
			paths: { relative: false },
			// CSP, satır içi başlatma betiğinin hash'iyle birlikte index.html'e meta etiketi olarak yazılır.
			csp: { mode: 'hash', directives: cspDirectives(process.env.PUBLIC_USE_EMULATORS === 'true') }
		})
	],
	test: {
		projects: [
			{
				extends: true,
				test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], environment: 'node' }
			},
			{
				extends: true,
				test: {
					name: 'emulator',
					include: ['tests/rules/**/*.test.ts', 'tests/integration/**/*.test.ts'],
					environment: 'node',
					fileParallelism: false,
					testTimeout: 20000,
					// Soğuk emülatörde giriş + ilk dinleme 10 sn'yi aşabiliyor (kanca içindeki beklemeler 15 sn).
					hookTimeout: 30000,
					env: { PUBLIC_USE_EMULATORS: 'true' }
				}
			}
		]
	}
});
