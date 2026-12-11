import { t } from '#lib/i18n/index.ts';
// Raflar için saf mantık.
export interface Shelf {
	id: string;
	name: string;
	order: number;
}

const collator = new Intl.Collator('tr', { sensitivity: 'base' });

export function sortShelves<T extends Shelf>(list: T[]): T[] {
	return [...list].sort((a, b) => a.order - b.order || collator.compare(a.name, b.name));
}

export function nextOrder(list: Shelf[]): number {
	return list.length ? Math.max(...list.map((s) => s.order)) + 1 : 0;
}

/** Sıralı listede taşınacak rafın yer değiştireceği komşu; uçtaysa null. */
export function swapTarget<T extends Shelf>(sorted: T[], id: string, dir: -1 | 1): T | null {
	const i = sorted.findIndex((s) => s.id === id);
	return i < 0 ? null : (sorted[i + dir] ?? null);
}

export function shelfNameError(name: string): string | undefined {
	const n = name.trim();
	if (!n) return t('Rafın adını yaz.');
	if (n.length > 40) return t('Raf adı en fazla 40 karakter olabilir.');
	return undefined;
}
