// Ana sekmeler arasında parmakla kaydırma (1.x'teki gibi): Vitrin ↔ Kütüphane'm ↔ Profil.
export const TAB_PATHS = ['/', '/kutuphane', '/profil'] as const;
export type TabPath = (typeof TAB_PATHS)[number];

/** Yatay hareket yeterince belirginse gidilecek sekme; değilse null. */
export function swipeTarget(path: string, dx: number, dy: number): TabPath | null {
	const i = (TAB_PATHS as readonly string[]).indexOf(path);
	if (i < 0 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
	return TAB_PATHS[i + (dx < 0 ? 1 : -1)] ?? null;
}
