import { describe, expect, test } from 'vitest';
import { booksToCsv, makeBackup, parseBackup, parseBooksCsv, type BackupData } from '#lib/data/backup.ts';
import type { Book } from '#lib/books/model.ts';

const d = (s: string) => new Date(s);

const book = (p: Partial<Book> = {}): Book => ({
	id: 'b1',
	title: 'Kürk Mantolu Madonna',
	authors: ['Sabahattin Ali'],
	publisher: 'YKY',
	isbn: '9789753638029',
	pageCount: 160,
	currentPage: null,
	status: 'read',
	startedAt: d('2026-01-02T00:00:00'),
	finishedAt: d('2026-01-09T00:00:00'),
	shelfIds: ['r1'],
	link1000kitap: '',
	coverPath: '',
	coverThumbUrl: '',
	coverFullUrl: '',
	coverUrlExternal: 'https://example.com/k.jpg',
	addedAt: null,
	createdAt: d('2026-01-01T10:00:00Z'),
	updatedAt: d('2026-01-09T10:00:00Z'),
	deletedAt: null,
	...p
});

const data = (): BackupData => ({
	books: [
		book(),
		book({ id: 'b2', title: 'Çöpteki', status: 'unread', deletedAt: d('2026-02-01T00:00:00Z') })
	],
	shelves: [{ id: 'r1', name: 'Roman', order: 0, createdAt: d('2026-01-01T00:00:00Z') }],
	notes: [
		{
			id: 'n1',
			bookId: 'b1',
			text: 'Işık, “gölge”.',
			page: 12,
			photoPaths: [],
			photoUrls: [],
			createdAt: d('2026-01-03T00:00:00Z'),
			updatedAt: null
		}
	],
	loans: [
		{
			id: 'l1',
			bookId: 'b1',
			personId: 'p1',
			lentAt: d('2026-02-01T00:00:00'),
			dueAt: null,
			returnedAt: d('2026-02-10T00:00:00'),
			note: '',
			direction: 'out',
			createdAt: d('2026-02-01T00:00:00Z'),
			updatedAt: null
		}
	],
	people: [{ id: 'p1', name: 'Ahmet', createdAt: d('2026-02-01T00:00:00Z') }]
});

describe('JSON yedek', () => {
	test('yedek alınıp aynen geri okunur', () => {
		const text = JSON.stringify(makeBackup(data(), d('2026-03-01T00:00:00Z')));
		const r = parseBackup(text, 'u1');
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		expect(r.data.books.map((b) => b.id)).toEqual(['b1', 'b2']);
		expect(r.data.books[0]).toMatchObject({
			title: 'Kürk Mantolu Madonna',
			authors: ['Sabahattin Ali'],
			status: 'read',
			pageCount: 160,
			shelfIds: ['r1']
		});
		expect(r.data.books[0].startedAt?.getTime()).toBe(d('2026-01-02T00:00:00').getTime());
		expect(r.data.books[1].deletedAt).toEqual(d('2026-02-01T00:00:00Z'));
		expect(r.data.shelves).toEqual([
			{ id: 'r1', name: 'Roman', order: 0, createdAt: d('2026-01-01T00:00:00Z') }
		]);
		expect(r.data.notes[0]).toMatchObject({ bookId: 'b1', text: 'Işık, “gölge”.', page: 12 });
		expect(r.data.loans[0].returnedAt).toEqual(d('2026-02-10T00:00:00'));
		expect(r.data.people[0].name).toBe('Ahmet');
		expect(r.skipped).toBe(0);
	});

	test('bozuk ya da başka dosya: anlaşılır hata', () => {
		expect(parseBackup('{bozuk', 'u1')).toEqual({
			ok: false,
			error: 'Bu dosya okunamadı. Kitaplığım yedeği (JSON) seç.'
		});
		expect(parseBackup('{"books":[]}', 'u1')).toEqual({
			ok: false,
			error: 'Bu dosya bir Kitaplığım yedeği değil.'
		});
		expect(parseBackup('[1,2]', 'u1')).toEqual({ ok: false, error: 'Bu dosya bir Kitaplığım yedeği değil.' });
		expect(parseBackup('{"app":"kitapligim","version":2}', 'u1')).toEqual({
			ok: false,
			error: 'Bu yedek uygulamanın daha yeni bir sürümüyle alınmış.'
		});
	});

	test('kural sınırlarına uyacak biçimde temizlenir, uymayan kayıt atlanır', () => {
		const raw = {
			app: 'kitapligim',
			version: 1,
			books: [
				{
					id: 'a',
					title: 'x'.repeat(250),
					authors: Array(12).fill('Y'),
					status: 'bilinmez',
					shelfIds: Array(25).fill('r'),
					pageCount: 0
				},
				{ id: 'b', title: '   ' },
				{ id: 'c/d', title: 'Yol' },
				{ id: '__x__', title: 'Ayrılmış' },
				{ id: 'e', title: 'Tamam', isbn: '978-975-07-1938-7', currentPage: 30000 }
			],
			shelves: [
				{ id: 's', name: 'y'.repeat(50) },
				{ id: 't', name: '' }
			],
			notes: [
				{
					id: 'n',
					bookId: 'a',
					text: 'z'.repeat(6000),
					page: 0,
					photoPaths: Array.from({ length: 8 }, (_, i) => `users/u1/notes/n/${i}.jpg`),
					photoUrls: Array.from({ length: 8 }, (_, i) => `https://s/${i}.jpg`)
				},
				{ id: 'm', text: 'kitapsız' }
			],
			loans: [
				{ id: 'l', bookId: 'a', personId: 'p' },
				{ id: 'k', bookId: 'a', personId: 'p', lentAt: '2026-01-01T00:00:00Z', note: 'q'.repeat(600) }
			],
			people: [{ id: 'p', name: 'w'.repeat(70) }]
		};
		const r = parseBackup(JSON.stringify(raw), 'u1');
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		expect(r.data.books.map((b) => b.id)).toEqual(['a', 'e']);
		const a = r.data.books[0];
		expect(a.title).toHaveLength(200);
		expect(a.authors).toHaveLength(10);
		expect(a.status).toBe('unread');
		expect(a.shelfIds).toHaveLength(20);
		expect(a.pageCount).toBeNull();
		expect(r.data.books[1].isbn).toBe('9789750719387');
		expect(r.data.books[1].currentPage).toBeNull();
		expect(r.data.shelves).toEqual([{ id: 's', name: 'y'.repeat(40), order: 0, createdAt: null }]);
		expect(r.data.notes).toHaveLength(1);
		expect(r.data.notes[0].text).toHaveLength(5000);
		expect(r.data.notes[0].page).toBeNull();
		expect(r.data.notes[0].photoPaths).toHaveLength(6);
		expect(r.data.loans.map((l) => l.id)).toEqual(['k']);
		expect(r.data.loans[0].note).toHaveLength(500);
		expect(r.data.people[0].name).toHaveLength(60);
		expect(r.skipped).toBe(6);
	});

	test('bağlantı ve dosya yolları formdaki kurallarla temizlenir (javascript:, http, başka kullanıcı)', () => {
		const raw = {
			app: 'kitapligim',
			version: 1,
			books: [
				{
					id: 'a',
					title: 'Kötü',
					link1000kitap: 'javascript:alert(1)',
					coverUrlExternal: 'http://example.com/k.jpg',
					coverThumbUrl: 'javascript:x',
					coverFullUrl: 'data:text/html,x',
					coverPath: 'users/baskasi/covers/a.jpg'
				},
				{
					id: 'b',
					title: 'İyi',
					link1000kitap: 'https://1000kitap.com/kitap/huzur',
					coverUrlExternal: 'https://example.com/k.jpg',
					coverThumbUrl: 'https://firebasestorage.googleapis.com/t.jpg',
					coverFullUrl: 'https://firebasestorage.googleapis.com/f.jpg',
					coverPath: 'users/u1/covers/b.jpg'
				}
			],
			notes: [
				{
					id: 'n',
					bookId: 'a',
					text: 'x',
					photoPaths: [
						'users/u1/notes/n/1.jpg',
						'users/baskasi/notes/n/2.jpg',
						'users/u1/../x',
						'users/u1/notes/n/4.jpg'
					],
					photoUrls: ['https://s/1.jpg', 'https://s/2.jpg', 'https://s/3.jpg', 'javascript:x']
				}
			]
		};
		const r = parseBackup(JSON.stringify(raw), 'u1');
		expect(r.ok).toBe(true);
		if (!r.ok) return;
		const [a, b] = r.data.books;
		expect(a).toMatchObject({
			link1000kitap: '',
			coverUrlExternal: '',
			coverThumbUrl: '',
			coverFullUrl: '',
			coverPath: ''
		});
		expect(b).toMatchObject({
			link1000kitap: 'https://1000kitap.com/kitap/huzur',
			coverUrlExternal: 'https://example.com/k.jpg',
			coverThumbUrl: 'https://firebasestorage.googleapis.com/t.jpg',
			coverFullUrl: 'https://firebasestorage.googleapis.com/f.jpg',
			coverPath: 'users/u1/covers/b.jpg'
		});
		// Yol ve adres çift olarak tutulur: biri geçersizse ikisi birden düşer.
		expect(r.data.notes[0].photoPaths).toEqual(['users/u1/notes/n/1.jpg']);
		expect(r.data.notes[0].photoUrls).toEqual(['https://s/1.jpg']);
	});
});

describe('CSV', () => {
	test('dışa aktarılan CSV aynen geri okunur (Türkçe, virgül, tırnak, satır sonu)', () => {
		const tricky = book({
			id: 'b3',
			title: 'Dava, "Kafka"\nikinci satır',
			authors: ['Franz Kafka', 'Çevirmen İğdeli'],
			status: 'reading',
			isbn: '',
			pageCount: null,
			startedAt: d('2026-03-04T00:00:00'),
			finishedAt: null
		});
		const csv = booksToCsv([book(), tricky], [{ id: 'r1', name: 'Roman' }]);
		expect(csv.startsWith('﻿')).toBe(true);
		expect(csv.split('\r\n')[0]).toBe(
			'﻿Başlık,Yazarlar,Yayınevi,ISBN,Sayfa,Durum,Başlama,Bitiş,Raflar,1000Kitap'
		);
		const r = parseBooksCsv(csv);
		expect(r.skipped).toBe(0);
		expect(r.books).toHaveLength(2);
		expect(r.books[0]).toMatchObject({
			title: 'Kürk Mantolu Madonna',
			authors: ['Sabahattin Ali'],
			publisher: 'YKY',
			isbn: '9789753638029',
			pageCount: 160,
			status: 'read'
		});
		expect(r.books[0].finishedAt?.getTime()).toBe(d('2026-01-09T00:00:00').getTime());
		expect(r.books[1]).toMatchObject({
			title: 'Dava, "Kafka"\nikinci satır',
			authors: ['Franz Kafka', 'Çevirmen İğdeli'],
			status: 'reading',
			pageCount: null
		});
		expect(r.books[1].startedAt?.getTime()).toBe(d('2026-03-04T00:00:00').getTime());
	});

	test('noktalı virgül ayırıcı ve İngilizce başlıklar; başlıksız satır atlanır', () => {
		const csv =
			'Title;Author;ISBN;Pages;Status\r\n"Saatleri Ayarlama Enstitüsü";Ahmet Hamdi Tanpınar;9789759954345;382;read\r\n;Yazar;;;\r\nHuzur;Tanpınar;;abc;okunmadı\n';
		const r = parseBooksCsv(csv);
		expect(r.books).toHaveLength(2);
		expect(r.books[0]).toMatchObject({
			title: 'Saatleri Ayarlama Enstitüsü',
			authors: ['Ahmet Hamdi Tanpınar'],
			isbn: '9789759954345',
			pageCount: 382,
			status: 'read'
		});
		expect(r.books[1]).toMatchObject({ title: 'Huzur', pageCount: null, status: 'unread' });
		expect(r.skipped).toBe(1);
	});

	test('başlık sütunu yoksa hata', () => {
		expect(() => parseBooksCsv('a,b\n1,2')).toThrow(
			'CSV dosyasında "Başlık" (ya da "Title") sütunu bulunamadı.'
		);
	});
});
