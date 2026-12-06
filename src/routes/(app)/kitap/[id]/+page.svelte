<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Cover from '#lib/ui/Cover.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import StatusPicker from '#lib/ui/StatusPicker.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { bookById, library } from '#lib/books/store.svelte.ts';
	import { currentPageError } from '#lib/books/validate.ts';
	import { formatDay } from '#lib/books/dates.ts';
	import { coverUploads } from '#lib/books/cover-uploads.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import type { BookStatus } from '#lib/books/model.ts';

	const id = $derived(page.params.id ?? '');
	const found = $derived(bookById(id));
	const book = $derived(found && !found.deletedAt ? found : undefined);
	const uid = $derived(session.user?.uid ?? '');
	const bookShelves = $derived(book ? shelves.list.filter((s) => book.shelfIds.includes(s.id)) : []);
	/** Yazmalar Firestore'u getirir: ilk yükü büyütmesin diye tembel. */
	const writes = () => import('#lib/books/write.ts');

	/** type=number alanı: Svelte sayı ya da (boşsa) null verir. */
	let pageVal = $state<number | null>(null);
	let pageError = $state('');
	const savedPage = $derived(book?.currentPage ?? null);
	const bookId = $derived(book?.id);
	$effect.pre(() => {
		// Başka kitaba geçince ya da kayıtlı sayfa (bu ya da başka cihazdan) değişince alan güncellenir;
		// aynı değerle gelen anlık görüntüler yazılmakta olan hatayı silmez.
		void bookId;
		pageVal = savedPage;
		pageError = '';
	});

	const failed = (e: unknown) => {
		console.warn('Kaydedilemedi.', e);
		showToast({ message: 'Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.' });
	};

	function changeStatus(s: BookStatus) {
		const b = book;
		if (b)
			writes()
				.then((w) => w.setStatus(uid, b, s))
				.catch(failed);
	}

	function savePage() {
		if (!book) return;
		const n = typeof pageVal === 'number' && !Number.isNaN(pageVal) ? pageVal : null;
		const err = currentPageError(n, book.pageCount);
		pageError = err ?? '';
		if (err || n === book.currentPage) return;
		const bid = book.id;
		writes()
			.then((w) => w.updateBook(uid, bid, { currentPage: n }))
			.catch(failed);
	}

	async function toTrash() {
		if (!book) return;
		const bid = book.id;
		writes()
			.then((w) => w.trashBook(uid, bid))
			.catch(failed);
		await goto(resolve('/(app)'));
		showToast({
			message: 'Kitap çöpe atıldı',
			action: {
				label: 'Geri al',
				run: () =>
					writes()
						.then((w) => w.restoreBook(uid, bid))
						.catch(failed)
			}
		});
	}
</script>

<svelte:head><title>{book?.title ?? 'Kitap'} · Kitaplığım</title></svelte:head>

<div class="dh">
	<a class="ib" href={resolve('/(app)')} aria-label="Geri"><Icon name="back" /></a>
	{#if book}
		<a class="ib" href={resolve('/(app)/kitap/[id]/duzenle', { id: book.id })} aria-label="Düzenle">
			<Icon name="edit" />
		</a>
	{/if}
</div>

{#if book}
	<article class="det">
		<div class="hero">
			<span class="cvw">
				<Cover {book} size="full" />
				{#if coverUploads.ids.includes(book.id)}<span class="up" role="status">Kapak yükleniyor…</span>{/if}
			</span>
			<div>
				<h1>{book.title}</h1>
				{#if book.authors.length}<p class="muted">{book.authors.join(', ')}</p>{/if}
				<p class="meta">
					{[book.publisher, book.pageCount ? `${book.pageCount} s.` : ''].filter(Boolean).join(' · ')}
					{#if book.isbn}<br />ISBN {book.isbn}{/if}
				</p>
			</div>
		</div>

		<StatusPicker value={book.status} onchange={changeStatus} />

		{#if book.status === 'reading'}
			<div class="field">
				<label for="cp">Kaldığın sayfa</label>
				<input
					id="cp"
					type="number"
					inputmode="numeric"
					min="1"
					max={book.pageCount ?? 20000}
					bind:value={pageVal}
					onchange={savePage}
					onkeydown={(e) => e.key === 'Enter' && savePage()}
					aria-invalid={pageError ? 'true' : undefined}
					aria-describedby={pageError ? 'cp-err' : undefined}
				/>
				{#if book.pageCount}<span class="muted">/ {book.pageCount}</span>{/if}
			</div>
			{#if pageError}<p class="err" id="cp-err">{pageError}</p>{/if}
		{/if}

		{#if book.startedAt || book.finishedAt}
			<p class="dates">
				{#if book.startedAt}<span>Başladın: {formatDay(book.startedAt)}</span>{/if}
				{#if book.finishedAt}<span>Bitirdin: {formatDay(book.finishedAt)}</span>{/if}
			</p>
		{/if}

		{#if bookShelves.length}
			<ul class="shelves" aria-label="Raflar">
				{#each bookShelves as s (s.id)}<li>{s.name}</li>{/each}
			</ul>
		{/if}

		{#if book.link1000kitap}
			<p>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- dış site -->
				<a class="ext" href={book.link1000kitap} target="_blank" rel="noopener noreferrer">
					1000Kitap'ta aç <Icon name="external" size={16} />
				</a>
			</p>
		{/if}

		<section class="card">
			<h2 class="lbl">ÖDÜNÇ</h2>
			<p class="muted">Yakında: kitabı kime verdiğini buradan takip edeceksin.</p>
		</section>
		<section class="card">
			<h2 class="lbl">NOTLAR</h2>
			<p class="muted">Yakında: sayfa numaralı notlar ve fotoğraflar.</p>
		</section>

		<button type="button" class="danger" onclick={toTrash}><Icon name="trash" size={20} />Çöpe at</button>
	</article>
{:else if library.loaded}
	<section class="nf">
		<h1>Bu kitap bulunamadı</h1>
		<p class="muted">Silinmiş ya da adresi yanlış olabilir.</p>
		<a href={resolve('/(app)')}>Kitaplara dön</a>
	</section>
{:else}
	<div class="sk" aria-busy="true" aria-label="Yükleniyor"></div>
{/if}

<style>
	.dh {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 10px;
	}
	.ib {
		width: var(--tap);
		height: var(--tap);
		border-radius: var(--r-sm);
		display: grid;
		place-content: center;
		color: var(--text);
	}
	.hero {
		display: flex;
		gap: 16px;
		align-items: flex-end;
		margin-bottom: 16px;
		perspective: 800px;
	}
	.cvw {
		position: relative;
		display: block;
		animation: coverIn 0.9s var(--e) 0.1s both;
	}
	.up {
		position: absolute;
		inset: auto 0 0 0;
		padding: 4px;
		font-size: var(--fs-12);
		text-align: center;
		background: rgb(0 0 0 / 0.55);
		color: #fff;
		border-radius: 0 0 3px 3px;
	}
	h1 {
		font-size: var(--fs-22);
		line-height: 1.2;
		margin: 0 0 4px;
	}
	.muted {
		color: var(--muted);
		margin: 0;
	}
	.meta {
		margin: 6px 0 0;
		font-size: var(--fs-12);
		color: var(--muted);
	}
	.field {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-bottom: 8px;
	}
	.field label {
		font-weight: 600;
	}
	.field input {
		width: 96px;
		min-height: var(--tap);
		padding: 0 10px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--surface);
		color: var(--text);
		font: var(--fs-16) var(--font-body);
	}
	.err {
		color: var(--warn);
		font-size: var(--fs-14);
		margin: 0 0 8px;
	}
	.dates {
		display: flex;
		gap: 16px;
		flex-wrap: wrap;
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.shelves {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		list-style: none;
		margin: 0 0 12px;
		padding: 0;
	}
	.shelves li {
		padding: 4px 12px;
		border-radius: 99px;
		border: 1px solid var(--border);
		font-size: var(--fs-14);
	}
	.ext {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-height: var(--tap);
		color: var(--accent);
		font-weight: 600;
	}
	.card {
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		padding: 14px;
		margin: 14px 0;
		animation: in 0.55s var(--e) 0.25s both;
	}
	.lbl {
		font: 600 var(--fs-12) var(--font-body);
		letter-spacing: 0.04em;
		color: var(--muted);
		margin: 0 0 6px;
	}
	.danger {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: var(--tap);
		padding: 0 16px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: none;
		color: var(--warn);
		font: 600 var(--fs-14) var(--font-body);
		cursor: pointer;
	}
	.nf {
		text-align: center;
		margin-top: 40px;
	}
	.nf a {
		display: inline-flex;
		align-items: center;
		min-height: var(--tap);
		color: var(--accent);
		font-weight: 600;
	}
	.sk {
		height: 160px;
		border-radius: var(--r-lg);
		background: var(--surface);
	}
</style>
