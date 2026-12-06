import { expect, test, vi } from 'vitest';
import { watchForUpdate, type RegistrationLike } from '#lib/pwa/update.ts';

class FakeWorker extends EventTarget {
	state = 'installing';
	postMessage = vi.fn();
	setState(s: string) {
		this.state = s;
		this.dispatchEvent(new Event('statechange'));
	}
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

function fakeReg(waiting: FakeWorker | null = null) {
	const reg = new EventTarget() as EventTarget & Mutable<RegistrationLike>;
	reg.waiting = waiting as unknown as ServiceWorker | null;
	reg.installing = null;
	return reg;
}

test('zaten bekleyen sürüm varsa hemen bildirir', () => {
	const onReady = vi.fn();
	watchForUpdate(fakeReg(new FakeWorker()), true, onReady);
	expect(onReady).toHaveBeenCalledOnce();
});

test('ilk kurulumda (sayfa henüz SW denetiminde değil) bildirmez', () => {
	const onReady = vi.fn();
	const reg = fakeReg();
	watchForUpdate(reg, false, onReady);
	const w = new FakeWorker();
	reg.installing = w as unknown as ServiceWorker;
	reg.dispatchEvent(new Event('updatefound'));
	w.setState('installed');
	expect(onReady).not.toHaveBeenCalled();
});

test('yeni sürüm kurulunca bildirir; onaylanınca SKIP_WAITING gönderir, kendiliğinden yenilemez', () => {
	const onReady = vi.fn();
	const reg = fakeReg();
	watchForUpdate(reg, true, onReady);
	const w = new FakeWorker();
	reg.installing = w as unknown as ServiceWorker;
	reg.dispatchEvent(new Event('updatefound'));
	expect(onReady).not.toHaveBeenCalled();
	w.setState('installed');
	expect(onReady).toHaveBeenCalledOnce();
	expect(w.postMessage).not.toHaveBeenCalled();
	const apply = onReady.mock.calls[0][0] as () => void;
	apply();
	expect(w.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
});
