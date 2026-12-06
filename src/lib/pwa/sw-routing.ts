/** Service worker yalnız uygulamanın kendi adreslerini yönetir; Firebase'in /__/ yardımcıları ağdan gelir. */
export function swHandles(url: URL, origin: string): boolean {
	return url.origin === origin && !url.pathname.startsWith('/__/');
}
