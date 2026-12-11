<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import LoanRow from '#lib/ui/LoanRow.svelte';
	import { session } from '#lib/auth/session.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { loans } from '#lib/loans/store.svelte.ts';
	import { isOverdue } from '#lib/loans/logic.ts';

	const now = new Date();
	const uid = $derived(session.user?.uid ?? '');
	const titles = $derived(new Map(library.books.map((b) => [b.id, b.title])));
	const names = $derived(new Map(loans.people.map((p) => [p.id, p.name])));
	const active = $derived(
		loans.list
			.filter((l) => !l.returnedAt)
			.sort(
				(a, b) =>
					Number(isOverdue(b, now)) - Number(isOverdue(a, now)) || a.lentAt.getTime() - b.lentAt.getTime()
			)
	);
	const lentOut = $derived(active.filter((l) => l.direction === 'out'));
	const borrowed = $derived(active.filter((l) => l.direction === 'in'));
	const history = $derived(
		loans.list
			.filter((l) => l.returnedAt)
			.sort((a, b) => b.returnedAt!.getTime() - a.returnedAt!.getTime())
			.slice(0, 20)
	);
	const people = $derived(
		loans.people
			.map((p) => ({
				...p,
				holding: lentOut.filter((l) => l.personId === p.id).length,
				mine: borrowed.filter((l) => l.personId === p.id).length
			}))
			.sort((a, b) => b.holding - a.holding || a.name.localeCompare(b.name, 'tr'))
	);
</script>

<svelte:head><title>{t('Ödünç · Kitaplığım')}</title></svelte:head>

<h1>{t('Ödünç')}</h1>

{#if loans.loaded && loans.list.length === 0}
	<p class="none">
		{t('Henüz ödünç kaydın yok. Bir kitabın sayfasından "Ödünç ver" ya da "Ödünç al" ile başlayabilirsin.')}
	</p>
{:else}
	<section aria-labelledby="act-h">
		<h2 id="act-h">{t('Ödünçteki kitaplar')}</h2>
		{#if lentOut.length}
			<ul aria-label={t('Ödünçteki kitaplar')}>
				{#each lentOut as l (l.id)}
					<LoanRow loan={l} title={titles.get(l.bookId) ?? null} person={names.get(l.personId)} {uid} {now} />
				{/each}
			</ul>
		{:else if loans.loaded}
			<p class="muted">{t('Şu an ödünçte kitap yok.')}</p>
		{/if}
	</section>

	{#if borrowed.length}
		<section aria-labelledby="bor-h">
			<h2 id="bor-h">{t('Ödünç aldıkların')}</h2>
			<ul aria-label={t('Ödünç aldıkların')}>
				{#each borrowed as l (l.id)}
					<LoanRow loan={l} title={titles.get(l.bookId) ?? null} person={names.get(l.personId)} {uid} {now} />
				{/each}
			</ul>
		</section>
	{/if}

	{#if people.length}
		<section aria-labelledby="ppl-h">
			<h2 id="ppl-h">{t('Kişiler')}</h2>
			<ul class="ppl" aria-label={t('Kişiler')}>
				{#each people as p (p.id)}
					<li>
						<a href={resolve('/(app)/odunc/kisi/[id]', { id: p.id })}>
							<span>{p.name}</span>
							<span class="muted">
								{p.holding
									? `${p.holding} kitap elinde`
									: p.mine
										? t('{n} kitabı sende', { n: p.mine })
										: t('Elinde kitap yok')}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if history.length}
		<section aria-labelledby="his-h">
			<h2 id="his-h">{t('Geçmiş')}</h2>
			<ul aria-label={t('Geçmiş')}>
				{#each history as l (l.id)}
					<LoanRow loan={l} title={titles.get(l.bookId) ?? null} person={names.get(l.personId)} {uid} {now} />
				{/each}
			</ul>
		</section>
	{/if}
{/if}

<style>
	h1 {
		font-size: var(--fs-28);
		margin: 0 0 14px;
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
	section {
		animation: in 0.5s var(--e) both;
	}
	.muted {
		color: var(--muted);
		font-size: var(--fs-14);
	}
	.none {
		color: var(--muted);
		text-align: center;
		margin: 24px 0;
	}
	.ppl li {
		border-bottom: 1px solid var(--border);
	}
	.ppl a {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		min-height: var(--tap);
		padding: 8px 0;
		color: var(--text);
		text-decoration: none;
		font-weight: 600;
	}
	.ppl .muted {
		font-weight: 400;
	}
</style>
