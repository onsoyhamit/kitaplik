import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	// İstemciye yalnız PUBLIC_ önekli değişkenler gömülür (Firebase web anahtarları gizli değildir).
	envPrefix: 'PUBLIC_',
	plugins: [
		sveltekit({
			// Tek sayfa uygulama: tüm yollar index.html'e düşer (Firebase Hosting rewrite ile aynı).
			adapter: adapter({ fallback: 'index.html' })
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
					env: { PUBLIC_USE_EMULATORS: 'true' }
				}
			}
		]
	}
});
