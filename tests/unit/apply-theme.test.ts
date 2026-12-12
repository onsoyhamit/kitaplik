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

test('vurgu rengi sayfaya ve belleğe uygulanır; varsayılan deniz', () => {
	applySettings({ theme: 'light', fontScale: 1, accent: 'amber' }, false);
	expect(document.documentElement.dataset.accent).toBe('amber');
	expect(readStoredSettings()).toEqual({ theme: 'light', fontScale: 1, accent: 'amber' });
	applySettings({ theme: 'light', fontScale: 1 }, false);
	expect(document.documentElement.dataset.accent).toBe('teal');
});

test('geçersiz vurgu kaydı yok sayılır, tema ve boyut korunur', () => {
	localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: 'dark', fontScale: 1, accent: 'pembe' }));
	expect(readStoredSettings()).toEqual({ theme: 'dark', fontScale: 1 });
});

test('özel renk satır içi değişkenle uygulanır; hazır renge dönünce silinir', () => {
	const html = document.documentElement;
	applySettings({ theme: 'light', fontScale: 1, accent: '#5c29a3' }, false);
	expect(html.dataset.accent).toBe('custom');
	expect(html.style.getPropertyValue('--accent')).toBe('#5c29a3');
	expect(html.style.getPropertyValue('--on-accent')).toBe('#FFFFFF');
	expect(readStoredSettings()).toEqual({ theme: 'light', fontScale: 1, accent: '#5c29a3' });
	applySettings({ theme: 'light', fontScale: 1, accent: 'plum' }, false);
	expect(html.dataset.accent).toBe('plum');
	expect(html.style.getPropertyValue('--accent')).toBe('');
});

test('bozuk özel renk deniz rengine döner', () => {
	applySettings({ theme: 'light', fontScale: 1, accent: '#12' as never }, false);
	expect(document.documentElement.dataset.accent).toBe('teal');
});
