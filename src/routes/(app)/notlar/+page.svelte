<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import Icon from '#lib/ui/Icon.svelte';
	import { library } from '#lib/books/store.svelte.ts';
	import { notes } from '#lib/notes/store.svelte.ts';
	import { searchNotes } from '#lib/notes/logic.ts';

	let query = $state('');
	const results = $derived(searchNotes(notes.list, library.books, query));
	const hasAny = $derived(searchNotes(notes.list, library.books, '').length > 0);
</script>

<svelte:head><title>{t('Notlar · Kitaplığım')}</title></svelte:head>

<h1>{t('Notlar')}</h1>

<label class="search">
	<Icon name="search" size={20} />
	<input
		type="search"
		placeholder={t('Notlarda ara')}
		aria-label={t('Notlarda ara')}
		autocomplete="off"
		spellcheck="false"
		bind:value={query}
	/>
</label>

{#if notes.loaded && library.loaded}
	{#if !hasAny}
		<p class="none">{t('Henüz not yok. Bir kitabın sayfasından not ekleyebilirsin.')}</p>
	{:else if results.length === 0}
		<p class="none">{t('Aramana uyan not yok.')}</p>
	{/if}
{/if}
<ul class="res" aria-label={t('Not sonuçları')}>
	{#each results as { note, book } (note.id)}
		<li>
			<a href={resolve('/(app)/kitap/[id]', { id: book.id })}>
				<span class="bt">
					{book.title}{#if note.page !== null}<span class="pg"> · s. {note.page}</span>{/if}
				</span>
				{#if note.text}<span class="tx">{note.text}</span>{/if}
				{#if note.photoUrls.length}<span class="ph">
						{t('{n} fotoğraf', { n: note.photoUrls.length })}
					</span>{/if}
			</a>
		</li>
	{/each}
</ul>

<style>
	h1 {
		font-size: var(--fs-28);
		margin: 0 0 14px;
	}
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
		margin-bottom: 8px;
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
	.none {
		color: var(--muted);
		text-align: center;
		margin: 24px 0;
	}
	.res {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.res li {
		border-bottom: 1px solid var(--border);
		animation: rowIn 0.45s var(--e) both;
	}
	.res a {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 12px 0;
		min-height: var(--tap);
		color: inherit;
		text-decoration: none;
	}
	.bt {
		font-weight: 600;
	}
	.pg {
		color: var(--accent);
		font-weight: 600;
		font-size: var(--fs-14);
	}
	.tx {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
		white-space: pre-line;
		font-size: var(--fs-14);
		line-height: 1.5;
	}
	.ph {
		font-size: var(--fs-12);
		color: var(--muted);
	}
</style>
