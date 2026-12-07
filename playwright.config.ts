import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: 'tests/e2e',
	fullyParallel: false,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: 'http://localhost:4173',
		trace: 'retain-on-failure',
		// Tanıtım sayfaları görülmüş sayılır; onboarding.spec.ts bunu sıfırlar.
		storageState: {
			cookies: [],
			origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'ob', value: '1' }] }]
		}
	},
	webServer: {
		command: 'npm run build && npm run preview -- --port 4173 --strictPort',
		port: 4173,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000,
		// e2e her zaman emülatöre bağlı derlemeyle koşar; canlı projeye asla dokunmaz.
		env: { PUBLIC_USE_EMULATORS: 'true' }
	},
	projects: [
		{ name: 'mobile', use: { ...devices['Pixel 7'] } },
		{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } }
	]
});
