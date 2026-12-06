// Yerel emülatörde doğrulanmış bir deneme hesabı açar (canlı Firebase'e dokunmaz).
// Kullanım: emülatörler açıkken `node scripts/seed-emulator.mjs [--books 20]`
const AUTH = 'http://localhost:9099';
const FS = 'http://localhost:8080/v1/projects/demo-kitapligim/databases/(default)/documents';
const PROJECT = 'demo-kitapligim';
export const DEMO = { email: 'demo@kitapligim.test', password: 'demo12345', displayName: 'Hamit' };

const arg = process.argv.indexOf('--books');
const bookCount = arg > 0 ? Math.max(0, Math.min(1000, Number(process.argv[arg + 1]) || 0)) : 0;

/** Hesabı açar (varsa giriş yapar); uid döner. */
async function ensureUser() {
	const signUp = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ ...DEMO, returnSecureToken: true })
	});
	const body = await signUp.json();
	if (signUp.ok) {
		await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
			method: 'POST',
			headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
			body: JSON.stringify({ localId: body.localId, emailVerified: true })
		});
		console.log(`Deneme hesabı hazır: ${DEMO.email}`);
		return body.localId;
	}
	if (body.error?.message !== 'EMAIL_EXISTS') throw new Error(JSON.stringify(body));
	const signIn = await fetch(
		`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email: DEMO.email, password: DEMO.password, returnSecureToken: true })
		}
	);
	const s = await signIn.json();
	if (!signIn.ok) throw new Error(JSON.stringify(s));
	console.log(`Hesap zaten var: ${DEMO.email}`);
	return s.localId;
}

/** Örnek kitaplar: [başlık, yazar, yayınevi, sayfa, durum, kaldığın sayfa]. */
const SAMPLES = [
	['Kürk Mantolu Madonna', 'Sabahattin Ali', 'Yapı Kredi Yayınları', 160, 'reading', 112],
	['Tutunamayanlar', 'Oğuz Atay', 'İletişim Yayınları', 724, 'read'],
	['Saatleri Ayarlama Enstitüsü', 'Ahmet Hamdi Tanpınar', 'Dergâh Yayınları', 382, 'unread'],
	['İnce Memed', 'Yaşar Kemal', 'Yapı Kredi Yayınları', 436, 'read'],
	['Çalıkuşu', 'Reşat Nuri Güntekin', 'İnkılâp Kitabevi', 544, 'unread'],
	['Dune', 'Frank Herbert', 'İthaki Yayınları', 712, 'reading', 245],
	['Beyaz Diş', 'Jack London', 'Can Yayınları', 288, 'read'],
	['Cevdet Bey ve Oğulları', 'Orhan Pamuk', 'Yapı Kredi Yayınları', 600, 'unread'],
	['Kuyucaklı Yusuf', 'Sabahattin Ali', 'Yapı Kredi Yayınları', 224, 'read'],
	['Huzur', 'Ahmet Hamdi Tanpınar', 'Dergâh Yayınları', 400, 'unread'],
	['Suç ve Ceza', 'Fyodor Dostoyevski', 'İş Bankası Kültür Yayınları', 687, 'reading', 310],
	['Yaban', 'Yakup Kadri Karaosmanoğlu', 'İletişim Yayınları', 216, 'read'],
	['Simyacı', 'Paulo Coelho', 'Can Yayınları', 188, 'read'],
	['Bülbülü Öldürmek', 'Harper Lee', 'Sel Yayıncılık', 360, 'unread'],
	['1984', 'George Orwell', 'Can Yayınları', 352, 'read'],
	['Satranç', 'Stefan Zweig', 'İş Bankası Kültür Yayınları', 84, 'read'],
	['Aylak Adam', 'Yusuf Atılgan', 'Yapı Kredi Yayınları', 184, 'unread'],
	['Sefiller', 'Victor Hugo', 'İş Bankası Kültür Yayınları', 1724, 'unread'],
	['Kayıp Tanrılar Ülkesi', 'Ahmet Ümit', 'Everest Yayınları', 592, 'unread'],
	['Puslu Kıtalar Atlası', 'İhsan Oktay Anar', 'İletişim Yayınları', 240, 'reading', 88]
];

const v = (x) => {
	if (x === null || x === undefined) return { nullValue: null };
	if (x instanceof Date) return { timestampValue: x.toISOString() };
	if (Array.isArray(x)) return { arrayValue: { values: x.map(v) } };
	if (typeof x === 'number') return { integerValue: String(x) };
	return { stringValue: String(x) };
};

async function seedBooks(uid, n) {
	const DAY = 86_400_000;
	const writes = Array.from({ length: n }, (_, i) => {
		const [title, author, publisher, pages, status, current] = SAMPLES[i % SAMPLES.length];
		const suffix = i >= SAMPLES.length ? ` (${Math.floor(i / SAMPLES.length) + 1})` : '';
		const created = new Date(Date.now() - i * 2 * DAY);
		const doc = {
			title: title + suffix,
			authors: [author],
			publisher,
			isbn: '',
			pageCount: pages,
			currentPage: status === 'reading' ? current : null,
			status,
			startedAt: status === 'unread' ? null : new Date(created.getTime() + DAY),
			finishedAt: status === 'read' ? new Date(created.getTime() + 10 * DAY) : null,
			shelfIds: [],
			link1000kitap: '',
			coverPath: '',
			coverThumbUrl: '',
			coverFullUrl: '',
			coverUrlExternal: '',
			createdAt: created,
			updatedAt: created,
			deletedAt: null
		};
		return {
			update: {
				name: `projects/${PROJECT}/databases/(default)/documents/users/${uid}/books/ornek${String(i).padStart(4, '0')}`,
				fields: Object.fromEntries(Object.entries(doc).map(([k, x]) => [k, v(x)]))
			}
		};
	});
	for (let i = 0; i < writes.length; i += 400) {
		const res = await fetch(`${FS}:batchWrite`, {
			method: 'POST',
			headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
			body: JSON.stringify({ writes: writes.slice(i, i + 400) })
		});
		if (!res.ok) throw new Error(`Kitaplar yazılamadı: ${res.status} ${await res.text()}`);
	}
	console.log(`${n} örnek kitap eklendi.`);
}

const uid = await ensureUser();
if (bookCount) await seedBooks(uid, bookCount);
