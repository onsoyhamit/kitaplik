import { THEMES, type ThemeName } from './themes.ts';
import { DEFAULT_SETTINGS, type Settings, type Theme } from '../data/profile-logic.ts';

/** static/theme-init.js da aynı anahtarı okur: ilk çizimden önce tema ve yazı boyutu uygulanır. */
export const STORAGE_KEY = 'kitapligim.settings';
const THEME_PREFS: Theme[] = ['system', 'light', 'dark'];
const SCALES = [0.9, 1, 1.15, 1.3];

export function resolveTheme(pref: Theme, prefersDark: boolean): ThemeName {
	return pref === 'system' ? (prefersDark ? 'dark' : 'light') : pref;
}

export function prefersDark(): boolean {
	return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applySettings(s: Settings, dark = prefersDark()): void {
	const theme = resolveTheme(s.theme, dark);
	const html = document.documentElement;
	html.dataset.theme = theme;
	html.style.fontSize = `${16 * s.fontScale}px`;
	document.querySelector('meta[name=theme-color]')?.setAttribute('content', THEMES[theme].bg);
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: s.theme, fontScale: s.fontScale }));
	} catch {
		// Gizli sekme vb.: bellek yoksa yalnız bu açılışa uygulanır.
	}
}

export function readStoredSettings(): Settings {
	try {
		const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Settings> | null;
		if (v && THEME_PREFS.includes(v.theme as Theme) && SCALES.includes(v.fontScale as number)) {
			return { theme: v.theme as Theme, fontScale: v.fontScale as Settings['fontScale'] };
		}
	} catch {
		// bozuk kayıt
	}
	return { ...DEFAULT_SETTINGS };
}
