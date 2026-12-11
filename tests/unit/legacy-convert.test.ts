import { describe, expect, it } from 'vitest';
import { convertLegacy } from '../../src/lib/data/legacy-convert.ts';

const NOW = new Date('2026-12-11T12:00:00Z');
const ad = Date.UTC(2025, 2, 4, 12);
const book = (o: Record<string, unknown> = {}) => ({
	id: 'c1',
	t: 'Dune',
	a: 'Frank Herbert',
	y: 'İthaki',
	isbn: '9786053754794',
	u: 'https://1000kitap.com/kitap/dune',
	c: 'https://covers.example/dune.jpg',
	n: '',
	r: false,
	k: false,
	l: null,
	ad,
	x: 0,
	...o
});
const run = (books: unknown[], set: Record<string, unknown> = {}) => convertLegacy({ books, set }, NOW);

describe('convertLegacy', () => {
	it('kitabın bütün alanlarını taşır ve kimliğini korur', () => {
		const [b] = run([book()]).data.books;
		expect(b).toMatchObject({
			id: 'c1',
			title: 'Dune',
			authors: ['Frank Herbert'],
			publisher: 'İthaki',
			isbn: '9786053754794',
			link1000kitap: 'https://1000kitap.com/kitap/dune',
			coverUrlExternal: 'https://covers.example/dune.jpg',
			status: 'unread',
			shelfIds: [],
			deletedAt: null
		});
		expect(b.createdAt).toEqual(new Date(ad));
		expect(b.addedAt).toEqual(new Date(ad));
	});

	it('okuma durumunu, çöpü ve virgülle ayrılmış yazarları çevirir', () => {
		const x = Date.UTC(2026, 11, 9);
		const { books } = run([
			book({ id: 'a', r: true }),
			book({ id: 'b', k: true }),
			book({ id: 'c', a: 'A Yazar, B Yazar', x })
		]).data;
		expect(books.map((b) => b.status)).toEqual(['read', 'reading', 'unread']);
		expect(books[2].authors).toEqual(['A Yazar', 'B Yazar']);
		expect(books[2].deletedAt).toEqual(new Date(x));
	});

	it('rafları sırasıyla taşır ve kitaplara bağlar', () => {
		const { data } = run([book()], {
			sh: [
				{ id: 's1', name: 'Roman' },
				{ id: 's2', name: 'x'.repeat(60) }
			],
			sa: { c1: 's2', yok: 's1' }
		});
		expect(data.shelves.map((s) => [s.id, s.name.length, s.order])).toEqual([
			['s1', 5, 0],
			['s2', 40, 1]
		]);
		expect(data.books[0].shelfIds).toEqual(['s2']);
	});

	it('açık ödüncü ve geçmişi aynı adlı kişileri birleştirerek taşır', () => {
		const d = Date.UTC(2026, 0, 5);
		const rd = Date.UTC(2026, 1, 1);
		const { data } = run([book({ l: { type: 'al', to: 'Ayşe', d } })], {
			lh: [
				{ id: 'h1', bookTitle: 'Dune', type: 'ver', to: 'ayşe ', d, rd },
				{ id: 'h2', bookTitle: 'Silinmiş Kitap', type: 'ver', to: 'Can', d, rd }
			]
		});
		expect(data.people.map((p) => p.name)).toEqual(['Ayşe', 'Can']);
		const [open, past, gone] = data.loans;
		expect(open).toMatchObject({ bookId: 'c1', direction: 'in', returnedAt: null });
		expect(open.lentAt).toEqual(new Date(d));
		expect(past).toMatchObject({ bookId: 'c1', personId: open.personId, direction: 'out' });
		expect(past.returnedAt).toEqual(new Date(rd));
		expect(gone.bookId).not.toBe('c1');
		expect(gone.note).toBe('Silinmiş Kitap');
	});

	it('uzun notu parçalara böler; ilk parça en üstte kalır ve hiçbir şey kaybolmaz', () => {
		const n = 'a'.repeat(5000) + 'b'.repeat(5000) + 'c';
		const { notes } = run([book({ n })]).data;
		expect(notes).toHaveLength(3);
		expect(notes.map((x) => x.text).join('')).toBe(n);
		expect(notes.every((x) => x.bookId === 'c1')).toBe(true);
		expect(notes[0].createdAt!.getTime()).toBeGreaterThan(notes[1].createdAt!.getTime());
	});

	it('iki kez çevirince aynı sonucu verir (aynı kimlikler)', () => {
		const books = [book({ n: 'not', l: { type: 'ver', to: 'Ali', d: ad } })];
		expect(run(books)).toEqual(run(books));
	});

	it('bozuk kayıtları atlar ya da onarır, çökmez', () => {
		const { data } = run(
			[
				null,
				'x',
				{ t: '' },
				{ t: 'Kimliksiz', ad: 'dün', a: 5, u: 'http://x', c: 'javascript:1', isbn: 12 },
				book({ id: 'a/b', t: 'Kötü kimlik' }),
				book(),
				book({ t: 'İkiz' })
			],
			{ sh: 'x', sa: null, lh: [null, {}] }
		);
		expect(data.books.map((b) => b.title)).toEqual(['Kimliksiz', 'Kötü kimlik', 'Dune', 'İkiz']);
		expect(new Set(data.books.map((b) => b.id)).size).toBe(4);
		expect(data.books.every((b) => /^[A-Za-z0-9_-]+$/.test(b.id))).toBe(true);
		expect(data.books[0]).toMatchObject({ authors: [], link1000kitap: '', coverUrlExternal: '', isbn: '' });
		expect(data.books[0].createdAt).toBeInstanceOf(Date);
		expect(convertLegacy(undefined, NOW).data.books).toEqual([]);
	});

	it('kullanıcı adını döner', () => {
		expect(run([], { un: ' Sümeyye ' }).name).toBe('Sümeyye');
		expect(run([]).name).toBe('');
	});
});
