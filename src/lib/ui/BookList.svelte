<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	// Kitap listesi: telefonda ana sayfa, masaüstünde (≥ 1024 px) kitaplık bölümünün sol sütunu.
	import { resolve } from '$app/paths';
	import Masthead from '#lib/ui/Masthead.svelte';
	import BookRow from '#lib/ui/BookRow.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { session } from '#lib/auth/session.svelte.ts';
	import { profile } from '#lib/data/profile-store.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import { filterBooks, foldTr, sortBooks, statusCounts, type SortKey } from '#lib/books/model.ts';
	import { notes } from '#lib/notes/store.svelte.ts';
	import { readListView, writeListView, type ListView } from '#lib/books/list-view.ts';
	import { loans } from '#lib/loans/store.svelte.ts';

	const store = typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
	let view = $state<ListView>(readListView(store));
	$effect(() => writeListView(store, $state.snapshot(view)));

	const counts = $derived(statusCounts(library.books));
	const trashCount = $derived(library.books.filter((b) => b.deletedAt).length);
	// Tam liste bir kez kurulur ve süzme varken bütünüyle gizlenir; sonuçlar ayrı, küçük bir listede çizilir.
	// (1.000 satırı tek tek gizlemek/silmek tarayıcıda yüzlerce ms'lik çizim işi doğuruyordu.)
	const all = $derived(
		sortBooks(
			library.books.filter((b) => !b.deletedAt),
			view.sort,
			view.dir
		)
	);
	// Silinmiş bir raf seçili kaldıysa süzme bırakılır.
	$effect(() => {
		if (shelves.loaded && view.shelfId && !shelves.list.some((s) => s.id === view.shelfId))
			view.shelfId = null;
	});
	/** Ödünçteki kitaplar (verilen ve alınan): kitap kimliği → satırda yazacak not. */
	const lent = $derived.by(() => {
		const names = new Map(loans.people.map((p) => [p.id, p.name]));
		return new Map(
			loans.list
				.filter((l) => !l.returnedAt)
				.map((l) => [
					l.bookId,
					`${l.direction === 'in' ? t('Ödünç alındı') : t('Ödünçte')} · ${names.get(l.personId) ?? ''}`
				])
		);
	});
	const lentCount = $derived(all.filter((b) => lent.has(b.id)).length);
	const filtering = $derived(view.query.trim() !== '' || view.status !== 'all' || view.shelfId !== null);
	/** Notu olan kitaplar: kimlik → bütün notlarının sadeleştirilmiş metni (arama için). */
	const noted = $derived.by(() => {
		// Her hesapta yeni kurulur ve sonradan değişmez: tepkisel Map gerekmez.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const texts = new Map<string, string>();
		for (const n of notes.list) texts.set(n.bookId, `${texts.get(n.bookId) ?? ''} ${foldTr(n.text)}`);
		return texts;
	});
	const notedCount = $derived(all.filter((b) => noted.has(b.id)).length);
	const results = $derived.by(() => {
		if (!filtering) return all;
		const only = view.status === 'lent' ? lent : view.status === 'notes' ? noted : null;
		const status = view.status === 'lent' || view.status === 'notes' ? 'all' : view.status;
		const r = filterBooks(all, { ...view, status }, noted);
		return only ? r.filter((b) => only.has(b.id)) : r;
	});
	// Uzun listede ilk ekran hemen çizilir, kalanı bir sonraki fırsatta (ilk satır beklemesin).
	const FIRST = 40;
	let cap = $state(FIRST);
	$effect(() => {
		if (!library.loaded || cap !== FIRST) return;
		const t = setTimeout(() => (cap = Infinity), 0);
		return () => clearTimeout(t);
	});
	const rendered = $derived(all.length > cap ? all.slice(0, cap) : all);
	const chips = $derived([
		{ value: 'all' as const, label: t('Tümü'), count: counts.all },
		{ value: 'read' as const, label: t('Okundu'), count: counts.read },
		{ value: 'reading' as const, label: t('Okuyorum'), count: counts.reading },
		{ value: 'unread' as const, label: t('Okunmadı'), count: counts.unread },
		{ value: 'notes' as const, label: t('Notlu'), count: notedCount },
		{ value: 'lent' as const, label: t('Ödünçte'), count: lentCount }
	]);
	const SORTS: { value: `${SortKey}:${1 | -1}`; label: string }[] = [
		{ value: 'added:1', label: t('Son eklenen') },
		{ value: 'added:-1', label: t('İlk eklenen') },
		{ value: 'title:1', label: t('Başlık A–Z') },
		{ value: 'title:-1', label: t('Başlık Z–A') },
		{ value: 'author:1', label: t('Yazar A–Z') },
		{ value: 'author:-1', label: t('Yazar Z–A') }
	];
	function sortBy(value: string) {
		const [key, dir] = value.split(':');
		view.sort = key as SortKey;
		view.dir = dir === '-1' ? -1 : 1;
	}
</script>

<div class="stg">
	<div style="--k:0">
		<Masthead name={profile.data?.displayName ?? session.user?.displayName} count={counts.all} />
	</div>
	{#if library.loaded && counts.all === 0}
		<section class="empty" style="--k:1" aria-labelledby="empty-h">
			<h2 id="empty-h">{t('Kitaplığın şimdilik boş')}</h2>
			<p>{t('İlk kitabını ekleyerek başla.')}</p>
			<a class="btn" href={resolve('/(app)/ekle')}><Icon name="plus" size={20} />{t('Kitap ekle')}</a>
		</section>
	{:else}
		<label class="search" style="--k:1">
			<Icon name="search" size={20} />
			<input
				type="search"
				placeholder={t('Kitap, yazar veya notlarında ara')}
				aria-label={t('Kitap, yazar veya notlarında ara')}
				autocomplete="off"
				spellcheck="false"
				bind:value={view.query}
			/>
		</label>
		<div class="filters" data-tour="filters" style="--k:2" role="group" aria-label={t('Süz')}>
			{#each chips as c (c.value)}
				<button type="button" aria-pressed={view.status === c.value} onclick={() => (view.status = c.value)}>
					<span>{c.label}</span>
					<b>{c.count}</b>
				</button>
			{/each}
		</div>
		<div class="bar" style="--k:3">
			<span class="muted">{t('{n} kitap', { n: results.length })}</span>
			<span class="tools">
				{#if shelves.list.length}
					<label class="sort">
						<Icon name="shelf" size={18} />
						<span class="sr">{t('Raf')}</span>
						<select aria-label={t('Raf')} bind:value={view.shelfId}>
							<option value={null}>{t('Bütün raflar')}</option>
							{#each shelves.list as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
						</select>
					</label>
				{/if}
				<!-- Görünen yalnız küçük simge; dokununca telefonun kendi seçim listesi açılır. -->
				<span class="order">
					<Icon name="sort" size={18} />
					<select
						aria-label={t('Sırala')}
						value={`${view.sort}:${view.dir}`}
						onchange={(e) => sortBy(e.currentTarget.value)}
					>
						{#each SORTS as s (s.value)}<option value={s.value}>{s.label}</option>{/each}
					</select>
				</span>
			</span>
		</div>
		{#if library.loaded && results.length === 0}
			<p class="none">{t('Aramana uyan kitap yok.')}</p>
		{/if}
		<ul class="list" aria-label={t('Kitaplar')} hidden={filtering}>
			{#each rendered as b, i (b.id)}<BookRow book={b} {i} loanNote={lent.get(b.id)} />{/each}
		</ul>
		{#if filtering}
			<ul class="list" aria-label={t('Kitaplar')}>
				{#each results as b (b.id)}<BookRow book={b} i={99} loanNote={lent.get(b.id)} />{/each}
			</ul>
		{/if}
	{/if}
	{#if trashCount > 0}
		<p class="trash"><a href={resolve('/(app)/cop')}>{t('Çöp kutusu ({n})', { n: trashCount })}</a></p>
	{/if}
</div>

<style>
	.search {
		min-height: var(--tap);
		border-radius: var(--r-sm);
		background: var(--surface);
		border: 1px solid var(--border);
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 0 12px;
		color: var(--muted);
	}
	.search:focus-within {
		border-color: var(--accent);
	}
	.search input {
		flex: 1;
		min-width: 0;
		min-height: var(--tap);
		border: 0;
		background: none;
		color: var(--text);
		font: var(--fs-16) var(--font-body);
		outline: none;
	}
	.search input::placeholder {
		color: var(--muted);
	}
	/* Vitrindeki sayaçlar gibi tek sıra; genişlik ada göre paylaşılır ("Okunmadı" "Notlu"dan geniş). */
	.filters {
		display: flex;
		margin: 10px 0;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		overflow: hidden;
	}
	.filters button {
		flex: 1 1 auto;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		min-height: 52px;
		padding: 6px 0;
		border: 0;
		border-right: 1px solid var(--border);
		background: none;
		color: var(--muted);
		font: 500 clamp(0.625rem, 2.8vw, 0.75rem) var(--font-body);
		cursor: pointer;
	}
	.filters button:last-child {
		border-right: 0;
	}
	.filters b {
		color: var(--text);
		font: 600 var(--fs-18) / 1.2 var(--font-head);
		font-variant-numeric: tabular-nums;
	}
	.filters button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--on-accent);
	}
	.filters button[aria-pressed='true'] b {
		color: var(--on-accent);
	}
	.filters button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -4px;
	}
	.tools {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.order {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--tap);
		height: var(--tap);
		color: var(--muted);
		border-radius: var(--r-sm);
	}
	.order:focus-within {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}
	.order select {
		position: absolute;
		inset: 0;
		width: 100%;
		opacity: 0;
		cursor: pointer;
		font-size: var(--fs-16);
	}
	.bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: var(--fs-14);
		margin: 2px 0;
	}
	.muted {
		color: var(--muted);
	}
	.sort {
		display: flex;
		align-items: center;
		gap: 4px;
		color: var(--muted);
	}
	.sort select {
		min-height: var(--tap);
		border: 0;
		background: none;
		color: var(--text);
		font: 500 var(--fs-14) var(--font-body);
		cursor: pointer;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	.list {
		margin: 0;
		padding: 0;
	}
	.trash {
		text-align: center;
		margin: 16px 0 0;
	}
	.trash a {
		display: inline-flex;
		align-items: center;
		min-height: var(--tap);
		color: var(--muted);
		font-size: var(--fs-14);
	}
	.none {
		color: var(--muted);
		text-align: center;
		margin: 24px 0;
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
</style>
