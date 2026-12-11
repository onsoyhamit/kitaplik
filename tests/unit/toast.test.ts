import { afterEach, expect, test, vi } from 'vitest';
import { showToast, toast } from '../../src/lib/ui/toast.svelte.ts';

afterEach(() => vi.useRealTimers());

test('alt bildirim en çok 3 saniye ekranda kalır', () => {
	vi.useFakeTimers();
	showToast({ message: 'Kitap çöpe atıldı', action: { label: 'Geri al', run: () => {} } });
	vi.advanceTimersByTime(2999);
	expect(toast.current?.message).toBe('Kitap çöpe atıldı');
	vi.advanceTimersByTime(1);
	expect(toast.current).toBeNull();
});
