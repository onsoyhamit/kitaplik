// Emülatöre doğrudan kitap yazar (REST, sahip yetkisiyle: kurallar atlanır). Canlı projeye dokunmaz.
const FS = 'http://127.0.0.1:8080/v1/projects/demo-kitapligim/databases/(default)/documents';

export interface SeedBook {
	title: string;
	authors?: string[];
	status?: 'unread' | 'reading' | 'read';
	currentPage?: number | null;
	pageCount?: number | null;
	isbn?: string;
	shelfIds?: string[];
	deletedAt?: Date | null;
	createdAt?: Date;
	coverPath?: string;
}

type Value = Record<string, unknown>;
const v = (x: unknown): Value => {
	if (x === null || x === undefined) return { nullValue: null };
	if (typeof x === 'boolean') return { booleanValue: x };
	if (x instanceof Date) return { timestampValue: x.toISOString() };
	if (Array.isArray(x)) return { arrayValue: { values: x.map(v) } };
	if (typeof x === 'number') return { integerValue: String(x) };
	if (typeof x === 'object')
		return { mapValue: { fields: Object.fromEntries(Object.entries(x).map(([k, y]) => [k, v(y)])) } };
	return { stringValue: String(x) };
};

function fields(b: SeedBook, i: number): Record<string, Value> {
	const created = b.createdAt ?? new Date(Date.now() - i * 60_000);
	const doc = {
		title: b.title,
		authors: b.authors ?? [],
		publisher: '',
		isbn: b.isbn ?? '',
		pageCount: b.pageCount ?? null,
		currentPage: b.currentPage ?? null,
		status: b.status ?? 'unread',
		startedAt: null,
		finishedAt: null,
		shelfIds: b.shelfIds ?? [],
		link1000kitap: '',
		coverPath: b.coverPath ?? '',
		coverThumbUrl: '',
		coverFullUrl: '',
		coverUrlExternal: '',
		createdAt: created,
		updatedAt: created,
		deletedAt: b.deletedAt ?? null
	};
	return Object.fromEntries(Object.entries(doc).map(([k, x]) => [k, v(x)]));
}

/** Kitapları tohumlar; sayı verilirse "Kitap 0001"… adlı kitaplar üretir. Belge kimliklerini döner. */
export async function seedBooks(uid: string, books: SeedBook[] | number): Promise<string[]> {
	const list: SeedBook[] =
		typeof books === 'number'
			? Array.from({ length: books }, (_, i) => ({
					title: `Kitap ${String(i + 1).padStart(4, '0')}`,
					authors: [`Yazar ${i % 50}`],
					status: (['unread', 'reading', 'read'] as const)[i % 3]
				}))
			: books;
	const ids = list.map((_, i) => `b${String(i).padStart(5, '0')}${Math.random().toString(36).slice(2, 6)}`);
	for (let s = 0; s < list.length; s += 400) {
		const writes = list.slice(s, s + 400).map((b, j) => ({
			update: {
				name: `projects/demo-kitapligim/databases/(default)/documents/users/${uid}/books/${ids[s + j]}`,
				fields: fields(b, s + j)
			}
		}));
		const res = await fetch(`${FS}:batchWrite`, {
			method: 'POST',
			headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
			body: JSON.stringify({ writes })
		});
		if (!res.ok) throw new Error(`Tohumlama başarısız: ${res.status} ${await res.text()}`);
	}
	return ids;
}

/** Sunucudaki kitap belgesini sahip yetkisiyle okur (yoksa null). Alan değerleri sadeleştirilir. */
export async function readBookAsAdmin(uid: string, id: string): Promise<Record<string, unknown> | null> {
	const res = await fetch(`${FS}/users/${uid}/books/${id}`, { headers: { Authorization: 'Bearer owner' } });
	if (res.status === 404) return null;
	const { fields } = (await res.json()) as { fields: Record<string, Record<string, unknown>> };
	return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, Object.values(v)[0]]));
}

const ST = 'http://127.0.0.1:9199/v0/b/demo-kitapligim.appspot.com/o';

/** Storage emülatöründeki nesnenin üst verisi (yoksa null). */
export async function storageMeta(path: string): Promise<{ size: number; contentType: string } | null> {
	const res = await fetch(`${ST}/${encodeURIComponent(path)}`, {
		headers: { Authorization: 'Bearer owner' }
	});
	if (!res.ok) return null;
	const m = (await res.json()) as { size: string; contentType: string };
	return { size: Number(m.size), contentType: m.contentType };
}

/** Storage emülatörüne sahip yetkisiyle küçük bir WebP nesnesi koyar. */
export async function uploadAsOwner(path: string): Promise<void> {
	const res = await fetch(`${ST}?name=${encodeURIComponent(path)}`, {
		method: 'POST',
		headers: { Authorization: 'Bearer owner', 'Content-Type': 'image/webp' },
		body: new Uint8Array(64)
	});
	if (!res.ok) throw new Error(`Yükleme başarısız: ${res.status} ${await res.text()}`);
}

/**
 * users/{uid}/{col} altına verilen belgeleri sahip yetkisiyle yazar (notlar, ödünçler, kişiler).
 * `id` alanı belge kimliği olur. Date → timestamp, null → null.
 */
export async function seedDocs(uid: string, col: string, docs: Record<string, unknown>[]): Promise<string[]> {
	const ids = docs.map((d, i) =>
		String(d.id ?? `${col.slice(0, 1)}${i}${Math.random().toString(36).slice(2, 8)}`)
	);
	const writes = docs.map((d, i) => {
		const rest = Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'id'));
		return {
			update: {
				name: `projects/demo-kitapligim/databases/(default)/documents/users/${uid}/${col}/${ids[i]}`,
				fields: Object.fromEntries(Object.entries(rest).map(([k, x]) => [k, v(x)]))
			}
		};
	});
	const res = await fetch(`${FS}:batchWrite`, {
		method: 'POST',
		headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
		body: JSON.stringify({ writes })
	});
	if (!res.ok) throw new Error(`Tohumlama başarısız: ${res.status} ${await res.text()}`);
	return ids;
}

/** users/{uid}/{col} belgelerini sahip yetkisiyle listeler (alanlar sadeleştirilmiş, id dahil). */
export async function listDocsAsAdmin(uid: string, col: string): Promise<Record<string, unknown>[]> {
	const res = await fetch(`${FS}/users/${uid}/${col}?pageSize=300`, {
		headers: { Authorization: 'Bearer owner' }
	});
	const { documents = [] } = (await res.json()) as {
		documents?: { name: string; fields: Record<string, Record<string, unknown>> }[];
	};
	return documents.map((d) => ({
		id: d.name.split('/').pop(),
		...Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, x]) => [k, Object.values(x)[0]]))
	}));
}

/** Bir belgenin ham hâli (alanlar ve güncellenme zamanı): değişip değişmediğini karşılaştırmak için. */
export async function rawDocAsAdmin(path: string): Promise<unknown> {
	const res = await fetch(`${FS}/${path}`, { headers: { Authorization: 'Bearer owner' } });
	return res.ok ? res.json() : null;
}
