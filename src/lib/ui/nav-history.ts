import { goto, type BeforeNavigate } from '$app/navigation';
import { planNav } from './nav-plan.ts';

// Geçmişteki sıra SvelteKit'in history.state'e yazdığı numaradan okunur (back-button.spec bunu denetler).
const KEY = 'kitapligim.nav';
// Numara bir zaman damgasından başlayıp her yeni kayıtta bir artar.
const position = (): number => Number(history.state?.['sveltekit:metadata']?.historyIndex ?? 0);

function read(): Record<number, string> {
	try {
		return JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<number, string>;
	} catch {
		return {};
	}
}

/** Uygulama sayfaları yerleşimi açılıştan sonra indirip gezinme olaylarını buraya verir. */
export function keepHistoryShort() {
	let own = false; // kendi yönlendirmemizi yeniden yorumlama
	let pending: string | null = null; // geri dönünce yerine yazılacak adres

	function stack(): { list: (string | undefined)[]; index: number } {
		const seen = read();
		const now = position();
		// Uygulama yeniden yüklenince numaralar çok uzaktan başlar; yalnız yakın kayıtlar bu geçmişe aittir.
		const near = Object.keys(seen)
			.map(Number)
			.filter((k) => k <= now && now - k < 100);
		const first = Math.min(now, ...near);
		const list = Array.from({ length: now - first + 1 }, (_, i) => seen[first + i]);
		return { list, index: now - first };
	}

	function after(): void {
		const seen = read();
		seen[position()] = location.pathname;
		try {
			sessionStorage.setItem(KEY, JSON.stringify(seen));
		} catch {
			/* gizli mod: geçmiş olağan biçimde uzar */
		}
		if (pending) {
			const url = pending;
			pending = null;
			own = true;
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- zaten çözülmüş adres
			void goto(url, { replaceState: true }).finally(() => (own = false));
		}
	}

	function before(nav: BeforeNavigate): void {
		if (own || nav.willUnload || (nav.type !== 'link' && nav.type !== 'goto') || !nav.to?.route.id) return;
		if (!nav.to.route.id.startsWith('/(app)') || nav.to.url.pathname === location.pathname) return;
		const { list, index } = stack();
		const plan = planNav(list, index, nav.to.url.pathname);
		if (plan.kind === 'push') return;
		nav.cancel();
		const url = nav.to.url.pathname + nav.to.url.search;
		if (plan.kind === 'back') {
			if (plan.replace) pending = url;
			history.go(-plan.steps);
		} else {
			own = true;
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- zaten çözülmüş adres
			void goto(url, { replaceState: true }).finally(() => (own = false));
		}
	}

	return { after, before };
}
