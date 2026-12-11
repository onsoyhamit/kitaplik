import { expect, test } from 'vitest';
import { DEFAULT_VIEW, readListView, writeListView } from '#lib/books/list-view.ts';

const mem = () => {
	const m = new Map<string, string>();
	return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

test('yazılan görünüm geri okunur', () => {
	const s = mem();
	writeListView(s, { query: 'kurk', status: 'reading', shelfId: 'r1', sort: 'title', dir: -1 });
	expect(readListView(s)).toEqual({
		query: 'kurk',
		status: 'reading',
		shelfId: 'r1',
		sort: 'title',
		dir: -1
	});
});

test('bozuk ya da yabancı değerler varsayılana döner', () => {
	const s = mem();
	s.setItem('kitapligim.listView', '{"status":"x","sort":"y","query":5}');
	expect(readListView(s)).toEqual(DEFAULT_VIEW);
	s.setItem('kitapligim.listView', 'bozuk');
	expect(readListView(s)).toEqual(DEFAULT_VIEW);
	expect(readListView(undefined)).toEqual(DEFAULT_VIEW);
});

test('"Notlu" süzgeci oturumda korunur', () => {
	const store = { getItem: () => JSON.stringify({ status: 'notes' }) };
	expect(readListView(store).status).toBe('notes');
});
