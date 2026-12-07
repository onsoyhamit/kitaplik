<script lang="ts">
	// 1.x'in dört tanıtım sayfası: ilk açılışta bir kez gösterilir (localStorage "ob", 1.x ile aynı anahtar).
	import Icon from './Icon.svelte';
	import Button from './Button.svelte';

	let { ondone }: { ondone: () => void } = $props();

	const SLIDES = [
		[
			'Tüm kitaplığın cebinde',
			'Kitaplarını, okuma durumunu, ödünçlerini ve notlarını tek yerde topla.',
			'Rafın'
		],
		['Okuduğunu işaretle', 'Okundu, okuyorum ve okunmadı durumlarını tek dokunuşla güncelle.', 'Takip'],
		['Verdiğin kitabı unutma', 'Kime, ne zaman verdiğini kaydet; ödünç geçmişine istediğin an bak.', 'Ödünç'],
		['Düşüncelerini ve bağlantıları sakla', 'Notlarını yaz, kitabı 1000kitap sayfasıyla eşleştir.', 'Notlar']
	];
	const GLYPHS = [
		['ok', 'M5 12.6l4.2 4.2L19 7'],
		[
			'rd',
			'M12 12c-1.5-2.3-2.7-3.5-4.5-3.5a3.5 3.5 0 0 0 0 7c1.8 0 3-1.2 4.5-3.5 1.5-2.3 2.7-3.5 4.5-3.5a3.5 3.5 0 0 1 0 7c-1.8 0-3-1.2-4.5-3.5z'
		],
		['no', 'M7 7c3 3 7 7 10 10M17 7c-3 3-7 7-10 10']
	];

	let i = $state(0);
	let x0: number | null = null;
	const last = $derived(i === SLIDES.length - 1);
	const go = (n: number) => (i = Math.max(0, Math.min(SLIDES.length - 1, n)));

	function up(e: PointerEvent) {
		if (x0 !== null && Math.abs(e.clientX - x0) > 50) go(i + (e.clientX < x0 ? 1 : -1));
		x0 = null;
	}
</script>

{#snippet book(c: string, x: number, y: number, w: number, h: number, d: number, lean = false)}
	<g class="bk" class:lean style="--d:{d}">
		<rect class={c} {x} {y} width={w} height={h} />
		{#if c !== 'sheet'}<rect class="band" {x} y={y + 12} width={w} height="5" />{/if}
	</g>
{/snippet}
{#snippet line(d: string, delay: number)}
	<path class="ln" pathLength="1" {d} style="animation-delay:{delay}s" />
{/snippet}

<main class="ob">
	<div class="bar">
		<span class="brand"><Icon name="books" /> Kitaplığım</span>
		<button type="button" class="skip" style:visibility={last ? 'hidden' : 'visible'} onclick={ondone}>
			Atla
		</button>
	</div>
	<div
		class="wrap"
		role="group"
		aria-roledescription="tanıtım"
		aria-label="Sayfa {i + 1} / {SLIDES.length}"
		onpointerdown={(e) => (x0 = e.clientX)}
		onpointerup={up}
		onpointercancel={() => (x0 = null)}
	>
		<div class="slider" style:transform="translateX(-{i * 100}%)">
			{#each SLIDES as [title, text, kick], n (title)}
				<section class="slide" class:cu={n === i} aria-hidden={n !== i}>
					<svg class="art" viewBox="0 0 240 170" aria-hidden="true">
						{#if n === 0}
							{@render book('f1', 36, 46, 26, 78, 0)}
							{@render book('f2', 66, 30, 30, 94, 1)}
							{@render book('f3', 100, 58, 24, 66, 2)}
							{@render book('f1', 136, 40, 26, 84, 3, true)}
							{@render book('f2', 172, 52, 26, 72, 4)}
							<line class="plank" x1="20" y1="126" x2="220" y2="126" />
							<circle class="dot spk" style="--s:0" cx="202" cy="34" r="4" />
							<circle class="dot spk" style="--s:1" cx="32" cy="62" r="3" />
						{:else if n === 1}
							{@render book('sheet', 26, 30, 104, 110, 0)}
							{@render line('M46 62h64', 0.55)}
							{@render line('M46 86h48', 0.75)}
							{@render line('M46 110h58', 0.95)}
							{#each GLYPHS as [kind, d], k (kind)}
								<circle class="ring" style="--r:{k}" cx="184" cy={44 + k * 42} r="21" />
								<g transform="translate(163 {23 + k * 42}) scale(1.75)">
									<path class="ic {kind}" style="--r:{k}" pathLength="1" {d} />
								</g>
							{/each}
						{:else if n === 2}
							{@render book('f1', 22, 44, 40, 86, 0)}
							{@render line('M78 68h86', 0.5)}
							{@render line('M152 58l12 10-12 10', 0.9)}
							{@render line('M162 110H78', 0.7)}
							{@render line('M88 100L76 110l12 10', 1.1)}
							{@render book('f2', 178, 44, 40, 86, 2)}
							<line class="plank" x1="14" y1="134" x2="226" y2="134" />
						{:else}
							{@render book('sheet', 30, 24, 124, 122, 0)}
							{@render line('M54 62h76', 0.5)}
							{@render line('M54 90h96', 0.8)}
							{@render line('M54 118h60', 1.1)}
							<g class="lnk">
								<rect class="sheet" x="154" y="94" width="34" height="34" rx="9" />
								<path class="ln" d="M172 114l24-24" />
								<path class="ln" d="M184 90h12v12" />
							</g>
						{/if}
					</svg>
					<div class="tx">
						<span class="kick">{kick}</span>
						<h1>{title}</h1>
						<p>{text}</p>
					</div>
				</section>
			{/each}
		</div>
	</div>
	<div class="foot">
		<div class="dots">
			{#each SLIDES as [title], n (title)}
				<button
					type="button"
					class:on={n === i}
					aria-label="Sayfa {n + 1}"
					aria-current={n === i ? 'step' : undefined}
					onclick={() => go(n)}
				></button>
			{/each}
		</div>
		<Button variant="primary" onclick={() => (last ? ondone() : go(i + 1))}>
			{last ? 'Başla' : 'Devam et'}
		</Button>
	</div>
</main>

<style>
	.ob {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		max-width: 420px;
		margin: 0 auto;
		overflow-x: hidden;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: max(18px, env(safe-area-inset-top)) 22px 0;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 600;
		color: var(--accent);
	}
	.skip {
		min-height: var(--tap);
		border: 0;
		background: transparent;
		color: var(--muted);
		font: inherit;
		font-size: var(--fs-14);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.wrap {
		flex: 1;
		display: flex;
		align-items: center;
		overflow: hidden;
		touch-action: pan-y;
		user-select: none;
	}
	.slider {
		display: flex;
		width: 100%;
		transition: transform 0.5s var(--e);
	}
	.slide {
		flex: none;
		width: 100%;
		padding: 0 22px;
		text-align: center;
	}
	.art {
		display: block;
		width: 100%;
		max-width: 264px;
		margin: 0 auto;
	}
	.tx {
		margin-top: 30px;
	}
	.kick {
		display: inline-block;
		font-size: var(--fs-12);
		letter-spacing: 0.08em;
		color: var(--accent);
		border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
		border-radius: 999px;
		padding: 3px 12px;
		margin-bottom: 12px;
	}
	h1 {
		font-size: var(--fs-28);
	}
	p {
		max-width: 34ch;
		margin: 10px auto 0;
		color: var(--muted);
	}
	.foot {
		padding: 16px 22px 22px;
		display: grid;
		gap: 12px;
	}
	.dots {
		display: flex;
		justify-content: center;
	}
	.dots button {
		min-width: 24px;
		height: var(--tap);
		padding: 0 4px;
		border: 0;
		background: transparent;
		cursor: pointer;
		display: grid;
		place-items: center;
	}
	.dots button::before {
		content: '';
		width: 8px;
		height: 8px;
		border-radius: 999px;
		background: var(--muted);
		opacity: 0.45;
		transition:
			width 0.45s var(--e),
			opacity 0.3s;
	}
	.dots button.on::before {
		width: 26px;
		background: var(--accent);
		opacity: 1;
	}
	.f1 {
		fill: var(--accent);
	}
	.f2 {
		fill: var(--st-wip);
	}
	.f3 {
		fill: var(--muted);
	}
	.band {
		fill: var(--bg);
		opacity: 0.35;
	}
	.sheet {
		fill: var(--surface);
		stroke: var(--border);
		stroke-width: 2;
	}
	.plank {
		stroke: var(--muted);
		stroke-width: 3;
		stroke-linecap: round;
	}
	.dot {
		fill: var(--accent);
	}
	.ln,
	.ic {
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1;
	}
	.ln {
		stroke: var(--text);
		stroke-width: 3;
	}
	.ring {
		fill: none;
		stroke: var(--border);
		stroke-width: 3;
		transform-box: fill-box;
		transform-origin: 50% 50%;
	}
	.ic {
		stroke-width: 3.4;
	}
	.ic.ok {
		stroke: var(--st-ok);
	}
	.ic.rd {
		stroke: var(--st-wip);
	}
	.ic.no {
		stroke: var(--st-no);
	}
	.bk,
	.spk,
	.lnk {
		transform-box: fill-box;
		transform-origin: 50% 100%;
	}
	.bk.lean {
		transform-origin: 0 100%;
		transform: rotate(-10deg);
	}
	.cu .art,
	.cu .tx {
		animation: in 0.7s var(--e) both;
	}
	.cu .tx {
		animation-delay: 0.12s;
	}
	.cu .bk:not(.lean) {
		animation: drop 0.75s var(--e) both;
		animation-delay: calc(var(--d, 0) * 0.12s + 0.15s);
	}
	.cu .ln {
		animation: draw 0.9s var(--e) both;
	}
	.cu .ring {
		animation: ring 0.6s var(--e) both;
		animation-delay: calc(var(--r, 0) * 0.18s + 0.25s);
	}
	.cu .ic {
		animation: draw 0.55s var(--e) both;
		animation-delay: calc(var(--r, 0) * 0.18s + 0.8s);
	}
	.cu .spk {
		animation: spk 2.6s ease-in-out infinite;
		animation-delay: calc(var(--s, 0) * 0.7s);
	}
	.cu .lnk {
		animation: float 3.4s ease-in-out infinite;
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-26px);
		}
	}
	@keyframes draw {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes ring {
		from {
			opacity: 0;
			transform: scale(0.5);
		}
	}
	@keyframes spk {
		50% {
			opacity: 0.25;
			transform: scale(0.6);
		}
	}
	@keyframes float {
		50% {
			transform: translateY(-5px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.slider {
			transition: none;
		}
		.cu :global(*),
		.cu .art,
		.cu .tx {
			animation: none;
		}
	}
</style>
