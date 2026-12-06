import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, test } from 'vitest';
import {
	assertFails,
	assertSucceeds,
	initializeTestEnvironment,
	type RulesTestEnvironment
} from '@firebase/rules-unit-testing';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';

let env: RulesTestEnvironment;

beforeAll(async () => {
	env = await initializeTestEnvironment({
		projectId: 'demo-kitapligim',
		storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 }
	});
});
afterAll(() => env.cleanup());

const KB = 1024;
const bytes = (n: number) => new Uint8Array(n);
const webp = { contentType: 'image/webp' };
const storageOf = (uid: string, verified = true) =>
	env.authenticatedContext(uid, { email_verified: verified }).storage();
const cover = (uid: string, owner: string, name: string, verified = true) =>
	ref(storageOf(uid, verified), `users/${owner}/covers/b1/${name}`);

test('sahip kapak yükler, okur ve siler', async () => {
	await assertSucceeds(uploadBytes(cover('alice', 'alice', 'thumb.webp'), bytes(10 * KB), webp));
	await assertSucceeds(uploadBytes(cover('alice', 'alice', 'full.webp'), bytes(900 * KB), webp));
	await assertSucceeds(getBytes(cover('alice', 'alice', 'thumb.webp')));
	await assertSucceeds(deleteObject(cover('alice', 'alice', 'thumb.webp')));
});

test('yalnız WebP ve boyut sınırları içinde', async () => {
	await assertFails(
		uploadBytes(cover('alice', 'alice', 'thumb.webp'), bytes(KB), { contentType: 'image/png' })
	);
	await assertFails(uploadBytes(cover('alice', 'alice', 'thumb.webp'), bytes(250 * KB), webp));
	await assertFails(uploadBytes(cover('alice', 'alice', 'full.webp'), bytes(2048 * KB), webp));
	await assertFails(uploadBytes(cover('alice', 'alice', 'x.webp'), bytes(KB), webp));
});

test('başkası yükleyemez ve okuyamaz, doğrulanmamış hesap yükleyemez', async () => {
	await assertSucceeds(uploadBytes(cover('alice', 'alice', 'full.webp'), bytes(KB), webp));
	await assertFails(uploadBytes(cover('bob', 'alice', 'thumb.webp'), bytes(KB), webp));
	await assertFails(getBytes(cover('bob', 'alice', 'full.webp')));
	await assertFails(uploadBytes(cover('alice', 'alice', 'thumb.webp', false), bytes(KB), webp));
});

test('kök ve tanımsız yollar kapalı', async () => {
	await assertFails(uploadBytes(ref(storageOf('alice'), 'x.webp'), bytes(KB), webp));
	await assertFails(uploadBytes(ref(storageOf('alice'), 'users/alice/x.webp'), bytes(KB), webp));
	await assertFails(uploadBytes(ref(storageOf('alice'), 'public/x.webp'), bytes(KB), webp));
});

test('WebP kodlayamayan tarayıcı için JPEG yedeği: yalnız .jpg adıyla ve aynı sınırlarla', async () => {
	const jpeg = { contentType: 'image/jpeg' };
	await assertSucceeds(uploadBytes(cover('alice', 'alice', 'thumb.jpg'), bytes(10 * KB), jpeg));
	await assertSucceeds(uploadBytes(cover('alice', 'alice', 'full.jpg'), bytes(900 * KB), jpeg));
	await assertFails(uploadBytes(cover('alice', 'alice', 'thumb.jpg'), bytes(250 * KB), jpeg));
	await assertFails(uploadBytes(cover('alice', 'alice', 'full.jpg'), bytes(2048 * KB), jpeg));
	await assertFails(uploadBytes(cover('alice', 'alice', 'thumb.webp'), bytes(KB), jpeg));
	await assertFails(uploadBytes(cover('alice', 'alice', 'thumb.jpg'), bytes(KB), webp));
});

const notePhoto = (uid: string, owner: string, name: string, verified = true) =>
	ref(storageOf(uid, verified), `users/${owner}/notes/n1/${name}`);

test('not fotoğrafları: yalnız sahibi, WebP/JPEG, ≤ 1,5 MB, düzgün ad', async () => {
	await assertSucceeds(uploadBytes(notePhoto('alice', 'alice', 'abc123.webp'), bytes(900 * KB), webp));
	await assertSucceeds(getBytes(notePhoto('alice', 'alice', 'abc123.webp')));
	await assertSucceeds(
		uploadBytes(notePhoto('alice', 'alice', 'def456.jpg'), bytes(KB), { contentType: 'image/jpeg' })
	);
	await assertFails(uploadBytes(notePhoto('alice', 'alice', 'big.webp'), bytes(1600 * KB), webp));
	await assertFails(
		uploadBytes(notePhoto('alice', 'alice', 'a.webp'), bytes(KB), { contentType: 'image/png' })
	);
	await assertFails(uploadBytes(notePhoto('alice', 'alice', '../x.webp'), bytes(KB), webp));
	await assertFails(uploadBytes(notePhoto('bob', 'alice', 'x1.webp'), bytes(KB), webp));
	await assertFails(getBytes(notePhoto('bob', 'alice', 'abc123.webp')));
	await assertFails(uploadBytes(notePhoto('alice', 'alice', 'x2.webp', false), bytes(KB), webp));
	await assertSucceeds(deleteObject(notePhoto('alice', 'alice', 'abc123.webp')));
});
