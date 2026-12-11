<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import { showToast } from './toast.svelte.ts';
	import { daysSince, isOverdue, type Loan } from '#lib/loans/logic.ts';
	import { formatDay } from '#lib/books/dates.ts';

	let {
		loan,
		title,
		person,
		uid,
		now
	}: { loan: Loan; title: string | null; person?: string; uid: string; now: Date } = $props();

	const days = $derived(daysSince(loan.lentAt, now));

	function giveBack() {
		import('#lib/loans/store.svelte.ts')
			.then((m) => m.returnLoan(uid, loan.id, new Date()))
			.catch((e) => {
				console.warn('İade kaydedilemedi.', e);
				showToast({ message: t('Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
			});
	}
</script>

<li class="row">
	<div class="tx">
		{#if title !== null}
			<a href={resolve('/(app)/kitap/[id]', { id: loan.bookId })}>{title}</a>
		{:else}
			<span>{t('Silinmiş kitap')}</span>
		{/if}
		<p class="m">
			{#if loan.direction === 'in' && loan.returnedAt}{t('Aldın ·')}
			{/if}{#if person}{person} ·
			{/if}{#if loan.returnedAt}{formatDay(loan.lentAt, now)} – {formatDay(
					loan.returnedAt,
					now
				)}{:else}{days === 0
					? loan.direction === 'in'
						? t('bugün aldın')
						: t('bugün verildi')
					: t('{n} gündür', { n: days })}{#if loan.dueAt}
					· {t('İade: {date}', { date: formatDay(loan.dueAt, now) })}{/if}{/if}
			{#if isOverdue(loan, now)}<span class="late">{t('Gecikti')}</span>{/if}
		</p>
	</div>
	{#if !loan.returnedAt}
		<button type="button" class="back" onclick={giveBack}>
			{loan.direction === 'in' ? t('Geri verdim') : t('Geri geldi')}
		</button>
	{/if}
</li>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 10px 0;
		border-bottom: 1px solid var(--border);
	}
	.tx {
		flex: 1;
		min-width: 0;
	}
	a,
	span:first-child {
		display: inline-flex;
		align-items: center;
		min-height: var(--tap);
		font-weight: 600;
		color: var(--text);
	}
	.m {
		margin: 0;
		font-size: var(--fs-14);
		color: var(--muted);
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
	.back {
		flex: none;
		min-height: var(--tap);
		padding: 0 14px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: var(--surface);
		color: var(--text);
		font: 600 var(--fs-14) var(--font-body);
		cursor: pointer;
	}
</style>
