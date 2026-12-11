// Telefonun geri tuşu için geçmiş kuralı: sekme değiştirmek, ekrandaki "Geri" ve kaydetmek geçmişi
// uzatmaz. Vitrin'den geri basınca uygulama kapanır. Saf mantık; tarayıcıya nav-history.ts uygular.

export type NavPlan =
	| { kind: 'push' }
	| { kind: 'replace' }
	/** steps kadar geri; replace: dönülen kayıt hedefle değiştirilecek. */
	| { kind: 'back'; steps: number; replace: boolean };

/** 0 vitrin · 1 diğer sekmeler · 2 alt sayfalar · 3 onların altı. */
export function level(path: string): number {
	if (path === '/') return 0;
	if (path === '/kutuphane' || path === '/profil') return 1;
	const parts = path.split('/').filter(Boolean);
	return parts.length === 1 || (parts[0] === 'kitap' && parts.length === 2) ? 2 : 3;
}

/** stack: geçmişteki yollar (bilinmeyen boşluklar olabilir), index: şu anki kayıt, to: gidilecek yol. */
export function planNav(stack: readonly (string | undefined)[], index: number, to: string): NavPlan {
	const below = stack.slice(0, index).lastIndexOf(to);
	if (below >= 0) return { kind: 'back', steps: index - below, replace: false };
	const target = level(to);
	const current = level(stack[index] ?? '/');
	if (target === 1) {
		// Sekme, vitrinin hemen üstünde durur: derindeyken oraya dönülüp yerine yazılır.
		const slot = stack.slice(0, index).findIndex((p) => p !== undefined && level(p) === 1);
		if (slot >= 0) return { kind: 'back', steps: index - slot, replace: true };
		return current === 0 ? { kind: 'push' } : { kind: 'replace' };
	}
	if (target === 0) return { kind: 'replace' };
	// Aynı düzeyde yalnız kardeşler yer değiştirir (kitap → kitap, notlar → ödünç); listeden açılan
	// kitap eklenir ki geri tuşu listeye dönsün.
	const parts = (stack[index] ?? '/').split('/').filter(Boolean);
	const next = to.split('/').filter(Boolean);
	const sibling = parts[0] === next[0] || (parts.length === 1 && next.length === 1);
	return target === current && sibling ? { kind: 'replace' } : { kind: 'push' };
}
