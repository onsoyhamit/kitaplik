import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('aynı adresteki giriş çerçevesi (/__/auth/iframe) engellenmez: X-Frame-Options SAMEORIGIN', () => {
	const cfg = JSON.parse(readFileSync('firebase.json', 'utf8'));
	const headers = cfg.hosting.headers.flatMap(
		(h: { headers: { key: string; value: string }[] }) => h.headers
	);
	const xfo = headers.filter((h: { key: string }) => h.key === 'X-Frame-Options');
	expect(xfo.map((h: { value: string }) => h.value)).toEqual(['SAMEORIGIN']);
});
