// Tek bir alt bildirim (toast): sayfa değişse de görünür kalır, 6 sn sonra kapanır.
export interface ToastData {
	message: string;
	action?: { label: string; run: () => void | Promise<void> };
}

export const toast = $state<{ current: (ToastData & { id: number }) | null }>({ current: null });

let timer: ReturnType<typeof setTimeout> | undefined;
let seq = 0;

export function showToast(t: ToastData, ms = 6000): void {
	clearTimeout(timer);
	const id = ++seq;
	toast.current = { ...t, id };
	timer = setTimeout(() => {
		if (toast.current?.id === id) toast.current = null;
	}, ms);
}

export function hideToast(): void {
	clearTimeout(timer);
	toast.current = null;
}
