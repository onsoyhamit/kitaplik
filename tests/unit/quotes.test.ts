import { expect, test } from 'vitest';
import { QUOTES, quoteOfDay } from '../../src/lib/quotes/quotes.ts';

test('aynı gün aynı söz, ertesi gün sıradaki; liste başa döner', () => {
	const morning = quoteOfDay(new Date(2026, 11, 11, 0, 5));
	expect(quoteOfDay(new Date(2026, 11, 11, 23, 55))).toBe(morning);
	const i = QUOTES.indexOf(morning);
	expect(quoteOfDay(new Date(2026, 11, 12, 0, 5))).toBe(QUOTES[(i + 1) % QUOTES.length]);
	expect(quoteOfDay(new Date(2026, 11, 11 + QUOTES.length, 12))).toBe(morning);
});

test('her sözün iki dilde metni ve sahibi var, tekrar yok', () => {
	for (const q of QUOTES) {
		expect(q.tr && q.en && q.by).toBeTruthy();
		expect(q.tr.length).toBeLessThan(170);
	}
	expect(new Set(QUOTES.map((q) => q.tr)).size).toBe(QUOTES.length);
	expect(QUOTES.length).toBeGreaterThanOrEqual(40);
});
