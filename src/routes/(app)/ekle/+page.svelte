<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { preloadDetail } from '#lib/ui/preload-detail.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CatalogSearch from '#lib/ui/CatalogSearch.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { findByIsbn, type BookInput } from '#lib/books/model.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { startCoverUpload } from '#lib/books/cover-uploads.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import { hitToInput, type CatalogHit } from '#lib/catalog/lookup.ts';
	import { onMount, tick } from 'svelte';

	let finder = $state<CatalogSearch>();
	let formBox = $state<HTMLElement>();
	let initial = $state<BookInput | undefined>(undefined);
	let formKey = $state(0);
	let fromCatalog = $state(false);
	let scanning = $state(false);

	function scanned(isbn: string) {
		scanning = false;
		void finder?.search(isbn);
	}

	async function closeScanner() {
		scanning = false;
		await tick();
		document.getElementById('f-catalog')?.focus();
	}

	// Yazma modülü form açılınca yüklenir: bağlantı kaydetmeden önce koparsa da kayıt çalışsın.
	onMount(() => {
		void import('#lib/books/write.ts').catch(() => {});
		preloadDetail();
		const isbn = page.url.searchParams.get('isbn');
		if (isbn) void finder?.search(isbn);
	});

	async function fill(input: BookInput, catalog: boolean) {
		initial = input;
		fromCatalog = catalog;
		formKey++;
		await tick();
		formBox?.scrollIntoView({ block: 'start', behavior: 'smooth' });
	}

	const pick = (hit: CatalogHit) => fill(hitToInput(hit), true);
	const missing = (isbn: string) =>
		fill(
			hitToInput({
				title: '',
				authors: [],
				publisher: '',
				isbn,
				pageCount: null,
				coverUrl: '',
				source: 'google'
			}),
			false
		);

	const duplicateOf = (isbn: string) => findByIsbn(library.books, isbn);

	async function save(data: BookInput, coverFile: File | null) {
		const uid = session.user?.uid;
		if (!uid) return;
		const w = await import('#lib/books/write.ts');
		const id = w.newBookId(uid);
		// Çevrimdışıyken yazma kuyruğa girer; sunucu onayı beklenmez, kitap hemen yerelde görünür.
		w.createBook(uid, id, data).catch((e) => {
			console.warn('Kitap kaydedilemedi.', e);
			showToast({ message: t('Kitap kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
		});
		if (coverFile) startCoverUpload(uid, id, coverFile);
		await goto(resolve('/(app)/kitap/[id]', { id }), { replaceState: true });
	}
</script>

<svelte:head><title>{t('Kitap ekle · Kitaplığım')}</title></svelte:head>

<h1>{t('Kitap ekle')}</h1>

<section class="quick" aria-labelledby="quick-h">
	<h2 id="quick-h">{t('Hızlı ekle')}</h2>
	<div class="qa">
		<button type="button" class="qbtn" onclick={() => (scanning = true)}>
			<Icon name="scan" />
			{t('Barkod okut')}
		</button>
		<a class="qbtn" href={resolve('/(app)/ekle/seri')}>{t('Arka arkaya okut')}</a>
	</div>
	<CatalogSearch bind:this={finder} onpick={pick} onmissing={missing} />
</section>

{#if scanning}
	{#await import('#lib/ui/ScannerView.svelte') then { default: ScannerView }}
		<ScannerView onisbn={scanned} onclose={closeScanner} />
	{:catch}
		<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
	{/await}
{/if}

<section bind:this={formBox} class="manual" aria-labelledby="form-h">
	<h2 id="form-h">{t('Kitap bilgileri')}</h2>
	{#if fromCatalog}
		<p class="note">{t('Bilgiler katalogdan geldi; kontrol edip kaydet.')}</p>
	{/if}
	{#key formKey}
		{#await import('#lib/ui/BookForm.svelte') then { default: BookForm }}
			<BookForm {initial} shelves={shelves.list} {duplicateOf} onsubmit={save} />
		{:catch}
			<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
		{/await}
	{/key}
</section>

<style>
	h1 {
		font-size: var(--fs-28);
		margin: 6px 0 16px;
	}
	h2 {
		font-size: var(--fs-18);
		margin: 0 0 12px;
	}
	.quick {
		padding: 16px;
		margin-bottom: 24px;
		border-radius: var(--r-lg);
		background: var(--surface);
		border: 1px solid var(--border);
	}
	.qa {
		display: flex;
		gap: 8px;
		margin-bottom: 14px;
	}
	.qbtn {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 48px;
		padding: 0 12px;
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: var(--bg);
		color: var(--text);
		font: inherit;
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}
	.manual {
		scroll-margin-top: 12px;
	}
	.note {
		margin: 0 0 12px;
		color: var(--muted);
	}
</style>
