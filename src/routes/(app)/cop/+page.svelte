<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import Cover from '#lib/ui/Cover.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import ConfirmDialog from '#lib/ui/ConfirmDialog.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { trashDaysLeft, type Book } from '#lib/books/model.ts';

	const uid = $derived(session.user?.uid ?? '');
	const trash = $derived(
		library.books
			.filter((b) => b.deletedAt)
			.sort((a, b) => (b.deletedAt?.getTime() ?? 0) - (a.deletedAt?.getTime() ?? 0))
	);
	const now = new Date();
	const writes = () => import('#lib/books/write.ts');

	let target = $state<Book | null>(null);
	let one = $state<ReturnType<typeof ConfirmDialog>>();
	let all = $state<ReturnType<typeof ConfirmDialog>>();

	const failed = (e: unknown) => {
		console.warn('İşlem yapılamadı.', e);
		showToast({ message: t('İşlem yapılamadı. Bağlantını kontrol edip tekrar dene.') });
	};

	function restore(b: Book) {
		writes()
			.then((w) => w.restoreBook(uid, b.id))
			.catch(failed);
	}

	function askDelete(b: Book) {
		target = b;
		one?.open();
	}

	async function deleteOne() {
		const b = target;
		if (!b) return;
		const w = await writes();
		// Belge silmesi yerelde hemen uygulanır; sunucu onayı beklenmez (çevrimdışı da çalışsın).
		w.deleteBookForever(uid, b).catch(failed);
	}

	async function emptyTrash() {
		const w = await writes();
		const list = trash;
		Promise.all(list.map((b) => w.deleteBookForever(uid, b))).catch(failed);
	}
</script>

<svelte:head><title>{t('Çöp kutusu · Kitaplığım')}</title></svelte:head>

<div class="dh">
	<a class="ib" href={resolve('/(app)/profil')} aria-label={t('Geri')}><Icon name="back" /></a>
</div>
<h1>{t('Çöp kutusu')}</h1>
<p class="muted">{t('Çöpe atılan kitaplar 30 gün sonra kendiliğinden silinir.')}</p>

{#if library.loaded && trash.length === 0}
	<p class="none">{t('Çöp kutusu boş.')}</p>
{:else}
	<button type="button" class="empty" onclick={() => all?.open()}>
		<Icon name="trash" size={20} />{t('Çöpü boşalt')}
	</button>
	<ul class="list">
		{#each trash as b (b.id)}
			<li class="row">
				<Cover book={b} />
				<div class="bt">
					<p class="t">{b.title}</p>
					<p class="d">{t('{n} gün sonra silinecek', { n: trashDaysLeft(b.deletedAt!, now) })}</p>
				</div>
				<div class="acts">
					<button type="button" class="mini" onclick={() => restore(b)}>{t('Geri al')}</button>
					<button type="button" class="mini warn" onclick={() => askDelete(b)}>{t('Kalıcı sil')}</button>
				</div>
			</li>
		{/each}
	</ul>
{/if}

<ConfirmDialog
	bind:this={one}
	title={t('“{title}” kalıcı olarak silinsin mi?', { title: target?.title ?? '' })}
	body={t('Kitap, kapağı, notları ve not fotoğrafları silinir; ödünç geçmişi kalır. Bu işlem geri alınamaz.')}
	confirmLabel={t('Kalıcı sil')}
	onconfirm={deleteOne}
/>
<ConfirmDialog
	bind:this={all}
	title={t('Çöp boşaltılsın mı?')}
	body={t(
		'Çöpteki {n} kitap kapakları, notları ve not fotoğraflarıyla birlikte silinir. Bu işlem geri alınamaz.',
		{ n: trash.length }
	)}
	confirmLabel={t('Çöpü boşalt')}
	onconfirm={emptyTrash}
/>

<style>
	.dh {
		margin-bottom: 6px;
	}
	.ib {
		width: var(--tap);
		height: var(--tap);
		border-radius: var(--r-sm);
		display: grid;
		place-content: center;
		color: var(--text);
	}
	h1 {
		font-size: var(--fs-28);
		margin: 0 0 4px;
	}
	.muted {
		color: var(--muted);
		margin: 0 0 16px;
	}
	.none {
		text-align: center;
		color: var(--muted);
		margin-top: 32px;
	}
	.empty {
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
		margin-bottom: 8px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.row {
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 12px 0;
		border-bottom: 1px solid var(--border);
		animation: rowIn 0.5s var(--e) both;
	}
	.bt {
		flex: 1;
		min-width: 0;
	}
	.t {
		margin: 0;
		font-weight: 600;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.d {
		margin: 2px 0 0;
		font-size: var(--fs-12);
		color: var(--muted);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		justify-content: flex-end;
	}
	.mini {
		min-height: var(--tap);
		padding: 0 12px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--bg);
		color: var(--text);
		font: 600 var(--fs-14) var(--font-body);
		cursor: pointer;
	}
	.mini.warn {
		color: var(--warn);
	}
</style>
