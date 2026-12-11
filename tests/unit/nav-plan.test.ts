import { expect, test } from 'vitest';
import { planNav } from '../../src/lib/ui/nav-plan.ts';

const plan = (stack: string[], to: string) => planNav(stack, stack.length - 1, to);

test('vitrinden sekmeye bir kayıt eklenir; sekmeler arasında yer değiştirilir', () => {
	expect(plan(['/'], '/kutuphane')).toEqual({ kind: 'push' });
	expect(plan(['/', '/kutuphane'], '/profil')).toEqual({ kind: 'replace' });
});

test('geçmişte olan sayfaya yeni kayıt açmadan geri dönülür', () => {
	expect(plan(['/', '/kutuphane'], '/')).toEqual({ kind: 'back', steps: 1, replace: false });
	expect(plan(['/', '/kutuphane', '/kitap/a'], '/kutuphane')).toEqual({
		kind: 'back',
		steps: 1,
		replace: false
	});
	expect(plan(['/', '/kutuphane', '/kitap/a', '/kitap/a/duzenle'], '/kitap/a')).toEqual({
		kind: 'back',
		steps: 1,
		replace: false
	});
});

test('derindeyken başka sekmeye dokununca vitrinin hemen üstüne dönülür', () => {
	expect(plan(['/', '/kutuphane', '/kitap/a'], '/profil')).toEqual({ kind: 'back', steps: 1, replace: true });
});

test('derine inerken kayıt eklenir; aynı düzeyde yer değiştirilir', () => {
	expect(plan(['/', '/kutuphane'], '/kitap/a')).toEqual({ kind: 'push' });
	expect(plan(['/', '/kutuphane', '/kitap/a'], '/kitap/b')).toEqual({ kind: 'replace' });
	expect(plan(['/', '/profil', '/odunc', '/odunc/kisi/p'], '/kitap/a')).toEqual({ kind: 'push' });
});

test('doğrudan bir sayfayla açılınca sekmeye geçiş yer değiştirir', () => {
	expect(plan(['/kutuphane'], '/')).toEqual({ kind: 'replace' });
	expect(plan(['/kitap/a'], '/kutuphane')).toEqual({ kind: 'replace' });
});

test('listeden açılan kitap geri dönülebilsin diye eklenir; kardeş bölümler yer değiştirir', () => {
	expect(plan(['/', '/profil', '/notlar'], '/kitap/a')).toEqual({ kind: 'push' });
	expect(plan(['/', '/profil', '/odunc'], '/kitap/a')).toEqual({ kind: 'push' });
	expect(plan(['/', '/profil', '/notlar'], '/odunc')).toEqual({ kind: 'replace' });
});
