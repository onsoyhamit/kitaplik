// 1000kitap bağlantısı: doğrulama ve arama adresi.
export const is1000kitap = (s: string): boolean => s.startsWith('https://1000kitap.com/') && s.length <= 500;

export const search1000Url = (b: { title: string; authors: string[] }): string =>
	`https://1000kitap.com/ara?q=${encodeURIComponent([b.title, b.authors[0]].filter(Boolean).join(' '))}&bolum=kitaplar`;
