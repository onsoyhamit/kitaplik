import { expect, test } from 'vitest';
import { forgetProfileReady, markProfileReady, profileReady } from '#lib/data/profile-ready.ts';

const settled = async (p: Promise<void>) => {
	let done = false;
	void p.then(() => (done = true));
	await new Promise((r) => setTimeout(r, 0));
	return done;
};

test('profil hazır olana kadar yazma bekler, hazır olunca devam eder', async () => {
	forgetProfileReady();
	const wait = profileReady('u1');
	expect(await settled(wait)).toBe(false);
	markProfileReady('u1');
	expect(await settled(wait)).toBe(true);
	expect(await settled(profileReady('u1'))).toBe(true);
});

test('başka kullanıcı ve çıkış sonrası yeniden beklenir', async () => {
	forgetProfileReady();
	markProfileReady('u1');
	expect(await settled(profileReady('u2'))).toBe(false);
	forgetProfileReady();
	expect(await settled(profileReady('u1'))).toBe(false);
});
