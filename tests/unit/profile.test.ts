import { expect, test } from 'vitest';
import { DEFAULT_SETTINGS, profileName, profilePatch } from '#lib/data/profile-logic.ts';

test('belge yoksa tam profil oluşturulur', () => {
	expect(profilePatch(undefined, 'Ali')).toEqual({
		kind: 'create',
		data: { displayName: 'Ali', settings: DEFAULT_SETTINGS }
	});
});

test('1.x belgesine yalnız eksik alanlar eklenir, uid ve createdAt dokunulmaz', () => {
	const p = profilePatch({ uid: 'u1', createdAt: 1700000000000 }, 'Eski');
	expect(p).toEqual({ kind: 'merge', data: { displayName: 'Eski', settings: DEFAULT_SETTINGS } });
	expect(p && 'uid' in p.data).toBe(false);
	expect(p && 'createdAt' in p.data).toBe(false);
});

test('tam profilde hiçbir şey yazılmaz', () => {
	expect(
		profilePatch({ displayName: 'Ali', createdAt: 1, settings: { theme: 'dark', fontScale: 1.15 } }, 'Başka')
	).toBeNull();
});

test('var olan ad korunur, yalnız ayarlar eklenir', () => {
	expect(profilePatch({ displayName: 'Ali', createdAt: 1 }, 'Başka')).toEqual({
		kind: 'merge',
		data: { settings: DEFAULT_SETTINGS }
	});
});

test('profil adı 1–40 karakter olur', () => {
	expect(profileName('  Ayşe  ', 'a@b.c')).toBe('Ayşe');
	expect(profileName(null, 'kitapkurdu@ornek.com')).toBe('kitapkurdu');
	expect(profileName('', null)).toBe('Okur');
	expect(profileName('x'.repeat(60), null)).toHaveLength(40);
});
