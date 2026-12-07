// Kapağı olmayan kitabın kapağına yazılacak yazı: ilk kelime bölünmez, sığacak kadar küçülür.

/** Başlık yazı tipinde yaklaşık harf genişliği (em): dar, geniş, büyük, küçük. */
const width = (c: string) =>
	/[iıîlİI.,:;'’!|]/.test(c) ? 0.36 : /[MWmw]/.test(c) ? 0.92 : /\p{Lu}/u.test(c) ? 0.74 : 0.6;

export function coverLabel(title: string, size: 'thumb' | 'full'): { text: string; px: number } {
	// Yazıya kalan genişlik, en büyük ve en küçük yazı, baş harf boyu.
	const [room, max, min, big] = size === 'thumb' ? [36, 12, 7, 18] : [80, 16, 9, 36];
	const words = title.trim().split(/\s+/);
	const em = [...words[0]].reduce((sum, c) => sum + width(c), 0);
	const px = Math.min(max, Math.floor((room / em) * 2) / 2);
	if (px >= min) return { text: words[0], px };
	return {
		text: words
			.slice(0, 3)
			.map((w) => [...w][0].toLocaleUpperCase('tr'))
			.join(''),
		px: big
	};
}
