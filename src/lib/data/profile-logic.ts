export type Theme = 'system' | 'light' | 'dark';
export type FontScale = 0.9 | 1 | 1.15 | 1.3;
/** Hazır renk adı ya da kullanıcının paletten seçtiği `#rrggbb`. */
export type Accent = 'teal' | 'amber' | 'forest' | 'brick' | 'navy' | 'plum' | `#${string}`;
export interface Settings {
	theme: Theme;
	fontScale: FontScale;
	/** Yoksa deniz (teal). 1.x ve eski 2.0 ayarlarında bulunmaz. */
	accent?: Accent;
}

export const DEFAULT_SETTINGS: Settings = { theme: 'system', fontScale: 1 };

export type ProfilePatch =
	| { kind: 'create'; data: { displayName: string; settings: Settings } }
	| { kind: 'merge'; data: Partial<{ displayName: string; settings: Settings }> };

/**
 * Profil belgesinde eksik olanı hesaplar. Var olan alanlara (1.x'in uid, createdAt alanları dahil) dokunmaz.
 * create: belge yok (createdAt yazan taraf ekler). merge: yalnız eksik alanlar. null: yazılacak bir şey yok.
 */
export function profilePatch(
	existing: Record<string, unknown> | undefined,
	displayName: string
): ProfilePatch | null {
	if (!existing) return { kind: 'create', data: { displayName, settings: DEFAULT_SETTINGS } };
	const data: Partial<{ displayName: string; settings: Settings }> = {};
	if (typeof existing.displayName !== 'string' || !existing.displayName) data.displayName = displayName;
	if (!existing.settings || typeof existing.settings !== 'object') data.settings = DEFAULT_SETTINGS;
	return Object.keys(data).length ? { kind: 'merge', data } : null;
}

/** Görünen addan (yoksa e-postanın @ öncesinden) 1–40 karakterlik profil adı üretir. */
export function profileName(
	displayName: string | null | undefined,
	email: string | null | undefined
): string {
	const name = displayName?.trim() || email?.split('@')[0]?.trim() || 'Okur';
	return Array.from(name).slice(0, 40).join('');
}
