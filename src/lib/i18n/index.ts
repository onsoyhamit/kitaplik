// Dil: kaynak metinler Türkçedir ve anahtarın kendisidir; İngilizce sözlük yalnız İngilizce seçiliyken
// iner (ilk yük büyümez). Dil değişince sayfa yeniden yüklenir, bu yüzden t() tepkisel değildir.
export type Lang = 'tr' | 'en';
export const LANG_KEY = 'kitapligim.lang';

function stored(): Lang {
	try {
		return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'tr';
	} catch {
		return 'tr';
	}
}
export const lang: Lang = stored();
/** Intl için */
export const locale = lang === 'en' ? 'en-GB' : 'tr-TR';

let dictionary: Readonly<Record<string, string>> = {};
export function useDictionary(next: Readonly<Record<string, string>>): void {
	dictionary = next;
}

// Üst düzey await: bu modülü içe aktaran her şey sözlük hazır olunca çalışır (modül sabitleri de çevrilir).
if (lang === 'en') {
	useDictionary((await import('./en.ts')).EN);
	document.documentElement.lang = 'en';
}

/** `t('{n} kitap', { n })`: çeviride "tekil|çoğul" yazılabilir; seçim `n` ile yapılır. */
export function t(text: string, params?: Record<string, string | number>): string {
	let out = dictionary[text] ?? text;
	const bar = out.indexOf('|');
	if (bar >= 0) out = params?.n === 1 ? out.slice(0, bar) : out.slice(bar + 1);
	return params ? out.replace(/\{(\w+)\}/g, (all, key) => String(params[key] ?? all)) : out;
}

export function setLanguage(next: Lang): void {
	try {
		localStorage.setItem(LANG_KEY, next);
	} catch {
		return; // saklanamıyorsa yeniden yüklemek de işe yaramaz
	}
	location.reload();
}
