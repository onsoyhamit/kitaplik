// Önbellekli kitaplığın yeniden açılış ölçüsü (Lighthouse giriş gerektiren sayfayı ölçemez).
// Yalnız PERF=1 ile koşar: `PERF=1 npx playwright test perf-library --project=mobile` (emülatör açıkken).
import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createVerifiedUser, requireEmulator, signInViaEmulator, uniqueEmail } from './helpers.ts';
import { seedBooks } from './books-helpers.ts';

test.describe('performans', () => {
	requireEmulator();

	test('200 kitaplı önbellekli kitaplık yavaş telefonda 1,5 sn içinde çizilir', async ({ page, context }) => {
		test.skip(!process.env.PERF, 'PERF=1 ile koşar');
		test.setTimeout(120_000);
		const email = uniqueEmail('perf');
		const uid = await createVerifiedUser(email, 'abc12345');
		await seedBooks(uid, 200);
		await signInViaEmulator(page, email, 'abc12345');
		await expect(page.locator('[data-book-row]').first()).toBeVisible();
		// Önbellek ve service worker dolsun.
		await page.waitForTimeout(3000);

		const cdp = await context.newCDPSession(page);
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
		await cdp.send('Network.enable');
		await cdp.send('Network.emulateNetworkConditions', {
			offline: false,
			latency: 150,
			downloadThroughput: (1.6 * 1024 * 1024) / 8,
			uploadThroughput: (750 * 1024) / 8
		});
		const runs: number[] = [];
		for (let i = 0; i < 3; i++) {
			await page.reload();
			await expect(page.locator('[data-book-row]').first()).toBeVisible();
			runs.push(
				await page.evaluate(
					() =>
						new Promise<number>((done) => {
							let lcp = 0;
							new PerformanceObserver((l) => {
								for (const e of l.getEntries()) lcp = e.startTime;
							}).observe({ type: 'largest-contentful-paint', buffered: true });
							setTimeout(() => done(Math.round(lcp)), 1000);
						})
				)
			);
		}
		const lcps = [...runs].sort((a, b) => a - b);
		const median = lcps[1];
		await writeFile(
			'docs/perf/library-cached.json',
			JSON.stringify(
				{ when: new Date().toISOString(), cpu: '4x', network: '1.6 Mbps / 150 ms', runs, medianLcp: median },
				null,
				2
			)
		);
		expect(median).toBeLessThan(1500);
	});
});
