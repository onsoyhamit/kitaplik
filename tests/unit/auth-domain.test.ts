import { expect, test } from 'vitest';
import { resolveAuthDomain } from '#lib/firebase/auth-domain.ts';

const CONFIGURED = 'kitapligim55.firebaseapp.com';

test('Firebase Hosting adresinde authDomain sayfanın kendi adresidir (iOS üçüncü taraf depolama engeli)', () => {
	expect(resolveAuthDomain(CONFIGURED, 'kitapligim55.web.app')).toBe('kitapligim55.web.app');
	expect(resolveAuthDomain(CONFIGURED, 'kitapligim55--v2-ab12cd.web.app')).toBe(
		'kitapligim55--v2-ab12cd.web.app'
	);
	expect(resolveAuthDomain(CONFIGURED, 'kitapligim55.firebaseapp.com')).toBe(CONFIGURED);
});

test('Hosting dışı adreste yapılandırılmış authDomain kalır', () => {
	expect(resolveAuthDomain(CONFIGURED, 'localhost:4173')).toBe(CONFIGURED);
	expect(resolveAuthDomain(CONFIGURED, '')).toBe(CONFIGURED);
});
