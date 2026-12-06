export type RegistrationLike = Pick<ServiceWorkerRegistration, 'waiting' | 'installing'> &
	Pick<EventTarget, 'addEventListener'>;

/**
 * Yeni service worker kurulup beklemeye geçince onReady(apply) çağrılır.
 * apply() yalnız kullanıcı onaylayınca çağrılır; sayfa kendiliğinden yenilenmez.
 * controlled=false ise bu ilk kurulumdur, bildirilecek güncelleme yoktur.
 */
export function watchForUpdate(
	reg: RegistrationLike,
	controlled: boolean,
	onReady: (apply: () => void) => void
): void {
	const notify = (w: ServiceWorker) => onReady(() => w.postMessage({ type: 'SKIP_WAITING' }));
	if (reg.waiting && controlled) {
		notify(reg.waiting);
		return;
	}
	reg.addEventListener('updatefound', () => {
		const w = reg.installing;
		if (!w) return;
		w.addEventListener('statechange', () => {
			if (w.state === 'installed' && controlled) notify(w);
		});
	});
}

/** Güncellemeyi sayfa açıkken de yakalar (saatlik ve sekmeye dönüşte kontrol). */
export async function startUpdateChecks(onReady: (apply: () => void) => void): Promise<void> {
	if (!('serviceWorker' in navigator)) return;
	const reg = await navigator.serviceWorker.ready;
	let accepted = false;
	navigator.serviceWorker.addEventListener('controllerchange', () => {
		// Yalnız kullanıcı "Yenile" dediyse: yeni sürüm devralınca bir kez yenile.
		if (accepted) location.reload();
	});
	watchForUpdate(reg, !!navigator.serviceWorker.controller, (apply) =>
		onReady(() => {
			accepted = true;
			apply();
		})
	);
	const check = () => void reg.update().catch(() => {});
	setInterval(check, 60 * 60 * 1000);
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') check();
	});
}
