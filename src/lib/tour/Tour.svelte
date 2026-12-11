<script lang="ts">
	// Tanıtım turu: ekranı karartıp bulanıklaştırır, sıradaki yeri açık bırakır. Deneme kitabı ve rafı yalnız
	// ekranda durur (depoların "preview" alanı); hesaba hiçbir şey yazılmaz. Alttaki sayfaya dokunulamaz.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { library } from '#lib/books/store.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import type { Book } from '#lib/books/model.ts';
	import { t } from '#lib/i18n/index.ts';
	import { finishTour } from './state.svelte.ts';

	type Step = {
		title: string;
		text: string;
		/** data-tour adı; yoksa kart ortada durur */
		target?: string;
		path?: '/' | '/kutuphane';
		act?: 'book' | 'read' | 'shelf';
	};
	const STEPS: Step[] = [
		{
			title: t('Hoş geldin'),
			text: t(
				'Kısa bir deneme turu yapalım. Burada ekleyeceğin kitap ve raf yalnız denemek için; tur bitince silinir.'
			),
			path: '/'
		},
		{
			title: t('Kitap eklemek'),
			text: t(
				'Yeni kitaplar bu düğmeden eklenir: barkod okutabilir, katalogda arayabilir ya da elle yazabilirsin.'
			),
			target: 'add',
			act: 'book'
		},
		{
			title: t('Okuma durumu'),
			text: t('Sayaçlar kitaplığının özetidir; birine dokununca o kitaplar listelenir.'),
			target: 'stats',
			act: 'read'
		},
		{
			title: t('Raflar'),
			text: t('Kitaplarını raflara ayırabilirsin. Deneme için bir raf oluştur.'),
			target: 'raf',
			act: 'shelf'
		},
		{
			title: t('Rafın hazır'),
			text: t('Raftaki kitaplar sırtlarıyla görünür. Rafa dokunarak kitap ekleyip çıkarabilirsin.'),
			target: 'shelves'
		},
		{ title: t('Günün sözü'), text: t('Her gün yeni bir söz gösterilir.'), target: 'quote' },
		{
			title: t('Bul ve süz'),
			text: t('Kitap, yazar ya da notlarında arayabilir; okuma durumuna göre süzebilirsin.'),
			target: 'filters',
			path: '/kutuphane'
		},
		{
			title: t('Profil'),
			text: t('Dil, tema, yedek ve ödünç takibi Profil sekmesinde.'),
			target: 'profile'
		},
		{
			title: t('Hazırsın'),
			text: t('Deneme bitti: kitaplığın tertemiz. İlk gerçek kitabını ekleyebilirsin.'),
			path: '/'
		}
	];

	let i = $state(0);
	const step = $derived(STEPS[i]);
	const last = $derived(i === STEPS.length - 1);
	let bookTitle = $state(t('Küçük Prens'));
	let shelfName = $state(t('Okunacaklar'));
	let box = $state<{ x: number; y: number; w: number; h: number } | null>(null);
	let dialog = $state<HTMLDialogElement>();

	const demoBook = (): Book => {
		const now = new Date();
		return {
			id: 'tur-kitap',
			title: bookTitle.trim() || t('Küçük Prens'),
			authors: ['Antoine de Saint-Exupéry'],
			publisher: '',
			isbn: '',
			pageCount: null,
			currentPage: null,
			status: 'unread',
			startedAt: null,
			finishedAt: null,
			shelfIds: [],
			link1000kitap: '',
			coverPath: '',
			coverThumbUrl: '',
			coverFullUrl: '',
			coverUrlExternal: '',
			addedAt: now,
			createdAt: now,
			updatedAt: now,
			deletedAt: null
		};
	};

	const hasBook = $derived(!!library.preview?.length);
	const isRead = $derived(library.preview?.[0]?.status === 'read');
	const hasShelf = $derived(!!shelves.preview?.length);

	function addBook() {
		library.preview = [demoBook()];
	}
	function markRead() {
		library.preview = library.books.map((b) => ({ ...b, status: 'read' as const }));
	}
	function addShelf() {
		shelves.preview = [{ id: 'tur-raf', name: shelfName.trim() || t('Okunacaklar'), order: 1 }];
		library.preview = library.books.map((b) => ({ ...b, shelfIds: ['tur-raf'] }));
	}

	function next() {
		// Denemeyi atlayanın sonraki adımları boş kalmasın.
		if (step.act === 'book' && !hasBook) addBook();
		if (step.act === 'shelf' && !hasShelf) addShelf();
		if (last) return void end();
		i++;
	}

	async function end() {
		await goto(resolve('/(app)'));
		finishTour();
	}

	// Adım değişince gerekirse sayfaya geç.
	$effect(() => {
		const path = step.path;
		if (path && page.url.pathname !== path) void goto(resolve(path === '/' ? '/(app)' : '/(app)/kutuphane'));
	});

	onMount(() => {
		library.preview = [];
		shelves.preview = [];
		dialog?.showModal();
		// Hedef sayfayla birlikte belirir ve kayarak yerine oturur: her karede ölçülür.
		let frame = 0;
		let shown: Element | undefined;
		const measure = () => {
			const el = step.target
				? [...document.querySelectorAll(`[data-tour="${step.target}"]`)].find(
						(e) => e.getClientRects().length
					)
				: undefined;
			if (el && el !== shown) el.scrollIntoView({ block: 'center' });
			shown = el;
			const r = el?.getBoundingClientRect();
			const nextBox = r ? { x: r.left - 6, y: r.top - 6, w: r.width + 12, h: r.height + 12 } : null;
			if (JSON.stringify(nextBox) !== JSON.stringify(box)) box = nextBox;
			frame = requestAnimationFrame(measure);
		};
		measure();
		return () => cancelAnimationFrame(frame);
	});

	const hole = $derived.by(() => {
		if (!box) return 'none';
		const { x, y, w, h } = box;
		return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x}px ${y}px, ${x}px ${y + h}px, ${x + w}px ${y + h}px, ${x + w}px ${y}px, ${x}px ${y}px)`;
	});

	/** Kart, açık bırakılan yerin karşı yarısında durur. */
	const place = $derived(!box ? 'middle' : box.y + box.h / 2 < window.innerHeight / 2 ? 'bottom' : 'top');
</script>

<dialog
	class="tour"
	bind:this={dialog}
	aria-labelledby="tour-h"
	oncancel={(e) => {
		e.preventDefault();
		void end();
	}}
>
	<!-- Tek parça karartma: açık yer clip-path ile oyulur (parçalı karartmada ek yerleri çizgi bırakıyordu). -->
	<div class="shade" style:clip-path={hole}></div>
	{#if box}
		<div class="ring" style="left: {box.x}px; top: {box.y}px; width: {box.w}px; height: {box.h}px"></div>
	{/if}

	<section class="card {place}">
		<p class="count">{i + 1} / {STEPS.length}</p>
		<h2 id="tour-h">{step.title}</h2>
		<p>{step.text}</p>

		{#if step.act === 'book' && !hasBook}
			<label>
				{t('Kitap adı')}
				<input bind:value={bookTitle} maxlength="200" autocomplete="off" />
			</label>
			<button type="button" class="try" onclick={addBook}>{t('Örnek kitabı ekle')}</button>
		{:else if step.act === 'read' && !isRead}
			<button type="button" class="try" onclick={markRead}>{t('Okundu yap')}</button>
		{:else if step.act === 'shelf' && !hasShelf}
			<label>
				{t('Raf adı')}
				<input bind:value={shelfName} maxlength="40" autocomplete="off" />
			</label>
			<button type="button" class="try" onclick={addShelf}>{t('Rafı oluştur')}</button>
		{/if}

		<div class="nav">
			{#if !last}<button type="button" class="skip" onclick={end}>{t('Atla')}</button>{/if}
			<button type="button" class="go" onclick={next}>{last ? t('Turu bitir') : t('İleri')}</button>
		</div>
	</section>
</dialog>

<style>
	.tour {
		position: fixed;
		inset: 0;
		width: 100vw;
		height: 100dvh;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--text);
		overflow: hidden;
	}
	.tour::backdrop {
		background: transparent;
	}
	.shade {
		position: fixed;
		inset: 0;
		background: rgb(6 10 18 / 0.62);
		backdrop-filter: blur(3px);
	}
	.ring {
		position: fixed;
		border: 2px solid var(--accent);
		box-shadow: 0 0 0 4px rgb(255 255 255 / 0.25);
	}
	.card {
		position: fixed;
		left: 16px;
		right: 16px;
		max-width: 380px;
		margin-inline: auto;
		max-height: calc(100dvh - 32px);
		overflow-y: auto;
		padding: 16px 18px;
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		background: var(--bg);
		box-shadow: 0 12px 32px rgb(0 0 0 / 0.35);
		animation: rise 0.35s var(--e) both;
	}
	.top {
		top: calc(16px + env(safe-area-inset-top));
	}
	.bottom {
		bottom: calc(16px + env(safe-area-inset-bottom));
	}
	.middle {
		top: 50%;
		translate: 0 -50%;
	}
	.count {
		margin: 0 0 4px;
		font-size: var(--fs-12);
		color: var(--muted);
	}
	h2 {
		margin: 0 0 6px;
		font-size: var(--fs-22);
	}
	p {
		margin: 0 0 12px;
		font-size: var(--fs-14);
	}
	label {
		display: block;
		margin-bottom: 8px;
		font-size: var(--fs-12);
		color: var(--muted);
	}
	input {
		display: block;
		width: 100%;
		min-height: var(--tap);
		margin-top: 4px;
		padding: 0 12px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--surface);
		color: var(--text);
		font-size: var(--fs-16);
	}
	.try {
		width: 100%;
		min-height: var(--tap);
		margin-bottom: 12px;
		border: 1px solid var(--accent);
		border-radius: var(--r-sm);
		background: none;
		color: var(--accent);
		font-weight: 600;
		cursor: pointer;
	}
	.nav {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 10px;
	}
	.skip,
	.go {
		min-height: var(--tap);
		padding: 0 18px;
		border: 0;
		border-radius: var(--r-sm);
		font-weight: 600;
		cursor: pointer;
	}
	.skip {
		margin-right: auto;
		padding-left: 0;
		background: none;
		color: var(--muted);
	}
	.go {
		background: var(--accent);
		color: var(--on-accent);
	}
</style>
