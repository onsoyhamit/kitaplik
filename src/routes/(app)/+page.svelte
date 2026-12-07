<script lang="ts">
	// Vitrin (1.x ana sayfası): beş sayaç, istatistikler ve raflar.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Masthead from '#lib/ui/Masthead.svelte';
	import { tick } from 'svelte';
	import type ShelfDialog from '#lib/ui/ShelfDialog.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { countUp } from '#lib/ui/motion.ts';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { profile } from '#lib/data/profile-store.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { shelves, createShelf } from '#lib/books/shelves.svelte.ts';
	import { shelfNameError } from '#lib/books/shelves-logic.ts';
	import { sortBooks, statusCounts } from '#lib/books/model.ts';
	import { DEFAULT_VIEW, writeListView, type ListView } from '#lib/books/list-view.ts';
	import { loans } from '#lib/loans/store.svelte.ts';

	const uid = $derived(session.user?.uid ?? '');
	const live = $derived(
		sortBooks(
			library.books.filter((b) => !b.deletedAt),
			'added'
		)
	);
	const counts = $derived(statusCounts(live));
	const lentCount = $derived.by(() => {
		const ids = new Set(loans.list.filter((l) => !l.returnedAt).map((l) => l.bookId));
		return live.filter((b) => ids.has(b.id)).length;
	});
	const cells = $derived<{ label: string; n: number; status: ListView['status']; tone: string }[]>([
		{ label: 'Toplam', n: counts.all, status: 'all', tone: 'var(--text)' },
		{ label: 'Okundu', n: counts.read, status: 'read', tone: 'var(--st-ok)' },
		{ label: 'Okunuyor', n: counts.reading, status: 'reading', tone: 'var(--st-wip)' },
		{ label: 'Okunmadı', n: counts.unread, status: 'unread', tone: 'var(--st-no)' },
		{ label: 'Ödünçte', n: lentCount, status: 'lent', tone: 'var(--accent)' }
	]);

	function show(status: ListView['status']) {
		writeListView(sessionStorage, { ...DEFAULT_VIEW, status });
		void goto(resolve('/(app)/kutuphane'));
	}

	/** Raf başına en çok bu kadar sırt çizilir. */
	const SPINES = 30;
	const SPINE_TONES = ['var(--accent)', 'var(--st-no)', 'var(--text)', 'var(--muted)'];
	const rows = $derived(
		shelves.list.map((s) => {
			const books = live.filter((b) => b.shelfIds.includes(s.id));
			return { ...s, count: books.length, spines: books.slice(0, SPINES) };
		})
	);

	let shelfDialog = $state<ShelfDialog>();
	// Raf penceresi ilk açılışta indirilir.
	let Dialog = $state.raw<typeof ShelfDialog>();
	async function openShelf(id: string) {
		try {
			Dialog ??= (await import('#lib/ui/ShelfDialog.svelte')).default;
		} catch (e) {
			console.warn('Raf penceresi yüklenemedi.', e);
			showToast({ message: 'Raf açılamadı. Bağlantını kontrol edip tekrar dene.' });
			return;
		}
		await tick();
		shelfDialog?.open(id);
	}
	let newDialog = $state<HTMLDialogElement>();
	let newName = $state('');
	let newError = $state<string | undefined>();

	function openNew() {
		newName = '';
		newError = undefined;
		newDialog?.showModal();
	}

	function saveNew(e: SubmitEvent) {
		e.preventDefault();
		newError = shelfNameError(newName);
		if (newError) return;
		createShelf(uid, newName).catch((err) => {
			console.warn('Raf oluşturulamadı.', err);
			showToast({ message: 'Raf kaydedilemedi. Bağlantını kontrol edip tekrar dene.' });
		});
		newDialog?.close();
		showToast({ message: 'Raf oluşturuldu.' });
	}
</script>

<svelte:head><title>Kitaplığım</title></svelte:head>

<div class="stg">
	<div style="--k:0">
		<Masthead name={profile.data?.displayName ?? session.user?.displayName} count={counts.all} />
	</div>

	{#if library.loaded && counts.all === 0}
		<section class="empty" style="--k:1" aria-labelledby="empty-h">
			<h2 id="empty-h">Kitaplığın henüz boş</h2>
			<p>İlk kitabını ekleyerek kendi kütüphaneni kurmaya başla.</p>
			<a class="btn" href={resolve('/(app)/ekle')}><Icon name="plus" size={20} />İlk kitabını ekle</a>
		</section>
	{:else}
		<div class="stat5" style="--k:1">
			{#each cells as c (c.label)}
				<button type="button" onclick={() => show(c.status)} aria-label="{c.n} {c.label}">
					<b style:color={c.tone} use:countUp={c.n}>{c.n}</b>
					<span>{c.label}</span>
				</button>
			{/each}
		</div>
		<a class="stats" style="--k:2" href={resolve('/(app)/istatistik')}>
			<Icon name="chart" size={18} />İstatistiklerini gör
		</a>
		<button type="button" class="newshelf" style="--k:3" onclick={openNew}>
			<Icon name="plus" size={18} />Raf oluştur
		</button>

		<ul class="shelves" style="--k:4" aria-label="Raflar">
			{#each rows as s (s.id)}
				<li class="shf">
					<button type="button" class="shh" onclick={() => openShelf(s.id)} aria-label="{s.name} rafını aç">
						<span class="nm">{s.name}</span><span class="shc">{s.count}</span>
					</button>
					<div class="shb" data-noswipe>
						{#each s.spines as b, i (b.id)}
							<a
								class="spn"
								href={resolve('/(app)/kitap/[id]', { id: b.id })}
								style:--c={SPINE_TONES[i % SPINE_TONES.length]}
								style:--i={i}
								aria-label="{b.title}{b.authors.length ? `, ${b.authors.join(', ')}` : ''}"
							>
								<span>{b.title}</span>
							</a>
						{:else}
							<span class="shem">Boş raf</span>
						{/each}
					</div>
					<div class="shp"></div>
				</li>
			{:else}
				{#if shelves.loaded}<li class="none">Henüz raf eklenmedi.</li>{/if}
			{/each}
		</ul>
	{/if}
</div>

{#if Dialog}<Dialog bind:this={shelfDialog} {uid} />{/if}

<dialog class="new" bind:this={newDialog} aria-labelledby="new-h">
	<form onsubmit={saveNew} novalidate>
		<h2 id="new-h">Raf oluştur</h2>
		<label for="shelf-name">Raf adı</label>
		<input
			id="shelf-name"
			bind:value={newName}
			maxlength="60"
			autocomplete="off"
			placeholder="Örn. Okunacaklar"
			aria-invalid={newError ? 'true' : undefined}
			aria-describedby={newError ? 'shelf-name-err' : undefined}
		/>
		{#if newError}<p class="err" id="shelf-name-err">{newError}</p>{/if}
		<div class="actions">
			<button type="button" onclick={() => newDialog?.close()}>Vazgeç</button>
			<button type="submit" class="primary">Oluştur</button>
		</div>
	</form>
</dialog>

<style>
	.stat5 {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		overflow: hidden;
		margin-bottom: 12px;
	}
	.stat5 button {
		min-height: 60px;
		padding: 8px 2px;
		border: 0;
		border-right: 1px solid var(--border);
		background: none;
		cursor: pointer;
		text-align: center;
	}
	.stat5 button:last-child {
		border-right: 0;
	}
	.stat5 button:active {
		background: var(--surface);
	}
	.stat5 b {
		display: block;
		font: 600 var(--fs-22) / 1.2 var(--font-head);
		font-variant-numeric: tabular-nums;
	}
	.stat5 span {
		font-size: var(--fs-12);
		color: var(--muted);
	}
	.stats,
	.newshelf {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: 100%;
		min-height: var(--tap);
		margin-bottom: 12px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--surface);
		color: var(--text);
		font: 600 var(--fs-14) var(--font-body);
		text-decoration: none;
		cursor: pointer;
	}
	.newshelf {
		background: none;
	}
	.shelves {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	@media (min-width: 1024px) {
		.shelves {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	.shf {
		height: 150px;
		display: flex;
		flex-direction: column;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--surface);
		overflow: hidden;
	}
	.shh {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		min-height: var(--tap);
		padding: 0 10px;
		border: 0;
		border-bottom: 1px solid var(--border);
		background: none;
		cursor: pointer;
		text-align: left;
	}
	.nm {
		font: 600 var(--fs-14) var(--font-head);
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.shc {
		font-size: var(--fs-12);
		color: var(--muted);
		border: 1px solid var(--border);
		border-radius: 4px;
		padding: 0 6px;
		font-variant-numeric: tabular-nums;
	}
	.shb {
		flex: 1;
		min-height: 0;
		display: flex;
		align-items: flex-end;
		gap: 4px;
		padding: 6px 8px 0;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.spn {
		flex: none;
		width: 24px;
		height: 100%;
		display: flex;
		justify-content: center;
		align-items: center;
		overflow: hidden;
		border-radius: 3px 3px 0 0;
		background: linear-gradient(165deg, var(--c), color-mix(in srgb, var(--c) 82%, #000));
		box-shadow:
			inset -3px 0 4px rgb(0 0 0 / 0.25),
			inset 2px 0 3px rgb(255 255 255 / 0.15);
		text-decoration: none;
		animation: rise 0.45s var(--e) both;
		animation-delay: calc(var(--i) * 35ms + 150ms);
	}
	/* Sırt boyları kitaplık gibi değişsin. */
	.spn:nth-child(3n + 2) {
		height: 86%;
	}
	.spn:nth-child(3n) {
		height: 93%;
	}
	.spn span {
		writing-mode: vertical-rl;
		transform: rotate(180deg);
		max-height: calc(100% - 10px);
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: var(--fs-12);
		font-weight: 600;
		color: var(--bg);
	}
	.shp {
		height: 6px;
		background: var(--border);
	}
	.shem {
		margin: auto;
		font-size: var(--fs-12);
		font-style: italic;
		color: var(--muted);
	}
	.none {
		grid-column: 1 / -1;
		padding: 24px;
		border: 1px dashed var(--border);
		border-radius: var(--r-sm);
		color: var(--muted);
		text-align: center;
	}
	.empty {
		margin-top: 32px;
		padding: 24px;
		border: 1px dashed var(--border);
		border-radius: var(--r-lg);
		text-align: center;
	}
	.empty h2 {
		font-size: var(--fs-22);
		margin-bottom: 6px;
	}
	.empty p {
		color: var(--muted);
		margin: 0 0 16px;
	}
	.btn {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: var(--tap);
		padding: 0 18px;
		border-radius: var(--r-sm);
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 600;
		text-decoration: none;
	}
	.new {
		width: min(420px, calc(100vw - 32px));
		padding: 20px;
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		background: var(--bg);
		color: var(--text);
	}
	.new::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	.new h2 {
		font-size: var(--fs-22);
		margin-bottom: 12px;
	}
	.new label {
		display: block;
		font-size: var(--fs-14);
		color: var(--muted);
		margin-bottom: 6px;
	}
	.new input {
		width: 100%;
		min-height: 48px;
		padding: 0 12px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--surface);
		font-size: var(--fs-16);
	}
	.actions {
		display: flex;
		gap: 10px;
		margin-top: 16px;
	}
	.actions button {
		flex: 1;
		min-height: var(--tap);
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: none;
		font-weight: 600;
		cursor: pointer;
	}
	.actions .primary {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--on-accent);
	}
	.err {
		margin: 6px 0 0;
		font-size: var(--fs-14);
		color: var(--st-no);
	}
</style>
