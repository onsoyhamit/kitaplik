<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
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
	import { coverUploads, startCoverUpload } from '#lib/books/cover-uploads.svelte.ts';
	import { addedDate, STATUS_LABEL } from '#lib/books/model.ts';
	import { is1000kitap, search1000Url } from '#lib/catalog/link1000.ts';
	import { lastTab } from '#lib/ui/last-tab.svelte.ts';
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
		showToast({ message: t('Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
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

	const backRoute = $derived(lastTab.path === '/' ? ('/(app)' as const) : ('/(app)/kutuphane' as const));
	const hasCover = $derived(!!(book && (book.coverThumbUrl || book.coverPath || book.coverUrlExternal)));

	async function pasteLink() {
		if (!book) return;
		const bid = book.id;
		let text = '';
		try {
			text = (await navigator.clipboard.readText()).trim();
		} catch {
			showToast({ message: t('Panoya erişim izni gerekli.') });
			return;
		}
		if (!is1000kitap(text)) {
			showToast({ message: t('Panoda 1000kitap adresi yok.') });
			return;
		}
		writes()
			.then((w) => w.updateBook(uid, bid, { link1000kitap: text }))
			.catch(failed);
		showToast({ message: t('Bağlantı kaydedildi.') });
	}

	let searchingCover = $state(false);
	async function findCover() {
		if (!book) return;
		const b = book;
		searchingCover = true;
		try {
			const [{ lookupIsbn, searchCatalog }, { matchHit }] = await Promise.all([
				import('#lib/catalog/lookup.ts'),
				import('#lib/catalog/fill.ts')
			]);
			let url = b.isbn ? ((await lookupIsbn(b.isbn))?.coverUrl ?? '') : '';
			if (!url) {
				const hits = await searchCatalog([b.title, b.authors[0]].filter(Boolean).join(' '));
				url =
					matchHit(
						b,
						hits.filter((h) => h.coverUrl)
					)?.coverUrl ?? '';
			}
			if (url) {
				writes()
					.then((w) => w.updateBook(uid, b.id, { coverUrlExternal: url }))
					.catch(failed);
				showToast({ message: t('Kapak bulundu.') });
			} else showToast({ message: t('Bu kitap için kapak bulunamadı.') });
		} catch (e) {
			console.warn('Kapak aranamadı.', e);
			showToast({ message: t('Kataloğa ulaşılamadı. Bağlantını kontrol et.') });
		} finally {
			searchingCover = false;
		}
	}

	function pickCover(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (file && book) startCoverUpload(uid, book.id, file);
		input.value = '';
	}

	async function toTrash() {
		if (!book) return;
		const bid = book.id;
		writes()
			.then((w) => w.trashBook(uid, bid))
			.catch(failed);
		await goto(resolve(backRoute));
		showToast({
			message: t('Kitap çöpe atıldı'),
			action: {
				label: t('Geri al'),
				run: () =>
					writes()
						.then((w) => w.restoreBook(uid, bid))
						.catch(failed)
			}
		});
	}
</script>

<svelte:head><title>{book?.title ?? t('Kitap')} · Kitaplığım</title></svelte:head>

{#if book}
	<article class="det">
		<!-- 1.x yerleşimi: solda geri, ortada durum renginde çerçeveli kapak, sağda düzenle ve durum düğmeleri. -->
		<div class="bub {book.status}">
			<a class="ib" href={resolve(backRoute)} aria-label={t('Geri')}><Icon name="back" /></a>
			<div class="bwrap">
				<span class="cvw">
					<span class="cframe"><Cover {book} size="full" /></span>
					{#if coverUploads.ids.includes(book.id)}<span class="up" role="status">
							{t('Kapak yükleniyor…')}
						</span>{/if}
				</span>
				<span class="stl">{STATUS_LABEL[book.status]}</span>
			</div>
			<div class="toolcol">
				<a class="ib" href={resolve('/(app)/kitap/[id]/duzenle', { id: book.id })} aria-label={t('Düzenle')}>
					<Icon name="edit" />
				</a>
				<StatusPicker value={book.status} onchange={changeStatus} vertical />
			</div>
		</div>

		<h1>{book.title}</h1>
		{#if book.authors.length}<p class="muted">{book.authors.join(', ')}</p>{/if}
		<p class="meta">
			{[book.publisher, book.pageCount ? `${book.pageCount} s.` : ''].filter(Boolean).join(' · ')}
			{#if book.isbn}<br />ISBN {book.isbn}{/if}
			{#if addedDate(book)}<br />{t('Eklenme: {date}', {
					date: formatDay(addedDate(book)!, new Date(0))
				})}{/if}
		</p>

		{#if book.status === 'reading'}
			<div class="field">
				<label for="cp">{t('Kaldığın sayfa')}</label>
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
				{#if book.startedAt}<span>{t('Başladın: {date}', { date: formatDay(book.startedAt) })}</span>{/if}
				{#if book.finishedAt}<span>{t('Bitirdin: {date}', { date: formatDay(book.finishedAt) })}</span>{/if}
			</p>
		{/if}

		{#if bookShelves.length}
			<ul class="shelves" aria-label={t('Raflar')}>
				{#each bookShelves as s (s.id)}<li>{s.name}</li>{/each}
			</ul>
		{/if}

		{#await import('#lib/ui/LoanCard.svelte') then { default: LoanCard }}
			<LoanCard bookId={book.id} {uid} />
		{:catch}
			<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
		{/await}
		{#await import('#lib/ui/NotesCard.svelte') then { default: NotesCard }}
			<NotesCard bookId={book.id} />
		{:catch}
			<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
		{/await}

		{#if !book.link1000kitap}
			<div class="hint">
				<p>
					{t('1000kitap sayfasında doğru kitabı açıp adresini kopyaladıysan bağlantıyı kaydedebilirsin.')}
				</p>
				<button type="button" class="act" onclick={pasteLink}>{t('Panodan ekle')}</button>
			</div>
		{/if}

		<section class="ops" aria-labelledby="ops-h">
			<h2 id="ops-h">{t('Kitap işlemleri')}</h2>
			<div class="row2">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- dış site -->
				<a
					class="act"
					href={book.link1000kitap || search1000Url(book)}
					target="_blank"
					rel="noopener noreferrer"
				>
					{book.link1000kitap ? t("1000Kitap'ta aç") : t("1000Kitap'ta ara")}
					<Icon name="external" size={16} />
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{#if !hasCover}
					<button type="button" class="act" onclick={findCover} disabled={searchingCover}>
						{searchingCover ? t('Aranıyor…') : t('Kapak ara')}
					</button>
				{/if}
				<label class="act">
					{hasCover ? t('Kapağı değiştir') : t('Kapak yükle')}
					<input type="file" accept="image/*" class="sr-only" onchange={pickCover} />
				</label>
			</div>
			<button type="button" class="danger" onclick={toTrash}>
				<Icon name="trash" size={20} />{t('Çöpe at')}
			</button>
		</section>
	</article>
{:else if library.loaded}
	<a class="ib" href={resolve(backRoute)} aria-label={t('Geri')}><Icon name="back" /></a>
	<section class="nf">
		<h1>{t('Bu kitap bulunamadı')}</h1>
		<p class="muted">{t('Silinmiş ya da adresi yanlış olabilir.')}</p>
		<a href={resolve('/(app)')}>{t('Kitaplara dön')}</a>
	</section>
{:else}
	<div class="sk" aria-busy="true" aria-label={t('Yükleniyor')}></div>
{/if}

<style>
	.ib {
		width: var(--tap);
		height: var(--tap);
		border-radius: var(--r-sm);
		display: grid;
		place-content: center;
		color: var(--text);
	}
	.det {
		text-align: center;
	}
	.bub {
		--bc: var(--st-no);
		display: grid;
		grid-template-columns: var(--tap) minmax(0, 1fr) 54px;
		align-items: start;
		gap: 10px;
		padding: 10px;
		margin-bottom: 16px;
		border: 2px solid var(--bc);
		border-radius: 18px;
		background: linear-gradient(160deg, color-mix(in srgb, var(--bc) 22%, transparent), transparent 70%);
		transition: border-color 0.45s var(--e);
		perspective: 800px;
	}
	.bub.reading {
		--bc: var(--st-wip);
	}
	.bub.read {
		--bc: var(--st-ok);
	}
	.bwrap {
		align-self: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}
	.cframe {
		display: block;
		padding: 5px;
		border: 2px solid var(--bc);
		border-radius: 12px;
		box-shadow: 0 0 16px color-mix(in srgb, var(--bc) 45%, transparent);
	}
	.stl {
		font-weight: 600;
	}
	.toolcol {
		justify-self: end;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 24px;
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
		margin: 6px 0 12px;
		font-size: var(--fs-12);
		color: var(--muted);
	}
	.field {
		display: flex;
		justify-content: center;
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
		justify-content: center;
		gap: 16px;
		flex-wrap: wrap;
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.shelves {
		display: flex;
		justify-content: center;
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
	.hint {
		margin: 14px 0;
		padding: 14px;
		border: 1px dashed var(--border);
		border-radius: var(--r-sm);
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.ops h2 {
		font: 600 var(--fs-14) var(--font-body);
		color: var(--muted);
		margin: 18px 0 8px;
	}
	.row2 {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
		gap: 8px;
		margin-bottom: 10px;
	}
	.act {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: var(--tap);
		padding: 0 14px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--surface);
		color: var(--text);
		font: 600 var(--fs-14) var(--font-body);
		text-decoration: none;
		cursor: pointer;
	}
	.act:focus-within {
		outline: 2px solid var(--accent);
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
