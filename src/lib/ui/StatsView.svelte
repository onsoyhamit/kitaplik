<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	// İstatistik içeriği; sayfa açılınca indirilir.
	import { countUp } from './motion.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { libraryStats } from '#lib/books/stats.ts';
	import { loans } from '#lib/loans/store.svelte.ts';
	import { notes } from '#lib/notes/store.svelte.ts';

	const s = $derived(
		libraryStats(library.books, loans.list, new Set(notes.list.map((n) => n.bookId)), new Date())
	);
	const max = $derived(Math.max(1, ...s.months.map((m) => m.count)));
</script>

<dl class="strip">
	{#each [[t('Toplam kitap'), s.total, ''], [t('Okunan'), s.read, ''], [t('Okunma oranı'), s.readPercent, '%'], [t('Şu an okunan'), s.reading, '']] as [label, n, unit] (label)}
		<div>
			<dt>{label}</dt>
			<dd>{unit}<span use:countUp={Number(n)}>{n}</span></dd>
		</div>
	{/each}
</dl>

<h2>{t('Son 6 ay eklenenler')}</h2>
<ul class="bars" aria-label={t('Son 6 ay eklenenler')}>
	{#each s.months as m, i (i)}
		<li aria-label="{m.label}: {t('{n} kitap', { n: m.count })}">
			<span class="bv" style:height="{Math.max(4, (m.count / max) * 64)}px"></span>
			<span aria-hidden="true">{m.label}</span>
		</li>
	{/each}
</ul>

<h2>{t('Ödünç özeti')}</h2>
<ul class="rows">
	<li>
		<span>
			{t('Şu an ödünçte')}<small>
				{t('{given} verilen · {taken} alınan', { given: s.lentOut, taken: s.borrowed })}
			</small>
		</span><b>
			{s.lentOut + s.borrowed}
		</b>
	</li>
	<li>
		<span>
			{t('Geçmiş ödünçler')}<small>
				{t('{given} verilen · {taken} alınan', { given: s.pastOut, taken: s.pastIn })}
			</small>
		</span><b>
			{s.pastOut + s.pastIn}
		</b>
	</li>
</ul>

<h2>{t('Ekleme')}</h2>
<ul class="rows">
	<li><span>{t('Bu yıl eklenen')}</span><b>{s.addedThisYear}</b></li>
	<li><span>{t('Bu ay eklenen')}</span><b>{s.addedThisMonth}</b></li>
	<li><span>{t('Notlu kitaplar')}</span><b>{s.withNotes}</b></li>
</ul>

<style>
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
