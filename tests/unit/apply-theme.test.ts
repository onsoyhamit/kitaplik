// @vitest-environment happy-dom
import { beforeEach, expect, test } from 'vitest';
import { applySettings, readStoredSettings, resolveTheme, STORAGE_KEY } from '#lib/design/apply-theme.ts';
import { THEMES } from '#lib/design/themes.ts';

beforeEach(() => {
	localStorage.clear();
	document.documentElement.removeAttribute('data-theme');
	document.documentElement.style.fontSize = '';
	document.head.innerHTML = '<meta name="theme-color" content="#000000">';
});

test('sistem tercihi cihaz temasını izler', () => {
	expect(resolveTheme('system', true)).toBe('dark');
	expect(resolveTheme('system', false)).toBe('light');
});

test('açık seçim cihaz temasını ezer', () => {
	expect(resolveTheme('light', true)).toBe('light');
	expect(resolveTheme('dark', false)).toBe('dark');
});

test('ayarlar sayfaya ve sonraki açılış için belleğe uygulanır', () => {
	applySettings({ theme: 'dark', fontScale: 1.3 }, false);
	const html = document.documentElement;
	expect(html.dataset.theme).toBe('dark');
	expect(html.style.fontSize).toBe('20.8px');
	expect(document.querySelector('meta[name=theme-color]')?.getAttribute('content')).toBe(THEMES.dark.bg);
	expect(readStoredSettings()).toEqual({ theme: 'dark', fontScale: 1.3 });
});

test('bozuk ya da eksik kayıt varsayılana döner', () => {
	expect(readStoredSettings()).toEqual({ theme: 'system', fontScale: 1 });
	localStorage.setItem(STORAGE_KEY, '{bozuk');
	expect(readStoredSettings()).toEqual({ theme: 'system', fontScale: 1 });
	localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'neon', fontScale: 9 }));
	expect(readStoredSettings()).toEqual({ theme: 'system', fontScale: 1 });
});
