/** "28 Kasım" (bu yıl) ya da "28 Kasım 2025". */
export function formatDay(d: Date, now = new Date()): string {
	return d.toLocaleDateString('tr-TR', {
		day: 'numeric',
		month: 'long',
		...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' })
	});
}
