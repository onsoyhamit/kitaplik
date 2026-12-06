import { expect, test } from 'vitest';
import { markPendingDelete, takePendingDelete } from '#lib/auth/pending-delete.ts';

function memory() {
	const m = new Map<string, string>();
	return {
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, v),
		removeItem: (k: string) => void m.delete(k),
		size: () => m.size
	};
}

test('aynı kullanıcı 5 dakika içinde dönerse silme bekliyor sayılır, kayıt bir kez kullanılır', () => {
	const s = memory();
	markPendingDelete(s, 'u1', 1_000);
	expect(takePendingDelete(s, 'u1', 1_000 + 4 * 60_000)).toBe(true);
	expect(s.size()).toBe(0);
	expect(takePendingDelete(s, 'u1', 1_000 + 4 * 60_000)).toBe(false);
});

test('başka kullanıcı, süre aşımı ya da bozuk kayıt silme başlatmaz', () => {
	const s = memory();
	markPendingDelete(s, 'u1', 0);
	expect(takePendingDelete(s, 'u2', 1)).toBe(false);
	markPendingDelete(s, 'u1', 0);
	expect(takePendingDelete(s, 'u1', 5 * 60_000 + 1)).toBe(false);
	s.setItem('kitapligim.pendingDelete', '{bozuk');
	expect(takePendingDelete(s, 'u1', 0)).toBe(false);
});
