<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Icon from '#lib/ui/Icon.svelte';
	import LoanRow from '#lib/ui/LoanRow.svelte';
	import { session } from '#lib/auth/session.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { loans } from '#lib/loans/store.svelte.ts';
	import { loansOfPerson } from '#lib/loans/logic.ts';

	const now = new Date();
	const id = $derived(page.params.id ?? '');
	const uid = $derived(session.user?.uid ?? '');
	const person = $derived(loans.people.find((p) => p.id === id));
	const titles = $derived(new Map(library.books.map((b) => [b.id, b.title])));
	const all = $derived(loansOfPerson(loans.list, id));
	const holding = $derived(all.filter((l) => !l.returnedAt && l.direction === 'out'));
	const mine = $derived(all.filter((l) => !l.returnedAt && l.direction === 'in'));
	const past = $derived(all.filter((l) => l.returnedAt));
</script>

<svelte:head><title>{person?.name ?? t('Kişi')} · {t('Ödünç')} · Kitaplığım</title></svelte:head>

<div class="dh">
	<a class="ib" href={resolve('/(app)/odunc')} aria-label={t('Geri')}><Icon name="back" /></a>
</div>

{#if person}
	<h1>{person.name}</h1>
	<section aria-labelledby="hold-h">
		<h2 id="hold-h">{t('Şu an elinde')}</h2>
		{#if holding.length}
			<ul aria-label={t('Şu an elinde')}>
				{#each holding as l (l.id)}
					<LoanRow loan={l} title={titles.get(l.bookId) ?? null} {uid} {now} />
				{/each}
			</ul>
		{:else}
			<p class="muted">{t('Şu an elinde kitabın yok.')}</p>
		{/if}
	</section>
	{#if mine.length}
		<section aria-labelledby="mine-h">
			<h2 id="mine-h">{t('Ondan aldıkların')}</h2>
			<ul aria-label={t('Ondan aldıkların')}>
				{#each mine as l (l.id)}
					<LoanRow loan={l} title={titles.get(l.bookId) ?? null} {uid} {now} />
				{/each}
			</ul>
		</section>
	{/if}
	{#if past.length}
		<section aria-labelledby="past-h">
			<h2 id="past-h">{t('Geçmiş')}</h2>
			<ul aria-label={t('Geçmiş')}>
				{#each past as l (l.id)}
					<LoanRow loan={l} title={titles.get(l.bookId) ?? null} {uid} {now} />
				{/each}
			</ul>
		</section>
	{/if}
{:else if loans.loaded}
	<section class="nf">
		<h1>{t('Bu kişi bulunamadı')}</h1>
		<a href={resolve('/(app)/odunc')}>{t('Ödünç sayfasına dön')}</a>
	</section>
{/if}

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
		margin: 0 0 10px;
	}
	h2 {
		font: 600 var(--fs-12) var(--font-body);
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
		margin: 20px 0 4px;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.muted {
		color: var(--muted);
		font-size: var(--fs-14);
	}
	.nf a {
		display: inline-flex;
		align-items: center;
		min-height: var(--tap);
		color: var(--accent);
		font-weight: 600;
	}
</style>
