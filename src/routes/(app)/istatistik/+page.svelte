<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/ui/Icon.svelte';
	import { countUp } from '#lib/ui/motion.ts';
	import { lastTab } from '#lib/ui/last-tab.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { libraryStats } from '#lib/books/stats.ts';
	import { loans } from '#lib/loans/store.svelte.ts';
	import { notes } from '#lib/notes/store.svelte.ts';

	const s = $derived(
		libraryStats(library.books, loans.list, new Set(notes.list.map((n) => n.bookId)), new Date())
	);
	const max = $derived(Math.max(1, ...s.months.map((m) => m.count)));
	const backRoute = $derived(lastTab.path === '/' ? ('/(app)' as const) : ('/(app)/kutuphane' as const));
</script>

<svelte:head><title>İstatistikler · Kitaplığım</title></svelte:head>

<a class="ib" href={resolve(backRoute)} aria-label="Geri"><Icon name="back" /></a>
<h1>İstatistiklerin</h1>

<dl class="strip">
	{#each [['Toplam kitap', s.total, ''], ['Okunan', s.read, ''], ['Okunma oranı', s.readPercent, '%'], ['Şu an okunan', s.reading, '']] as [label, n, unit] (label)}
		<div>
			<dt>{label}</dt>
			<dd>{unit}<span use:countUp={Number(n)}>{n}</span></dd>
		</div>
	{/each}
</dl>

<h2>Son 6 ay eklenenler</h2>
<ul class="bars" aria-label="Son 6 ay eklenenler">
	{#each s.months as m, i (i)}
		<li aria-label="{m.label}: {m.count} kitap">
			<span class="bv" style:height="{Math.max(4, (m.count / max) * 64)}px"></span>
			<span aria-hidden="true">{m.label}</span>
		</li>
	{/each}
</ul>

<h2>Ödünç özeti</h2>
<ul class="rows">
	<li>
		<span>Şu an ödünçte<small>{s.lentOut} verilen · {s.borrowed} alınan</small></span><b>
			{s.lentOut + s.borrowed}
		</b>
	</li>
	<li>
		<span>Geçmiş ödünçler<small>{s.pastOut} verilen · {s.pastIn} alınan</small></span><b>
			{s.pastOut + s.pastIn}
		</b>
	</li>
</ul>

<h2>Ekleme</h2>
<ul class="rows">
	<li><span>Bu yıl eklenen</span><b>{s.addedThisYear}</b></li>
	<li><span>Bu ay eklenen</span><b>{s.addedThisMonth}</b></li>
	<li><span>Notlu kitaplar</span><b>{s.withNotes}</b></li>
</ul>

<style>
	.ib {
		width: var(--tap);
		height: var(--tap);
		display: grid;
		place-content: center;
		color: var(--text);
	}
	h1 {
		font-size: var(--fs-28);
		margin: 0 0 14px;
	}
	h2 {
		font: 600 var(--fs-14) var(--font-body);
		color: var(--muted);
		margin: 22px 0 8px;
	}
	.strip {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1px;
		margin: 0;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--border);
		overflow: hidden;
	}
	.strip div {
		display: flex;
		flex-direction: column-reverse;
		padding: 14px 12px;
		background: var(--bg);
	}
	dt {
		font-size: var(--fs-12);
		color: var(--muted);
	}
	dd {
		margin: 0;
		font: 600 var(--fs-28) var(--font-head);
		font-variant-numeric: tabular-nums;
	}
	.bars {
		display: flex;
		align-items: flex-end;
		gap: 10px;
		height: 96px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.bars li {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 6px;
		font-size: var(--fs-12);
		color: var(--muted);
	}
	.bv {
		width: 100%;
		max-width: 28px;
		border-radius: 4px 4px 0 0;
		background: var(--accent);
		transform-origin: bottom;
		animation: grow 0.6s var(--e) both;
	}
	@keyframes grow {
		from {
			transform: scaleY(0);
		}
	}
	.rows {
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--border);
	}
	.rows li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		min-height: var(--tap);
		padding: 10px 0;
		border-bottom: 1px solid var(--border);
	}
	.rows span {
		display: flex;
		flex-direction: column;
	}
	small {
		font-size: var(--fs-12);
		color: var(--muted);
	}
</style>
