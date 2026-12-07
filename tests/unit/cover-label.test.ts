import { describe, expect, it } from 'vitest';
import { coverLabel } from '#lib/ui/cover-label.ts';

describe('kapaksız kitabın kapak yazısı', () => {
	it('kısa kelime tam boyda yazılır', () => {
		expect(coverLabel('Dune', 'thumb')).toEqual({ text: 'Dune', px: 12 });
	});
	it('uzunca kelime bölünmez, küçülür', () => {
		const l = coverLabel('Saatleri Ayarlama Enstitüsü', 'thumb');
		expect(l.text).toBe('Saatleri');
		expect(l.px).toBeGreaterThanOrEqual(7);
		expect(l.px).toBeLessThan(12);
	});
	it('küçük kapağa okunur boyda sığmayan kelime yerine baş harfler gösterilir', () => {
		expect(coverLabel('Tutunamayanlar', 'thumb')).toEqual({ text: 'T', px: 18 });
		expect(coverLabel('istanbullulaştıramadıklarımız  hakkında', 'thumb').text).toBe('İH');
	});
	it('büyük kapakta aynı kelime tam sığar', () => {
		const l = coverLabel('Tutunamayanlar', 'full');
		expect(l.text).toBe('Tutunamayanlar');
		expect(l.px).toBeGreaterThanOrEqual(9);
	});
	it('boş başlık boş kapak verir', () => {
		expect(coverLabel('   ', 'thumb').text).toBe('');
	});
});
