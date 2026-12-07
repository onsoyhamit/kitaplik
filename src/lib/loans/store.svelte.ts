// Ödünçler (users/{uid}/loans) ve kişiler (users/{uid}/people). İki dinleyici; Firestore tembel yüklenir.
import type { Unsubscribe } from 'firebase/firestore';
import { toLoan, toPerson } from './convert.ts';
import { findPerson, type Loan, type Person } from './logic.ts';

export type { Loan, Person } from './logic.ts';

class Loans {
	list = $state.raw<Loan[]>([]);
	people = $state.raw<Person[]>([]);
	/** İki dinleyicinin de ilk görüntüsü geldi (kişiler gelmeden "aynı kişi" eşlemesi yapılamaz). */
	loaded = $state(false);
}

let loansIn = false;
let peopleIn = false;
const markLoaded = () => (loans.loaded = loansIn && peopleIn);
export const loans = new Loans();

let unsubs: Unsubscribe[] = [];
let watching: string | undefined;

const fs = () => Promise.all([import('firebase/firestore'), import('../firebase/db.ts')]);

export async function watchLoans(uid: string): Promise<void> {
	if (watching === uid) return;
	stopLoans();
	watching = uid;
	const [{ collection, onSnapshot }, { getDb }] = await fs();
	if (watching !== uid) return;
	const db = getDb();
	unsubs = [
		onSnapshot(
			collection(db, 'users', uid, 'loans'),
			(snap) => {
				loans.list = snap.docs.map((d) => toLoan(d.id, d.data({ serverTimestamps: 'estimate' })));
				loansIn = true;
				markLoaded();
			},
			(e) => console.warn('Ödünçler dinlenemedi.', e)
		),
		onSnapshot(
			collection(db, 'users', uid, 'people'),
			(snap) => {
				loans.people = snap.docs.map((d) => toPerson(d.id, d.data({ serverTimestamps: 'estimate' })));
				peopleIn = true;
				markLoaded();
			},
			(e) => console.warn('Kişiler dinlenemedi.', e)
		)
	];
}

export function stopLoans(): void {
	for (const u of unsubs) u();
	unsubs = [];
	watching = undefined;
	loans.list = [];
	loans.people = [];
	loansIn = peopleIn = false;
	loans.loaded = false;
}

export interface LendInput {
	bookId: string;
	name: string;
	lentAt: Date;
	dueAt: Date | null;
	note: string;
	direction?: Loan['direction'];
}

/**
 * Kitabı ödünç verir. Aynı adlı kişi (büyük/küçük harf ve Türkçe karakter farkı gözetmeden) varsa
 * o kullanılır, yoksa kişi aynı toplu yazmada açılır. Ödünç kimliğini döner.
 */
export async function lendBook(
	uid: string,
	input: LendInput,
	people: Person[] = loans.people
): Promise<string> {
	const [{ collection, doc, serverTimestamp, writeBatch }, { getDb }] = await fs();
	const db = getDb();
	const batch = writeBatch(db);
	let personId = findPerson(people, input.name)?.id;
	if (!personId) {
		const p = doc(collection(db, 'users', uid, 'people'));
		personId = p.id;
		batch.set(p, { name: input.name.trim(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
	}
	const l = doc(collection(db, 'users', uid, 'loans'));
	batch.set(l, {
		bookId: input.bookId,
		personId,
		lentAt: input.lentAt,
		dueAt: input.dueAt,
		returnedAt: null,
		note: input.note.trim(),
		direction: input.direction ?? 'out',
		createdAt: serverTimestamp(),
		updatedAt: serverTimestamp()
	});
	// Arayüz bunu beklemez: çevrimdışıyken yazma kuyruğa girer, kayıt yerelde hemen görünür.
	await batch.commit();
	return l.id;
}

export async function returnLoan(uid: string, loanId: string, when: Date): Promise<void> {
	const [{ doc, serverTimestamp, updateDoc }, { getDb }] = await fs();
	await updateDoc(doc(getDb(), 'users', uid, 'loans', loanId), {
		returnedAt: when,
		updatedAt: serverTimestamp()
	});
}
