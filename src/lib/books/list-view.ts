// Liste görünümünün arama/filtre/sıralama durumu: oturum boyunca (detaydan dönünce) korunur.
import type { BookFilter, SortKey } from './model.ts';

/** Liste süzgeci: okuma durumları, "Ödünçte" (ödünçteki kitaplar) ya da "Notlu". */
export interface ListView extends Omit<BookFilter, 'status'> {
	status: BookFilter['status'] | 'lent' | 'notes';
	sort: SortKey;
	dir: 1 | -1;
}

const KEY = 'kitapligim.listView';
export const DEFAULT_VIEW: ListView = { query: '', status: 'all', shelfId: null, sort: 'added', dir: 1 };

export function readListView(store: Pick<Storage, 'getItem'> | undefined): ListView {
	try {
		const v = JSON.parse(store?.getItem(KEY) ?? 'null') as Partial<ListView> | null;
		if (!v || typeof v !== 'object') return { ...DEFAULT_VIEW };
		return {
			query: typeof v.query === 'string' ? v.query : '',
			status: ['all', 'unread', 'reading', 'read', 'lent', 'notes'].includes(v.status as string)
				? (v.status as ListView['status'])
				: 'all',
			shelfId: typeof v.shelfId === 'string' ? v.shelfId : null,
			sort: ['added', 'title', 'author'].includes(v.sort as string) ? (v.sort as SortKey) : 'added',
			dir: v.dir === -1 ? -1 : 1
		};
	} catch {
		return { ...DEFAULT_VIEW };
	}
}

export function writeListView(store: Pick<Storage, 'setItem'> | undefined, v: ListView): void {
	try {
		store?.setItem(KEY, JSON.stringify(v));
	} catch {
		/* gizli mod / kota: yalnız korunmaz */
	}
}
