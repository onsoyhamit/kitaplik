// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { countUp, typewriter } from '#lib/ui/motion.ts';

function setReduced(reduced: boolean) {
	vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduced && q.includes('reduce'), media: q }));
}

beforeEach(() =>
	vi.useFakeTimers({
		toFake: ['setInterval', 'clearInterval', 'setTimeout', 'requestAnimationFrame', 'performance']
	})
);
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

test('typewriter: azaltılmış harekette metni hemen yazar', () => {
	setReduced(true);
	const el = document.createElement('p');
	typewriter(el, "Hamit'in Kütüphanesi");
	expect(el.textContent).toBe("Hamit'in Kütüphanesi");
	expect(el.classList.contains('tw')).toBe(false);
});

test('typewriter: harf harf yazar, bitince imleci kaldırır', () => {
	setReduced(false);
	const el = document.createElement('p');
	typewriter(el, 'Kişisel');
	expect(el.textContent).toBe('');
	expect(el.classList.contains('tw')).toBe(true);
	vi.advanceTimersByTime(60);
	expect(el.textContent!.length).toBeGreaterThan(0);
	expect(el.textContent!.length).toBeLessThan(7);
	vi.advanceTimersByTime(7 * 44);
	expect(el.textContent).toBe('Kişisel');
	expect(el.classList.contains('done')).toBe(true);
});

test('typewriter: destroy zamanlayıcıyı durdurur', () => {
	setReduced(false);
	const el = document.createElement('p');
	const a = typewriter(el, 'Uzun bir başlık');
	a.destroy();
	vi.advanceTimersByTime(2000);
	expect(el.textContent).toBe('');
});

test('countUp: azaltılmış harekette hemen son değer', () => {
	setReduced(true);
	const el = document.createElement('b');
	countUp(el, 128);
	expect(el.textContent).toBe('128');
});

test('countUp: 750 ms içinde 0dan hedefe sayar', () => {
	setReduced(false);
	const el = document.createElement('b');
	countUp(el, 128);
	vi.advanceTimersByTime(300);
	const mid = Number(el.textContent);
	expect(mid).toBeGreaterThan(0);
	expect(mid).toBeLessThan(128);
	vi.advanceTimersByTime(600);
	expect(el.textContent).toBe('128');
});
