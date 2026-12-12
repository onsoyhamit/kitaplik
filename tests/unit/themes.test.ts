import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
	ACCENTS,
	THEMES,
	contrastRatio,
	customAccent,
	hexToHsl,
	hslToHex,
	type ThemeColors
} from '#lib/design/themes.ts';

const CSS_VAR: Record<keyof ThemeColors, string> = {
	bg: '--bg',
	surface: '--surface',
	text: '--text',
	muted: '--muted',
	accent: '--accent',
	onAccent: '--on-accent',
	border: '--border',
	stNo: '--st-no',
	stWip: '--st-wip',
	stOk: '--st-ok',
	onSt: '--on-st',
	warn: '--warn',
	warnBg: '--warn-bg'
};

const css = readFileSync('src/lib/styles/tokens.css', 'utf8');

/** `[data-theme='x'] { ... }` bloğundaki değişkenleri okur. */
function themeBlock(name: string): Record<string, string> {
	const m = css.match(new RegExp(`\\[data-theme='${name}'\\][^{]*\\{([^}]*)\\}`));
	if (!m) throw new Error(`tokens.css içinde ${name} bloğu yok`);
	return Object.fromEntries([...m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((x) => [x[1], x[2].trim()]));
}

test('contrastRatio siyah/beyaz = 21', () => expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1));
test('contrastRatio aynı renk = 1', () => expect(contrastRatio('#2F6D78', '#2f6d78')).toBeCloseTo(1, 5));

for (const [name, t] of Object.entries(THEMES)) {
	describe(name, () => {
		test('metin renkleri AA geçer (≥ 4.5)', () => {
			for (const fg of [t.text, t.muted, t.accent])
				for (const bg of [t.bg, t.surface]) expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
			expect(contrastRatio(t.onAccent, t.accent)).toBeGreaterThanOrEqual(4.5);
			expect(contrastRatio(t.warn, t.warnBg)).toBeGreaterThanOrEqual(4.5);
		});
		test('okuma durumu renkleri simge için yeterli (≥ 3)', () => {
			for (const st of [t.stNo, t.stWip, t.stOk]) {
				expect(contrastRatio(st, t.bg)).toBeGreaterThanOrEqual(3);
				expect(contrastRatio(st, t.surface)).toBeGreaterThanOrEqual(3);
				expect(contrastRatio(t.onSt, st)).toBeGreaterThanOrEqual(3);
			}
		});
		test('tokens.css ile birebir aynı', () => {
			const block = themeBlock(name);
			for (const [key, cssVar] of Object.entries(CSS_VAR))
				expect(block[cssVar]?.toLowerCase(), cssVar).toBe(t[key as keyof ThemeColors].toLowerCase());
		});
	});
}

test('plan değerleri: açık ve Mürekkep temaları', () => {
	expect(THEMES.light.bg).toBe('#F7F3EC');
	expect(THEMES.light.accent).toBe('#2F6D78');
	expect(THEMES.dark.bg).toBe('#0F1A2B');
	expect(THEMES.dark.accent).toBe('#8FD0E0');
});

test('tokens.css 12px altında yazı boyutu tanımlamaz', () => {
	const sizes = [...css.matchAll(/--fs-(\d+):/g)].map((m) => +m[1]);
	expect(sizes).toEqual([12, 14, 16, 18, 22, 28, 36]);
});

describe('vurgu renkleri', () => {
	test('deniz (teal) temaların kendi vurgusudur', () => {
		for (const name of ['light', 'dark'] as const) {
			expect(ACCENTS.teal[name].accent).toBe(THEMES[name].accent);
			expect(ACCENTS.teal[name].onAccent).toBe(THEMES[name].onAccent);
		}
	});
	for (const [accent, byTheme] of Object.entries(ACCENTS))
		for (const [name, c] of Object.entries(byTheme)) {
			const t = THEMES[name as keyof typeof THEMES];
			test(`${accent} × ${name} AA geçer ve tokens.css ile aynı`, () => {
				for (const bg of [t.bg, t.surface]) expect(contrastRatio(c.accent, bg)).toBeGreaterThanOrEqual(4.5);
				expect(contrastRatio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
				if (accent === 'teal') return;
				const head = `[data-theme='${name}'][data-accent='${accent}'] {`;
				const at = css.indexOf(head);
				expect(at, `${accent}/${name} bloğu`).toBeGreaterThan(-1);
				const block = css.slice(at, css.indexOf('}', at)).toLowerCase();
				expect(block).toContain(`--accent: ${c.accent.toLowerCase()};`);
				expect(block).toContain(`--on-accent: ${c.onAccent.toLowerCase()};`);
			});
		}
});

describe('özel vurgu rengi', () => {
	test('altı hazır renk vardır', () => {
		expect(Object.keys(ACCENTS)).toEqual(['teal', 'amber', 'forest', 'brick', 'navy', 'plum']);
	});
	test('HSL ↔ hex gidiş dönüşü', () => {
		expect(hslToHex(0, 1, 0.5)).toBe('#ff0000');
		expect(hexToHsl('#ff0000')).toEqual([0, 1, 0.5]);
		const [h, s, l] = hexToHsl(hslToHex(265, 0.6, 0.42));
		expect(Math.round(h)).toBe(265);
		expect(s).toBeCloseTo(0.6, 1);
		expect(l).toBeCloseTo(0.42, 2);
	});
	test('her renk ve tonda iki temada da AA geçer', () => {
		for (let h = 0; h < 360; h += 15)
			for (let l = 0.2; l <= 0.8; l += 0.1)
				for (const name of ['light', 'dark'] as const) {
					const t = THEMES[name];
					const c = customAccent(hslToHex(h, 0.6, l), name);
					for (const bg of [t.bg, t.surface]) expect(contrastRatio(c.accent, bg)).toBeGreaterThanOrEqual(4.5);
					expect(contrastRatio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
				}
	});
	test('zaten okunaklı olan renk değiştirilmez', () => {
		expect(customAccent('#5c29a3', 'light').accent).toBe('#5c29a3');
	});
});
