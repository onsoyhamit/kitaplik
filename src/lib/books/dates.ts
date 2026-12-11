import { locale } from '#lib/i18n/index.ts';
/** "28 Kasım" (bu yıl) ya da "28 Kasım 2025". */
export function formatDay(d: Date, now = new Date()): string {
	return d.toLocaleDateString(locale, {
		day: 'numeric',
		month: 'long',
		...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' })
	});
}
