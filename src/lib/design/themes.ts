/** Tema renkleri için tek kaynak. `src/lib/styles/tokens.css` bu değerlerle birebir aynı tutulur (test denetler). */
export type ThemeName = 'light' | 'dark';

export type ThemeColors = {
	bg: string;
	surface: string;
	text: string;
	muted: string;
	accent: string;
	onAccent: string;
	border: string;
	/** Okuma durumu: okunmadı (kırmızı) */
	stNo: string;
	/** Okuma durumu: okuyorum (turuncu/sarı) */
	stWip: string;
	/** Okuma durumu: okundu (yeşil) */
	stOk: string;
	/** Dolu durum düğmesinin üstündeki simge rengi */
	onSt: string;
	/** Gecikmiş ödünç uyarısı */
	warn: string;
	warnBg: string;
};

export const THEMES: Record<ThemeName, ThemeColors> = {
	light: {
		bg: '#F7F3EC',
		surface: '#EFE8DC',
		text: '#2A2420',
		muted: '#5E544B',
		accent: '#2F6D78',
		onAccent: '#FFFFFF',
		border: '#D9CFBF',
		stNo: '#B3412F',
		stWip: '#995C0C',
		stOk: '#2E7D4F',
		onSt: '#FFFFFF',
		warn: '#9A4A1E',
		warnBg: '#F6E3D3'
	},
	// "Mürekkep"
	dark: {
		bg: '#0F1A2B',
		surface: '#172540',
		text: '#EDE6D6',
		muted: '#A9B3C6',
		accent: '#8FD0E0',
		onAccent: '#0F1A2B',
		border: '#2B3B5C',
		stNo: '#F08C7E',
		stWip: '#F2C46B',
		stOk: '#7FD49B',
		onSt: '#0F1A2B',
		warn: '#F4A27E',
		warnBg: '#3A2530'
	}
};

export type AccentName = 'teal' | 'amber' | 'forest' | 'brick' | 'navy' | 'plum';
export type AccentColors = { accent: string; onAccent: string };

/** Vurgu renkleri; deniz (teal) temaların kendi vurgusudur. tokens.css'teki `[data-accent]` blokları bunlarla aynı. */
export const ACCENTS: Record<AccentName, Record<ThemeName, AccentColors>> = {
	teal: {
		light: { accent: THEMES.light.accent, onAccent: THEMES.light.onAccent },
		dark: { accent: THEMES.dark.accent, onAccent: THEMES.dark.onAccent }
	},
	amber: {
		light: { accent: '#8A4A0F', onAccent: '#FFFFFF' },
		dark: { accent: '#F0B866', onAccent: '#0F1A2B' }
	},
	forest: {
		light: { accent: '#2E6B45', onAccent: '#FFFFFF' },
		dark: { accent: '#8ED3A5', onAccent: '#0F1A2B' }
	},
	brick: {
		light: { accent: '#A33B2E', onAccent: '#FFFFFF' },
		dark: { accent: '#F2A093', onAccent: '#0F1A2B' }
	},
	navy: {
		light: { accent: '#35558A', onAccent: '#FFFFFF' },
		dark: { accent: '#A9C1F5', onAccent: '#0F1A2B' }
	},
	plum: {
		light: { accent: '#74427F', onAccent: '#FFFFFF' },
		dark: { accent: '#D9ACE6', onAccent: '#0F1A2B' }
	}
};

/** Kullanıcının paletten seçtiği renk: `#rrggbb`. */
export const HEX_COLOR = /^#[0-9a-f]{6}$/;

/** h 0–360, s ve l 0–1. */
export function hslToHex(h: number, s: number, l: number): string {
	const a = s * Math.min(l, 1 - l);
	const f = (n: number) => {
		const k = (n + h / 30) % 12;
		const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
		return Math.round(255 * v)
			.toString(16)
			.padStart(2, '0');
	};
	return `#${f(0)}${f(8)}${f(4)}`;
}

export function hexToHsl(hex: string): [h: number, s: number, l: number] {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
	const max = Math.max(r, g, b);
	const d = max - Math.min(r, g, b);
	const l = max - d / 2;
	if (!d) return [0, 0, l];
	const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

/**
 * Seçilen rengi temaya uydurur: yazı olarak okunana kadar (zemin ve yüzeyde 4.5:1) açık temada
 * koyulaştırır, koyu temada açar. Renk tonu (hue) korunur.
 */
export function customAccent(hex: string, theme: ThemeName): AccentColors {
	const { bg, surface } = THEMES[theme];
	const [h, s, start] = hexToHsl(hex);
	const reads = (c: string) => contrastRatio(c, bg) >= 4.5 && contrastRatio(c, surface) >= 4.5;
	let accent = hex;
	for (let l = start; !reads(accent) && l > 0 && l < 1;) {
		l += theme === 'dark' ? 0.01 : -0.01;
		accent = hslToHex(h, s, Math.min(1, Math.max(0, l)));
	}
	return { accent, onAccent: ACCENTS.teal[theme].onAccent };
}

function luminance(hex: string): number {
	const h = hex.replace('#', '');
	const [r, g, b] = [0, 2, 4].map((i) => {
		const c = parseInt(h.slice(i, i + 2), 16) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 kontrast oranı (1–21). */
export function contrastRatio(fg: string, bg: string): number {
	const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
	return (hi + 0.05) / (lo + 0.05);
}
