import { expect, test } from 'vitest';
import { swHandles } from '#lib/pwa/sw-routing.ts';

const ORIGIN = 'https://kitapligim55.web.app';
const u = (p: string) => new URL(p, ORIGIN);

test("Firebase ayrılmış /__/ adresleri (giriş yardımcıları) SW'ye uğramaz", () => {
	expect(swHandles(u('/__/auth/handler?x=1'), ORIGIN)).toBe(false);
	expect(swHandles(u('/__/auth/iframe'), ORIGIN)).toBe(false);
	expect(swHandles(u('/__/firebase/init.json'), ORIGIN)).toBe(false);
});

test("dış adresler SW'ye uğramaz, uygulama adresleri uğrar", () => {
	expect(swHandles(new URL('https://www.googleapis.com/x'), ORIGIN)).toBe(false);
	expect(swHandles(u('/'), ORIGIN)).toBe(true);
	expect(swHandles(u('/profil'), ORIGIN)).toBe(true);
	expect(swHandles(u('/_app/immutable/a.js'), ORIGIN)).toBe(true);
});
