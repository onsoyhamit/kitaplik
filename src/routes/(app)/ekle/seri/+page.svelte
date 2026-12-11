<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import TextField from '#lib/ui/TextField.svelte';
	import Button from '#lib/ui/Button.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { findByIsbn } from '#lib/books/model.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { isValidIsbn, toIsbn13 } from '#lib/catalog/isbn.ts';
	import { hitToInput, lookupIsbn } from '#lib/catalog/lookup.ts';
	import { validateBookInput } from '#lib/books/validate.ts';
	import { onMount } from 'svelte';

	type RowState = 'looking' | 'added' | 'exists' | 'missing' | 'offline' | 'undone' | 'failed';
	interface Row {
		key: number;
		isbn: string;
		title: string;
		authors: string;
		state: RowState;
		bookId: string;
	}

	const LABEL: Record<RowState, string> = {
		looking: t('Aranıyor…'),
		added: t('Eklendi'),
		exists: t('Zaten kitaplığında'),
		missing: t('Katalogda yok'),
		offline: t('Bağlantı yok'),
		undone: t('Geri alındı'),
		failed: t('Kaydedilemedi')
	};

	let rows = $state<Row[]>([]);
	let manual = $state('');
	let manualError = $state('');
	let seq = 0;
	// Yalnız tekrarı önlemek için; ekranda gösterilmez, reaktif olması gerekmez.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const seen = new Set<string>();
	const added = $derived(rows.filter((r) => r.state === 'added').length);

	onMount(() => {
		void import('#lib/books/write.ts').catch(() => {});
	});

	function update(key: number, patch: Partial<Row>) {
		rows = rows.map((r) => (r.key === key ? { ...r, ...patch } : r));
	}

	async function handle(isbn: string) {
		const uid = session.user?.uid;
		if (!uid || seen.has(isbn)) return;
		seen.add(isbn);
		const key = ++seq;
		const have = findByIsbn(library.books, isbn);
		if (have) {
			rows = [
				{ key, isbn, title: have.title, authors: have.authors.join(', '), state: 'exists', bookId: have.id },
				...rows
			];
			return;
		}
		// Bağlantı yokken okutulan kitap yeniden okutulunca aynı satırda denenir.
		const old = rows.find((r) => r.isbn === isbn);
		rows = [
			{ key, isbn, title: old?.title ?? '', authors: old?.authors ?? '', state: 'looking', bookId: '' },
			...rows.filter((r) => r !== old)
		];
		try {
			const hit = await lookupIsbn(isbn);
			if (!hit) {
				update(key, { state: 'missing' });
				return;
			}
			const checked = validateBookInput(hitToInput(hit));
			if (!checked.ok) {
				// Katalog verisi kaydedilemeyecek durumda: elle eklemeye bırakılır.
				update(key, { state: 'missing', title: hit.title });
				return;
			}
			const w = await import('#lib/books/write.ts');
			const id = w.newBookId(uid);
			// Sunucu onayı beklenmez: çevrimdışı olsa da kayıt kuyruğa girer.
			w.createBook(uid, id, checked.data).catch((e) => {
				console.warn('Kitap kaydedilemedi.', e);
				// Sunucu reddettiyse satır "Eklendi" kalmasın; yeniden okutulunca tekrar denenir.
				update(key, { state: 'failed' });
				seen.delete(isbn);
				showToast({ message: t('{title} kaydedilemedi. Bağlantını kontrol et.', { title: hit.title }) });
			});
			update(key, { state: 'added', title: hit.title, authors: hit.authors.join(', '), bookId: id });
		} catch {
			update(key, { state: 'offline' });
			seen.delete(isbn);
		}
	}

	async function undo(row: Row) {
		const uid = session.user?.uid;
		if (!uid) return;
		const w = await import('#lib/books/write.ts');
		// Yanlışlıkla eklenen kitap çöpe gider (30 gün geri alınabilir).
		w.trashBook(uid, row.bookId).catch((e) => console.warn('Geri alınamadı.', e));
		// Kitap büyük olasılıkla hâlâ kameranın önünde: bu oturumda yeniden eklenmez.
		update(row.key, { state: 'undone' });
	}

	function addManual(e: SubmitEvent) {
		e.preventDefault();
		const isbn = isValidIsbn(manual) ? toIsbn13(manual) : null;
		if (!isbn) {
			manualError = t('ISBN geçerli görünmüyor.');
			return;
		}
		manualError = '';
		manual = '';
		void handle(isbn);
	}
</script>

<svelte:head><title>{t('Arka arkaya okut · Kitaplığım')}</title></svelte:head>

<div class="top">
	<h1>{t('Arka arkaya okut')}</h1>
	<a class="done" href={resolve('/(app)/kutuphane')}>{t('Bitti')}</a>
</div>
<p class="muted">{t('Barkodları sırayla kameraya tut; bulunan kitaplar hemen eklenir.')}</p>

{#await import('#lib/ui/ScannerView.svelte') then { default: ScannerView }}
	<ScannerView inline onisbn={(isbn) => void handle(isbn)} />
{:catch}
	<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
{/await}

<form class="manual" onsubmit={addManual} novalidate>
	<TextField
		id="f-series-isbn"
		label={t('ISBN')}
		bind:value={manual}
		error={manualError}
		inputmode="numeric"
		autocomplete="off"
		enterkeyhint="done"
	/>
	<Button type="submit">{t('Ekle')}</Button>
</form>

<p class="count" aria-live="polite">{t('Bu oturumda eklenen: {n}', { n: added })}</p>

<ul class="rows" aria-label={t('Okutulanlar')}>
	{#each rows as r (r.key)}
		<li class="row {r.state}">
			<div class="bt">
				<p class="t">{r.title || r.isbn}</p>
				{#if r.authors}<p class="d">{r.authors}</p>{/if}
				<p class="st">{LABEL[r.state]}</p>
			</div>
			{#if r.state === 'added'}
				<button
					type="button"
					class="act"
					aria-label={t('{title} eklemesini geri al', { title: r.title })}
					onclick={() => undo(r)}
				>
					{t('Geri al')}
				</button>
			{:else if r.state === 'exists'}
				<a class="act" href={resolve('/(app)/kitap/[id]', { id: r.bookId })}>{t('Kitaba git')}</a>
			{:else if r.state === 'missing' || r.state === 'offline' || r.state === 'failed'}
				<a class="act" href="{resolve('/(app)/ekle')}?isbn={r.isbn}">{t('Elle ekle')}</a>
			{/if}
		</li>
	{/each}
</ul>

<style>
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	h1 {
		font-size: var(--fs-28);
		margin: 6px 0 4px;
	}
	.done {
		display: grid;
		place-content: center;
		min-height: var(--tap);
		padding: 0 16px;
		border-radius: var(--r-sm);
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 600;
		text-decoration: none;
	}
	.muted {
		color: var(--muted);
		margin: 0 0 12px;
	}
	.manual {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 8px;
		align-items: start;
		margin-top: 14px;
	}
	.manual :global(.btn) {
		margin-top: 26px;
	}
	.count {
		margin: 4px 0 8px;
		font-weight: 600;
	}
	.rows {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 0;
		border-bottom: 1px solid var(--border);
	}
	.bt {
		flex: 1;
		min-width: 0;
	}
	.t {
		margin: 0;
		font-weight: 600;
	}
	.d {
		margin: 2px 0 0;
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.st {
		margin: 2px 0 0;
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.st::before {
		content: '';
		display: inline-block;
		width: 8px;
		height: 8px;
		margin-right: 6px;
		border-radius: 50%;
		background: var(--muted);
	}
	.added .st::before {
		background: var(--st-ok);
	}
	.exists .st::before,
	.missing .st::before,
	.offline .st::before {
		background: var(--st-wip);
	}
	.act {
		flex: none;
		display: grid;
		place-content: center;
		min-height: var(--tap);
		padding: 0 12px;
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: none;
		color: var(--text);
		font: inherit;
		font-size: var(--fs-14);
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}
	@media (prefers-reduced-motion: no-preference) {
		.row {
			animation: in 0.35s var(--e) both;
		}
		@keyframes in {
			from {
				opacity: 0;
				transform: translateX(-12px);
			}
		}
	}
</style>
