<script lang="ts">
	// Kitap listesi: telefonda ana sayfa, masaüstünde (≥ 1024 px) kitaplık bölümünün sol sütunu.
	import { resolve } from '$app/paths';
	import Masthead from '#lib/ui/Masthead.svelte';
	import BookRow from '#lib/ui/BookRow.svelte';
	import Chips from '#lib/ui/Chips.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { session } from '#lib/auth/session.svelte.ts';
	import { profile } from '#lib/data/profile-store.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import { filterBooks, sortBooks, statusCounts, type SortKey } from '#lib/books/model.ts';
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
					`${l.direction === 'in' ? 'Ödünç alındı' : 'Ödünçte'} · ${names.get(l.personId) ?? ''}`
				])
		);
	});
	const lentCount = $derived(all.filter((b) => lent.has(b.id)).length);
	const filtering = $derived(view.query.trim() !== '' || view.status !== 'all' || view.shelfId !== null);
	const results = $derived.by(() => {
		if (!filtering) return all;
		const lentOnly = view.status === 'lent';
		const r = filterBooks(all, { ...view, status: view.status === 'lent' ? 'all' : view.status });
		return lentOnly ? r.filter((b) => lent.has(b.id)) : r;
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
		{ value: 'all' as const, label: 'Tümü', count: counts.all },
		{ value: 'reading' as const, label: 'Okuyorum', count: counts.reading },
		{ value: 'unread' as const, label: 'Okunmadı', count: counts.unread },
		{ value: 'read' as const, label: 'Okundu', count: counts.read },
		...(lentCount || view.status === 'lent'
			? [{ value: 'lent' as const, label: 'Ödünçte', count: lentCount }]
			: [])
	]);
	const SORTS: { value: SortKey; label: string }[] = [
		{ value: 'added', label: 'Eklenme' },
		{ value: 'title', label: 'Başlık' },
		{ value: 'author', label: 'Yazar' }
	];
	/** Seçili düğmeye yeniden basınca yön döner (1.x). */
	function sortBy(key: SortKey) {
		if (view.sort === key) view.dir = view.dir === 1 ? -1 : 1;
		else {
			view.sort = key;
			view.dir = 1;
		}
	}
	/** Olağan sıra: eklenmede yeniden eskiye (aşağı ok), adlarda A'dan Z'ye (yukarı ok). */
	const arrow = $derived((view.sort === 'added') === (view.dir === 1) ? '↓' : '↑');
</script>

<div class="stg">
	<div style="--k:0">
		<Masthead name={profile.data?.displayName ?? session.user?.displayName} count={counts.all} />
	</div>
	{#if library.loaded && counts.all === 0}
		<section class="empty" style="--k:1" aria-labelledby="empty-h">
			<h2 id="empty-h">Kitaplığın şimdilik boş</h2>
			<p>İlk kitabını ekleyerek başla.</p>
			<a class="btn" href={resolve('/(app)/ekle')}><Icon name="plus" size={20} />Kitap ekle</a>
		</section>
	{:else}
		<label class="search" style="--k:1">
			<Icon name="search" size={20} />
			<input
				type="search"
				placeholder="Kitap, yazar veya ISBN ara"
				aria-label="Kitap, yazar veya ISBN ara"
				autocomplete="off"
				spellcheck="false"
				bind:value={view.query}
			/>
		</label>
		<div style="--k:2" data-noswipe>
			<Chips label="Okuma durumu" items={chips} value={view.status} onchange={(v) => (view.status = v)} />
		</div>
		<div class="bar" style="--k:3">
			<span class="muted">{results.length} kitap</span>
			{#if shelves.list.length}
				<label class="sort">
					<Icon name="shelf" size={18} />
					<span class="sr">Raf</span>
					<select aria-label="Raf" bind:value={view.shelfId}>
						<option value={null}>Bütün raflar</option>
						{#each shelves.list as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
					</select>
				</label>
			{/if}
		</div>
		<div class="srt" style="--k:4" role="group" aria-label="Sırala">
			{#each SORTS as s (s.value)}
				<button type="button" aria-pressed={view.sort === s.value} onclick={() => sortBy(s.value)}>
					{s.label}{#if view.sort === s.value}<span aria-hidden="true"> {arrow}</span>{/if}
				</button>
			{/each}
		</div>
		{#if library.loaded && results.length === 0}
			<p class="none">Aramana uyan kitap yok.</p>
		{/if}
		<ul class="list" aria-label="Kitaplar" hidden={filtering}>
			{#each rendered as b, i (b.id)}<BookRow book={b} {i} loanNote={lent.get(b.id)} />{/each}
		</ul>
		{#if filtering}
			<ul class="list" aria-label="Kitaplar">
				{#each results as b (b.id)}<BookRow book={b} i={99} loanNote={lent.get(b.id)} />{/each}
			</ul>
		{/if}
	{/if}
	{#if trashCount > 0}
		<p class="trash"><a href={resolve('/(app)/cop')}>Çöp kutusu ({trashCount})</a></p>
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
	.srt {
		display: flex;
		justify-content: center;
		margin-bottom: 6px;
	}
	.srt button {
		min-height: var(--tap);
		padding: 0 16px;
		border: 1px solid var(--border);
		margin-right: -1px;
		background: none;
		color: var(--muted);
		font: 500 var(--fs-14) var(--font-body);
		cursor: pointer;
	}
	.srt button[aria-pressed='true'] {
		background: var(--surface);
		color: var(--text);
		font-weight: 600;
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
