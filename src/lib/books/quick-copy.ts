// Hızlı açılış kopyası: kitap listesinin bu cihazdaki küçük bir kopyası (localStorage, kullanıcıya özel).
// Firestore'un yerel önbelleği büyük kitaplıkta geç okunur; liste önce bu kopyadan çizilir, sonra güncellenir.
// Firestore önbelleği gibi çıkışta ve hesap silmede silinir (ortak cihazda veri kalmasın).
import type { Book } from './model.ts';

const PREFIX = 'kitapligim.books.';
// Profildeki ad: açılışta profil okunana kadar başlıkta eski kayıt adı görünmesin.
const NAME_PREFIX = 'kitapligim.name.';
const DATES = ['startedAt', 'finishedAt', 'createdAt', 'updatedAt', 'deletedAt', 'addedAt'] as const;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

export function readQuickCopy(s: Pick<Storage, 'getItem'> | undefined, uid: string): Book[] | null {
	try {
		const raw = s?.getItem(PREFIX + uid);
		if (!raw) return null;
		const list = JSON.parse(raw) as Record<string, unknown>[];
		if (!Array.isArray(list)) return null;
		return list.map((b) => {
			const out = { ...b } as Record<string, unknown>;
			for (const k of DATES) out[k] = typeof b[k] === 'string' ? new Date(b[k] as string) : null;
			return out as unknown as Book;
		});
	} catch {
		return null;
	}
}

export function saveQuickCopy(s: Pick<Storage, 'setItem'> | undefined, uid: string, books: Book[]): void {
	try {
		s?.setItem(PREFIX + uid, JSON.stringify(books));
	} catch {
		/* kota dolu / gizli mod: kopya tutulmaz, yalnız açılış biraz yavaşlar */
	}
}

export function readNameCopy(s: Pick<Storage, 'getItem'> | undefined, uid: string): string | null {
	try {
		return s?.getItem(NAME_PREFIX + uid) ?? null;
	} catch {
		return null;
	}
}

export function saveNameCopy(s: Pick<Storage, 'setItem'> | undefined, uid: string, name: string): void {
	try {
		s?.setItem(NAME_PREFIX + uid, name);
	} catch {
		/* kopya tutulmazsa yalnız açılışta kayıt adı görünür */
	}
}

export function clearQuickCopies(s: Store | undefined): void {
	if (!s) return;
	try {
		const keys: string[] = [];
		for (let i = 0; i < s.length; i++) {
			const k = s.key(i);
			if (k?.startsWith(PREFIX) || k?.startsWith(NAME_PREFIX)) keys.push(k);
		}
		for (const k of keys) s.removeItem(k);
	} catch {
		/* erişilemiyorsa yapılacak bir şey yok */
	}
}
