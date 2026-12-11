import { lang } from '#lib/i18n/index.ts';

const VOWELS = 'aıoueiöüAIOUEİÖÜ';

/** Türkçe iyelik eki: Hamit'in, Can'ın, Ayşe'nin, Banu'nun. */
function possessive(name: string): string {
	const lower = name.toLocaleLowerCase('tr');
	const lastVowel = [...lower].reverse().find((c) => VOWELS.includes(c));
	const v = !lastVowel
		? 'i'
		: 'aı'.includes(lastVowel)
			? 'ı'
			: 'ei'.includes(lastVowel)
				? 'i'
				: 'ou'.includes(lastVowel)
					? 'u'
					: 'ü';
	const endsWithVowel = VOWELS.includes(lower.at(-1) ?? '');
	return `${name}'${endsWithVowel ? 'n' : ''}${v}n`;
}

/** Başlık üst yazısı: kullanıcının ilk adından "Hamit'in Kütüphanesi"; ad yoksa "Kişisel Kütüphane". */
export function libraryTitle(displayName: string | null | undefined): string {
	const first = displayName?.trim().split(/\s+/)[0] ?? '';
	if (!/\p{L}/u.test(first)) return lang === 'en' ? 'Personal Library' : 'Kişisel Kütüphane';
	if (lang === 'en') return `${first}'s Library`;
	return `${possessive(first)} Kütüphanesi`;
}
