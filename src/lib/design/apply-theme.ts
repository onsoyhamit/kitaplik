import { ACCENTS, HEX_COLOR, THEMES, customAccent, type ThemeName } from './themes.ts';
import { DEFAULT_SETTINGS, type Accent, type Settings, type Theme } from '../data/profile-logic.ts';

/** static/theme-init.js da aynı anahtarı okur: ilk çizimden önce tema ve yazı boyutu uygulanır. */
export const STORAGE_KEY = 'kitapligim.settings';
const THEME_PREFS: Theme[] = ['system', 'light', 'dark'];
const SCALES = [0.9, 1, 1.15, 1.3];

function isAccent(v: unknown): v is Accent {
	return typeof v === 'string' && (Object.hasOwn(ACCENTS, v) || HEX_COLOR.test(v));
}

export function resolveTheme(pref: Theme, prefersDark: boolean): ThemeName {
	return pref === 'system' ? (prefersDark ? 'dark' : 'light') : pref;
}

export function prefersDark(): boolean {
	return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applySettings(s: Settings, dark = prefersDark()): void {
	if (typeof document === 'undefined') return; // sunucu/Node: çizilecek sayfa yok
	const theme = resolveTheme(s.theme, dark);
	const html = document.documentElement;
	html.dataset.theme = theme;
	const accent = isAccent(s.accent) ? s.accent : 'teal';
	const custom = accent.startsWith('#') ? accent : null;
	html.dataset.accent = custom ? 'custom' : accent;
	if (custom) {
		const c = customAccent(custom, theme);
		html.style.setProperty('--accent', c.accent);
		html.style.setProperty('--on-accent', c.onAccent);
	} else {
		html.style.removeProperty('--accent');
		html.style.removeProperty('--on-accent');
	}
	html.style.fontSize = `${16 * s.fontScale}px`;
	document.querySelector('meta[name=theme-color]')?.setAttribute('content', THEMES[theme].bg);
	try {
		// accentVars: theme-init.js rengi hesaplayamaz; iki temanın hazır değerini buradan okur.
		const accentVars = custom && {
			light: customAccent(custom, 'light'),
			dark: customAccent(custom, 'dark')
		};
		localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				theme: s.theme,
				fontScale: s.fontScale,
				...(s.accent ? { accent: s.accent } : {}),
				...(accentVars ? { accentVars } : {})
			})
		);
	} catch {
		// Gizli sekme vb.: bellek yoksa yalnız bu açılışa uygulanır.
	}
}

const DIRTY_KEY = 'kitapligim.settingsDirty';

/**
 * Bu cihazda seçilmiş ama hesaba henüz yazılmamış ayar var mı? Uygulama yazma bitmeden kapanırsa
 * sonraki açılışta sunucudaki eski değer yerel seçimi ezmesin, yazma yeniden gönderilsin.
 */
export function settingsDirty(): boolean {
	try {
		return localStorage.getItem(DIRTY_KEY) === '1';
	} catch {
		return false;
	}
}

export function markSettingsDirty(): void {
	try {
		localStorage.setItem(DIRTY_KEY, '1');
	} catch {
		// depolama yok: yalnız bu açılış
	}
}

export function clearSettingsDirty(): void {
	try {
		localStorage.removeItem(DIRTY_KEY);
	} catch {
		// depolama yok
	}
}

export function readStoredSettings(): Settings {
	try {
		const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Settings> | null;
		if (v && THEME_PREFS.includes(v.theme as Theme) && SCALES.includes(v.fontScale as number)) {
			const out: Settings = { theme: v.theme as Theme, fontScale: v.fontScale as Settings['fontScale'] };
			if (isAccent(v.accent)) out.accent = v.accent;
			return out;
		}
	} catch {
		// bozuk kayıt
	}
	return { ...DEFAULT_SETTINGS };
}
