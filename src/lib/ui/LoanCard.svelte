<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';
	import { showToast } from './toast.svelte.ts';
	import { loans } from '#lib/loans/store.svelte.ts';
	import { daysSince, isOverdue, loansOfBook } from '#lib/loans/logic.ts';
	import { formatDay } from '#lib/books/dates.ts';

	let { bookId, uid }: { bookId: string; uid: string } = $props();

	const now = new Date();
	const names = $derived(new Map(loans.people.map((p) => [p.id, p.name])));
	const all = $derived(loansOfBook(loans.list, bookId));
	const active = $derived(all.find((l) => !l.returnedAt) ?? null);
	const past = $derived(all.filter((l) => l.returnedAt));

	function giveBack() {
		const l = active;
		if (!l) return;
		import('#lib/loans/store.svelte.ts')
			.then((m) => m.returnLoan(uid, l.id, new Date()))
			.catch((e) => {
				console.warn('İade kaydedilemedi.', e);
				showToast({ message: t('Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
			});
	}
</script>

<section class="card" aria-labelledby="loan-h">
	<h2 id="loan-h" class="lbl">{t('Ödünç')}</h2>
	{#if active}
		{@const days = daysSince(active.lentAt, now)}
		{@const borrowed = active.direction === 'in'}
		<p class="who">
			{borrowed ? t('Ödünç aldın') : t('Ödünçte')}: {names.get(active.personId) ?? '…'}
			<span class="muted">
				· {days === 0 ? (borrowed ? t('bugün aldın') : t('bugün verildi')) : t('{n} gündür', { n: days })}
			</span>
			{#if isOverdue(active, now)}<span class="late">{t('Gecikti')}</span>{/if}
		</p>
		{#if active.dueAt}<p class="muted">
				{t('İade: {date}', { date: formatDay(active.dueAt, new Date(0)) })}
			</p>{/if}
		{#if active.note}<p class="muted">{active.note}</p>{/if}
		<button type="button" class="back" onclick={giveBack}>
			{borrowed ? t('Geri verdim') : t('Geri geldi')}
		</button>
	{:else}
		<div class="adds">
			<a class="add" href={resolve('/(app)/kitap/[id]/odunc', { id: bookId })}>
				<Icon name="user" size={18} />{t('Ödünç ver')}
			</a>
			<a class="add" href="{resolve('/(app)/kitap/[id]/odunc', { id: bookId })}?tur=al">
				<Icon name="swap" size={18} />{t('Ödünç al')}
			</a>
		</div>
	{/if}
	{#if past.length}
		<ul class="hist" aria-label={t('Ödünç geçmişi')}>
			{#each past as l (l.id)}
				<li>
					{names.get(l.personId) ?? t('Bilinmeyen kişi')}{l.direction === 'in' ? t(' (aldın)') : ''} · {formatDay(
						l.lentAt,
						now
					)} – {formatDay(l.returnedAt!, now)}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.card {
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		padding: 14px;
		margin: 14px 0;
		animation: in 0.55s var(--e) 0.25s both;
	}
	.lbl {
		font: 600 var(--fs-12) var(--font-body);
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
		margin: 0 0 6px;
	}
	.who {
		margin: 0 0 4px;
		font-weight: 600;
	}
	.muted {
		color: var(--muted);
		font-weight: 400;
		margin: 0 0 4px;
	}
	.late {
		display: inline-block;
		margin-left: 6px;
		padding: 1px 8px;
		border-radius: 99px;
		background: var(--warn-bg);
		color: var(--text);
		font: 600 var(--fs-12) var(--font-body);
	}
	.back,
	.add {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: var(--tap);
		font: 600 var(--fs-14) var(--font-body);
	}
	.back {
		margin-top: 6px;
		padding: 0 16px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--surface);
		color: var(--text);
		cursor: pointer;
	}
	.add {
		color: var(--accent);
	}
	.adds {
		display: flex;
		justify-content: center;
		gap: 24px;
	}
	.hist {
		list-style: none;
		margin: 10px 0 0;
		padding: 8px 0 0;
		border-top: 1px solid var(--border);
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.hist li {
		padding: 2px 0;
	}
</style>
