import { expect, test } from 'vitest';
import { libraryTitle } from '#lib/ui/possessive.ts';

test('ünsüzle biten adlar ünlü uyumuna göre ek alır', () => {
	expect(libraryTitle('Hamit')).toBe("Hamit'in Kütüphanesi");
	expect(libraryTitle('Can')).toBe("Can'ın Kütüphanesi");
	expect(libraryTitle('Onur')).toBe("Onur'un Kütüphanesi");
	expect(libraryTitle('Gönül')).toBe("Gönül'ün Kütüphanesi");
});

test('ünlüyle biten adlara kaynaştırma n gelir', () => {
	expect(libraryTitle('Ayşe')).toBe("Ayşe'nin Kütüphanesi");
	expect(libraryTitle('Deniz Ata')).toBe("Deniz Ata'nın Kütüphanesi");
	expect(libraryTitle('Banu')).toBe("Banu'nun Kütüphanesi");
	expect(libraryTitle('Ali')).toBe("Ali'nin Kütüphanesi");
});

test('yalnız ilk ad kullanılır, ad yoksa genel başlık', () => {
	expect(libraryTitle('  Hamit Önsoy ')).toBe("Hamit Önsoy'un Kütüphanesi");
	expect(libraryTitle('')).toBe('Kişisel Kütüphane');
	expect(libraryTitle(null)).toBe('Kişisel Kütüphane');
	expect(libraryTitle('123')).toBe('Kişisel Kütüphane');
});
