/** 1.x'teki hareket dili: daktilo başlık ve sayarak gelen sayılar. Svelte action olarak kullanılır. */

export function reducedMotion(): boolean {
	return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Metni harf harf yazar (harf başına 26–44 ms); yazarken `tw`, bitince `done` sınıfı (imleç kaybolur). */
export function typewriter(node: HTMLElement, text: string) {
	let timer: ReturnType<typeof setInterval> | undefined;

	function start(full: string) {
		clearInterval(timer);
		node.classList.remove('tw', 'done');
		if (reducedMotion()) {
			node.textContent = full;
			return;
		}
		let n = 0;
		node.textContent = '';
		node.classList.add('tw');
		timer = setInterval(
			() => {
				n += 1;
				node.textContent = full.slice(0, n);
				if (n >= full.length) {
					clearInterval(timer);
					node.classList.add('done');
				}
			},
			26 + Math.random() * 18
		);
	}

	start(text);
	return {
		update(next: string) {
			if (next !== node.textContent) start(next);
		},
		destroy() {
			clearInterval(timer);
		}
	};
}

/** Sayıyı 750 ms'de 0'dan hedefe sayar (ease-out-cubic). */
export function countUp(node: HTMLElement, target: number) {
	let frame = 0;

	function start(n: number) {
		cancelAnimationFrame(frame);
		if (reducedMotion() || n <= 0) {
			node.textContent = String(n);
			return;
		}
		const t0 = performance.now();
		const step = (t: number) => {
			const p = Math.min(1, (t - t0) / 750);
			node.textContent = String(Math.round(n * (1 - Math.pow(1 - p, 3))));
			if (p < 1) frame = requestAnimationFrame(step);
		};
		node.textContent = '0';
		frame = requestAnimationFrame(step);
	}

	start(target);
	return {
		update: start,
		destroy() {
			cancelAnimationFrame(frame);
		}
	};
}
