import { expect, test } from 'vitest';
import { clearQuickCopies, readNameCopy, saveNameCopy } from '#lib/books/quick-copy.ts';

test('profil adı cihazda kullanıcıya özel tutulur ve çıkışta silinir', () => {
	const map = new Map<string, string>();
	const s = {
		getItem: (k: string) => map.get(k) ?? null,
		setItem: (k: string, v: string) => void map.set(k, v),
		removeItem: (k: string) => void map.delete(k),
		key: (i: number) => [...map.keys()][i] ?? null,
		get length() {
			return map.size;
		}
	};
	saveNameCopy(s, 'u1', 'Hamit');
	expect(readNameCopy(s, 'u1')).toBe('Hamit');
	expect(readNameCopy(s, 'u2')).toBeNull();
	clearQuickCopies(s);
	expect(readNameCopy(s, 'u1')).toBeNull();
});
