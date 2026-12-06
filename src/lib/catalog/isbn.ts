// ISBN yardımcıları (saf). Barkoddan, formdan ve katalogdan gelen numaralar aynı biçime indirgenir.

/** Yalnız rakamlar ve (ISBN-10 sağlaması için) sondaki X kalır. */
export function cleanIsbn(s: string): string {
	const up = s.toUpperCase().replace(/[^0-9X]/g, '');
	// X yalnız son hane olabilir.
	return up.slice(0, -1).replace(/X/g, '') + up.slice(-1);
}

function valid10(d: string): boolean {
	if (!/^\d{9}[\dX]$/.test(d)) return false;
	let sum = 0;
	for (let i = 0; i < 10; i++) sum += (d[i] === 'X' ? 10 : Number(d[i])) * (10 - i);
	return sum % 11 === 0;
}

function check13(first12: string): number {
	let sum = 0;
	for (let i = 0; i < 12; i++) sum += Number(first12[i]) * (i % 2 ? 3 : 1);
	return (10 - (sum % 10)) % 10;
}

function valid13(d: string): boolean {
	return /^\d{13}$/.test(d) && check13(d) === Number(d[12]);
}

export function isValidIsbn(s: string): boolean {
	const d = cleanIsbn(s);
	return valid10(d) || valid13(d);
}

/** Geçerli ISBN'i 13 haneli biçime çevirir; geçersizse null. */
export function toIsbn13(s: string): string | null {
	const d = cleanIsbn(s);
	if (valid13(d)) return d;
	if (!valid10(d)) return null;
	const body = '978' + d.slice(0, 9);
	return body + check13(body);
}

/** Barkod kitap barkoduysa (978/979 önekli, geçerli EAN-13) ISBN'i döner. */
export function isbnFromBarcode(code: string): string | null {
	return /^97[89]\d{10}$/.test(code) && valid13(code) ? code : null;
}

/** İki ISBN aynı kitabı mı gösteriyor? (10/13 biçimi, tire ve boşluk fark etmez.) */
export function sameIsbn(a: string, b: string): boolean {
	const x = toIsbn13(a);
	const y = toIsbn13(b);
	if (x && y) return x === y;
	const ca = cleanIsbn(a);
	return ca !== '' && ca === cleanIsbn(b);
}
