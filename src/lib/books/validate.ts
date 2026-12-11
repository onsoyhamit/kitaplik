import { t } from '#lib/i18n/index.ts';
import type { BookInput } from './model.ts';

export function normalizeIsbn(raw: string): string {
	return raw.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidIsbn(isbn: string): boolean {
	if (/^\d{9}[\dX]$/.test(isbn)) {
		let sum = 0;
		for (let i = 0; i < 10; i++) sum += (isbn[i] === 'X' ? 10 : Number(isbn[i])) * (10 - i);
		return sum % 11 === 0;
	}
	if (/^\d{13}$/.test(isbn)) {
		let sum = 0;
		for (let i = 0; i < 12; i++) sum += Number(isbn[i]) * (i % 2 ? 3 : 1);
		return (10 - (sum % 10)) % 10 === Number(isbn[12]);
	}
	return false;
}

export type FieldErrors = Partial<Record<keyof BookInput, string>>;

export const LIMITS = {
	title: 200,
	author: 100,
	authors: 10,
	publisher: 200,
	pages: 20000,
	link: 500
} as const;

/** Kaldığın sayfa için hata metni; geçerliyse undefined. */
export function currentPageError(n: number | null, pageCount: number | null): string | undefined {
	if (n === null) return undefined;
	if (!Number.isInteger(n) || n < 1 || n > LIMITS.pages)
		return t('Kaldığın sayfa 1 ile 20.000 arasında olmalı.');
	if (pageCount !== null && n > pageCount) return t('Kaldığın sayfa, sayfa sayısından büyük olamaz.');
	return undefined;
}

export function validateBookInput(
	i: BookInput
): { ok: true; data: BookInput } | { ok: false; errors: FieldErrors } {
	const data: BookInput = {
		...i,
		title: i.title.trim(),
		authors: i.authors.map((a) => a.trim()).filter(Boolean),
		publisher: i.publisher.trim(),
		isbn: normalizeIsbn(i.isbn),
		link1000kitap: i.link1000kitap.trim(),
		coverUrlExternal: i.coverUrlExternal.trim()
	};
	const e: FieldErrors = {};
	if (!data.title) e.title = t('Kitabın adını yaz.');
	else if (data.title.length > LIMITS.title) e.title = t('Kitap adı en fazla 200 karakter olabilir.');
	if (data.authors.length > LIMITS.authors) e.authors = t('En fazla 10 yazar eklenebilir.');
	else if (data.authors.some((a) => a.length > LIMITS.author))
		e.authors = t('Yazar adı en fazla 100 karakter olabilir.');
	if (data.publisher.length > LIMITS.publisher) e.publisher = t('Yayınevi en fazla 200 karakter olabilir.');
	if (data.isbn && !isValidIsbn(data.isbn)) e.isbn = t('ISBN geçerli görünmüyor.');
	const pagesOk = (n: number | null) => n === null || (Number.isInteger(n) && n >= 1 && n <= LIMITS.pages);
	if (!pagesOk(data.pageCount)) e.pageCount = t('Sayfa sayısı 1 ile 20.000 arasında olmalı.');
	// Kaldığın sayfa ve tarih sırası yalnız formda görünürken denetlenir: gizli eski değer kaydı engellemesin.
	const cp = data.status === 'reading' ? currentPageError(data.currentPage, data.pageCount) : null;
	if (cp) e.currentPage = cp;
	if (data.link1000kitap && !data.link1000kitap.startsWith('https://1000kitap.com/'))
		e.link1000kitap = t('1000Kitap bağlantısı https://1000kitap.com/ ile başlamalı.');
	else if (data.link1000kitap.length > LIMITS.link) e.link1000kitap = t('Bağlantı çok uzun.');
	if (data.coverUrlExternal && !/^https:\/\//.test(data.coverUrlExternal))
		e.coverUrlExternal = t('Kapak adresi https:// ile başlamalı.');
	if (data.status === 'read' && data.startedAt && data.finishedAt && data.finishedAt < data.startedAt)
		e.finishedAt = t('Bitiş tarihi başlangıçtan önce olamaz.');
	return Object.keys(e).length ? { ok: false, errors: e } : { ok: true, data };
}
