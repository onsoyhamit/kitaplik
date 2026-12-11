<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	// Vitrin'deki raf penceresi (1.x): raftakiler, kütüphaneden ekle, çıkar, rafı sil.
	import { resolve } from '$app/paths';
	import ConfirmDialog from './ConfirmDialog.svelte';
	import { showToast } from './toast.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { shelves, deleteShelf, type Shelf } from '#lib/books/shelves.svelte.ts';
	import { filterBooks, sortBooks, type Book } from '#lib/books/model.ts';

	let { uid }: { uid: string } = $props();

	let dialog = $state<HTMLDialogElement>();
	let confirm = $state<ConfirmDialog>();
	let shelfId = $state('');
	let adding = $state(false);
	let query = $state('');

	const shelf = $derived<Shelf | undefined>(shelves.list.find((s) => s.id === shelfId));
	const live = $derived(
		sortBooks(
			library.books.filter((b) => !b.deletedAt),
			'title'
		)
	);
	const mine = $derived(live.filter((b) => b.shelfIds.includes(shelfId)));
	const free = $derived(
		filterBooks(live, { query, status: 'all', shelfId: null }).filter((b) => !b.shelfIds.includes(shelfId))
	);

	export function open(id: string) {
		shelfId = id;
		adding = false;
		query = '';
		dialog?.showModal();
	}

	const failed = (e: unknown) => {
		console.warn('Raf güncellenemedi.', e);
		showToast({ message: t('Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
	};

	function setShelves(b: Book, shelfIds: string[]) {
		if (shelfIds.length > 20) {
			showToast({ message: t('Bir kitap en çok 20 rafa konabilir.') });
			return;
		}
		import('#lib/books/write.ts').then((w) => w.updateBook(uid, b.id, { shelfIds })).catch(failed);
	}

	async function remove() {
		const id = shelfId;
		const books = library.books;
		dialog?.close();
		deleteShelf(uid, id, books).catch(failed);
	}
</script>

<dialog bind:this={dialog} aria-labelledby="shelf-h">
	{#if shelf}
		<div class="hd">
			<h2 id="shelf-h">{shelf.name}</h2>
			<button type="button" class="small" onclick={() => dialog?.close()}>{t('Kapat')}</button>
		</div>
		{#if adding}
			<button type="button" class="small" onclick={() => (adding = false)}>{t('← Rafa dön')}</button>
			<input
				type="search"
				aria-label={t('Kitap veya yazar ara')}
				placeholder={t('Kitap veya yazar ara')}
				bind:value={query}
			/>
			<p class="muted">{t('{n} kitap eklenebilir', { n: free.length })}</p>
			<ul class="lst" aria-label={t('Eklenebilecek kitaplar')}>
				{#each free.slice(0, 100) as b (b.id)}
					<li>
						<span><b>{b.title}</b><small>{b.authors.join(', ')}</small></span>
						<button type="button" class="small" onclick={() => setShelves(b, [...b.shelfIds, shelfId])}>
							{t('Ekle')}
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<button type="button" class="primary" onclick={() => (adding = true)}>{t('Kütüphaneden ekle')}</button>
			<p class="muted">{t('Bu rafta ({n})', { n: mine.length })}</p>
			<ul class="lst" aria-label={t('Raftaki kitaplar')}>
				{#each mine as b (b.id)}
					<li>
						<a href={resolve('/(app)/kitap/[id]', { id: b.id })}>
							<b>{b.title}</b><small>{b.authors.join(', ')}</small>
						</a>
						<button
							type="button"
							class="small"
							onclick={() =>
								setShelves(
									b,
									b.shelfIds.filter((x) => x !== shelfId)
								)}
						>
							{t('Çıkar')}
						</button>
					</li>
				{:else}
					<li class="muted">{t('Bu raf henüz boş.')}</li>
				{/each}
			</ul>
			<div class="foot">
				<a class="link" href={resolve('/(app)/raflar')}>{t('Rafları düzenle')}</a>
				<button type="button" class="danger" onclick={() => confirm?.open()}>{t('Rafı sil')}</button>
			</div>
		{/if}
	{/if}
</dialog>

<ConfirmDialog
	bind:this={confirm}
	title={t('Raf silinsin mi?')}
	body={t('İçindeki kitaplar kitaplığında kalır.')}
	confirmLabel={t('Rafı sil')}
	onconfirm={remove}
/>

<style>
	dialog {
		width: min(520px, 100vw);
		max-width: 100vw;
		height: 75dvh;
		margin: auto auto 0;
		padding: 16px 20px calc(16px + env(safe-area-inset-bottom));
		border: 0;
		border-top: 2px solid var(--accent);
		border-radius: var(--r-lg) var(--r-lg) 0 0;
		background: var(--surface);
		color: var(--text);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
		gap: 10px;
		animation: rise 0.35s var(--e);
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.55);
	}
	.hd,
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	h2 {
		font-size: var(--fs-22);
		overflow-wrap: anywhere;
	}
	button,
	input {
		min-height: var(--tap);
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: var(--bg);
		color: var(--text);
		font: 600 var(--fs-14) var(--font-body);
		cursor: pointer;
		padding: 0 14px;
	}
	input {
		font-weight: 400;
		font-size: var(--fs-16);
		cursor: text;
	}
	.small {
		flex: none;
		align-self: flex-start;
	}
	.primary {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--on-accent);
	}
	.danger {
		color: var(--st-no);
	}
	.lst {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.lst li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 8px 0;
		border-bottom: 1px solid var(--border);
	}
	.lst span,
	.lst a {
		min-width: 0;
		display: flex;
		flex-direction: column;
		color: var(--text);
		text-decoration: none;
	}
	.lst .small {
		align-self: center;
	}
	small,
	.muted {
		color: var(--muted);
		font-size: var(--fs-14);
		margin: 0;
	}
	.link {
		display: inline-flex;
		align-items: center;
		min-height: var(--tap);
		font-size: var(--fs-14);
	}
</style>
