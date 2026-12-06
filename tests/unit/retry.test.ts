import { expect, test } from 'vitest';
import { retryUntil } from '#lib/auth/retry.ts';

const noSleep = async () => {};

test('başarana kadar dener ve true döner', async () => {
	let n = 0;
	const ok = await retryUntil(
		async () => {
			if (++n < 3) throw new Error('kilitli');
		},
		5,
		100,
		noSleep
	);
	expect(ok).toBe(true);
	expect(n).toBe(3);
});

test('hepsi başarısızsa false döner, fazladan denemez', async () => {
	let n = 0;
	const ok = await retryUntil(
		async () => {
			n++;
			throw new Error('kilitli');
		},
		4,
		100,
		noSleep
	);
	expect(ok).toBe(false);
	expect(n).toBe(4);
});
