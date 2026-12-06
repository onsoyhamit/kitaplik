/** fn başarana kadar en çok `attempts` kez dener; aralarda `waitMs` bekler. Başardıysa true. */
export async function retryUntil(
	fn: () => Promise<unknown>,
	attempts: number,
	waitMs: number,
	sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))
): Promise<boolean> {
	for (let i = 0; i < attempts; i++) {
		try {
			await fn();
			return true;
		} catch {
			if (i < attempts - 1) await sleep(waitMs);
		}
	}
	return false;
}
