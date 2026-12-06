import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, test } from 'vitest';
import {
	assertFails,
	assertSucceeds,
	initializeTestEnvironment,
	type RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import { ref, uploadBytes } from 'firebase/storage';

let env: RulesTestEnvironment;

beforeAll(async () => {
	env = await initializeTestEnvironment({
		projectId: 'demo-kitapligim',
		storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 }
	});
});
afterAll(() => env.cleanup());

const bytes = new Uint8Array([1, 2, 3]);
const meta = { contentType: 'image/webp' };
const storageOf = (uid: string, verified = true) =>
	env.authenticatedContext(uid, { email_verified: verified }).storage();

test('sahip kendi alanına yükleyebilir', async () => {
	await assertSucceeds(uploadBytes(ref(storageOf('alice'), 'users/alice/x.webp'), bytes, meta));
});

test('başkasının alanına yüklenemez', async () => {
	await assertFails(uploadBytes(ref(storageOf('bob'), 'users/alice/x.webp'), bytes, meta));
});

test('doğrulanmamış hesap yükleyemez', async () => {
	await assertFails(uploadBytes(ref(storageOf('alice', false), 'users/alice/y.webp'), bytes, meta));
});

test('kök ve tanımsız yollar kapalı', async () => {
	await assertFails(uploadBytes(ref(storageOf('alice'), 'x.webp'), bytes, meta));
	await assertFails(uploadBytes(ref(storageOf('alice'), 'public/x.webp'), bytes, meta));
});
