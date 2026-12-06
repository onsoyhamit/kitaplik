// Yerel emülatörde doğrulanmış bir deneme hesabı açar (canlı Firebase'e dokunmaz).
// Kullanım: emülatörler açıkken `node scripts/seed-emulator.mjs`
const AUTH = 'http://localhost:9099';
const PROJECT = 'demo-kitapligim';
export const DEMO = { email: 'demo@kitapligim.test', password: 'demo12345', displayName: 'Hamit' };

const signUp = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify({ ...DEMO, returnSecureToken: true })
});
const body = await signUp.json();
if (!signUp.ok) {
	if (body.error?.message === 'EMAIL_EXISTS') {
		console.log(`Hesap zaten var: ${DEMO.email}`);
		process.exit(0);
	}
	throw new Error(JSON.stringify(body));
}
await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
	method: 'POST',
	headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
	body: JSON.stringify({ localId: body.localId, emailVerified: true })
});
console.log(`Deneme hesabı hazır: ${DEMO.email}`);
