// 1.4.9'dan geri gelen davranışların saf mantığı.
import { describe, expect, it } from 'vitest';
import { toBook } from '#lib/books/convert.ts';
import { readListView } from '#lib/books/list-view.ts';
import { addedDate, sortBooks, type Book } from '#lib/books/model.ts';
import { matchHit, fillMissing } from '#lib/catalog/fill.ts';
import { is1000kitap, search1000Url } from '#lib/catalog/link1000.ts';
import type { CatalogHit } from '#lib/catalog/lookup.ts';
import { makeBackup, parseBackup } from '#lib/data/backup.ts';
import { libraryStats } from '#lib/books/stats.ts';
import { toLoan } from '#lib/loans/convert.ts';
import type { Loan } from '#lib/loans/logic.ts';
import { swipeTarget } from '#lib/ui/swipe.ts';

const book = (id: string, p: Partial<Book> = {}): Book => ({
	...toBook(id, { title: id }),
	createdAt: new Date(2026, 0, 1),
	...p
});
const loan = (id: string, p: Partial<Loan> = {}): Loan => ({
	...toLoan(id, { bookId: 'a', personId: 'p' }),
	...p
});
const hit = (title: string, authors: string[], p: Partial<CatalogHit> = {}): CatalogHit => ({
	title,
	authors,
	publisher: '',
	isbn: '9789750719387',
	pageCount: null,
	coverUrl: 'https://example.com/c.jpg',
	source: 'google',
	...p
});

describe('sekmeler arası kaydırma', () => {
	it('sola kaydırınca sağdaki sekme, sağa kaydırınca soldaki açılır', () => {
		expect(swipeTarget('/', -90, 5)).toBe('/kutuphane');
		expect(swipeTarget('/kutuphane', -90, 5)).toBe('/profil');
		expect(swipeTarget('/kutuphane', 90, 5)).toBe('/');
	});
	it('uçta, kısa harekette, dikey kaydırmada ve sekme olmayan sayfada bir şey olmaz', () => {
		expect(swipeTarget('/', 90, 0)).toBeNull();
		expect(swipeTarget('/profil', -90, 0)).toBeNull();
		expect(swipeTarget('/', -30, 0)).toBeNull();
		expect(swipeTarget('/kutuphane', -90, 80)).toBeNull();
		expect(swipeTarget('/ekle', -90, 0)).toBeNull();
	});
});

describe('eklenme tarihi', () => {
	it('elle verilen tarih, kayıt tarihinin yerine geçer ve sıralamayı belirler', () => {
		const old = book('eski', { createdAt: new Date(2026, 5, 1), addedAt: new Date(2020, 0, 1) });
		const young = book('yeni', { createdAt: new Date(2026, 0, 1) });
		expect(addedDate(old)).toEqual(new Date(2020, 0, 1));
		expect(sortBooks([old, young], 'added').map((b) => b.id)).toEqual(['yeni', 'eski']);
	});
	it('yön ters çevrilebilir', () => {
		const list = [book('Z', { title: 'Z' }), book('A', { title: 'A' })];
		expect(sortBooks(list, 'title').map((b) => b.id)).toEqual(['A', 'Z']);
		expect(sortBooks(list, 'title', -1).map((b) => b.id)).toEqual(['Z', 'A']);
	});
	it('liste görünümü yönü saklar; geçersizse 1', () => {
		expect(readListView({ getItem: () => '{"dir":-1}' }).dir).toBe(-1);
		expect(readListView({ getItem: () => '{"dir":7}' }).dir).toBe(1);
	});
});

describe('ödünç alma', () => {
	it('yönü olmayan eski kayıt "verdim" sayılır', () => {
		expect(loan('1').direction).toBe('out');
		expect(toLoan('2', { direction: 'in' }).direction).toBe('in');
	});
	it('yedek yönü ve eklenme tarihini korur', () => {
		const data = {
			books: [book('a', { addedAt: new Date('2020-03-04T00:00:00.000Z') })],
			shelves: [],
			notes: [],
			loans: [loan('l', { direction: 'in' })],
			people: []
		};
		const r = parseBackup(JSON.stringify(makeBackup(data)), 'u');
		if (!r.ok) throw new Error(r.error);
		expect(r.data.loans[0].direction).toBe('in');
		expect(r.data.books[0].addedAt?.toISOString()).toBe('2020-03-04T00:00:00.000Z');
	});
});

describe('istatistikler', () => {
	it('1.4.9 sayfasındaki sayıları hesaplar; çöptekiler sayılmaz', () => {
		const now = new Date(2026, 11, 7);
		const books = [
			book('a', { status: 'read', createdAt: new Date(2026, 11, 1) }),
			book('b', { status: 'reading', createdAt: new Date(2026, 9, 1) }),
			book('c', { createdAt: new Date(2025, 0, 1) }),
			book('x', { status: 'read', deletedAt: now })
		];
		const loans = [
			loan('1', { bookId: 'a' }),
			loan('2', { bookId: 'b', direction: 'in' }),
			loan('3', { bookId: 'c', returnedAt: now })
		];
		const s = libraryStats(books, loans, new Set(['a', 'x']), now);
		expect(s).toMatchObject({
			total: 3,
			read: 1,
			reading: 1,
			unread: 1,
			readPercent: 33,
			lentOut: 1,
			borrowed: 1,
			pastOut: 1,
			pastIn: 0,
			addedThisYear: 2,
			addedThisMonth: 1,
			withNotes: 1
		});
		expect(s.months.map((m) => m.count)).toEqual([0, 0, 0, 1, 0, 1]);
		expect(s.months.at(-1)?.label).toBe('Ara');
	});
});

describe('1000kitap bağlantısı', () => {
	it('yalnız 1000kitap adresi kabul edilir', () => {
		expect(is1000kitap('https://1000kitap.com/kitap/x--1')).toBe(true);
		expect(is1000kitap('https://example.com/1000kitap.com/')).toBe(false);
		expect(is1000kitap('javascript:alert(1)')).toBe(false);
	});
	it('arama adresi kitabın adını ve yazarını taşır', () => {
		expect(search1000Url({ title: 'Suç ve Ceza', authors: ['Dostoyevski'] })).toBe(
			'https://1000kitap.com/ara?q=Su%C3%A7%20ve%20Ceza%20Dostoyevski&bolum=kitaplar'
		);
	});
});

describe('eksik kapak ve ISBN bulma', () => {
	it('yalnız adı ve (varsa) yazarı tutan sonucu kabul eder', () => {
		const b = { title: 'Kürk Mantolu Madonna', authors: ['Sabahattin Ali'] };
		const other = hit('Kuyucaklı Yusuf', ['Sabahattin Ali']);
		const wrongAuthor = hit('Kürk Mantolu Madonna', ['Başka Biri']);
		const right = hit('KÜRK MANTOLU MADONNA', ['S. Ali']);
		expect(matchHit(b, [other, wrongAuthor, right])).toBe(right);
		expect(matchHit(b, [other, wrongAuthor])).toBeNull();
	});
	it('yalnız eksik olanları arar, bulunanı kaydeder, durdurulunca bırakır', async () => {
		const books = [
			book('Bir', { title: 'Bir' }),
			book('İki', { title: 'İki', isbn: '9789750719387' }),
			book('Üç', { title: 'Üç' })
		];
		const saved: [string, unknown][] = [];
		let stop = false;
		const r = await fillMissing(books, 'isbn', {
			search: async (q) => (q === 'Bir' ? [hit('Bir', [])] : []),
			save: async (id, patch) => void saved.push([id, patch]),
			stopped: () => stop,
			progress: (p) => {
				if (p.done === 1) stop = true;
			},
			pause: async () => {}
		});
		expect(r).toEqual({ total: 2, done: 1, found: 1 });
		expect(saved).toEqual([['Bir', { isbn: '9789750719387' }]]);
	});
	it('kapak ararken kapağı olan kitaba dokunmaz', async () => {
		const books = [book('K', { title: 'K', coverUrlExternal: 'https://x/y.jpg' })];
		const r = await fillMissing(books, 'cover', {
			search: async () => [hit('K', [])],
			save: async () => {},
			stopped: () => false,
			progress: () => {},
			pause: async () => {}
		});
		expect(r.total).toBe(0);
	});
});
