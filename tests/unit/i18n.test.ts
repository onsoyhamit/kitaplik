import { beforeEach, expect, test } from 'vitest';
import { t, useDictionary } from '../../src/lib/i18n/index.ts';

beforeEach(() => useDictionary({}));

test('sözlükte yoksa Türkçe metnin kendisi, yer tutucular doldurulmuş', () => {
	expect(t('Kaydet')).toBe('Kaydet');
	expect(t('Çöp kutusu ({n})', { n: 3 })).toBe('Çöp kutusu (3)');
});

test('sözlükte varsa çevirisi; "|" tekil ve çoğulu ayırır', () => {
	useDictionary({ Kaydet: 'Save', '{n} kitap': '{n} book|{n} books', 'Merhaba {ad}': 'Hello {ad}' });
	expect(t('Kaydet')).toBe('Save');
	expect(t('{n} kitap', { n: 1 })).toBe('1 book');
	expect(t('{n} kitap', { n: 4 })).toBe('4 books');
	expect(t('Merhaba {ad}', { ad: 'Ada' })).toBe('Hello Ada');
});
