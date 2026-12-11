<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import TextField from './TextField.svelte';
	import Button from './Button.svelte';
	import Cover from './Cover.svelte';
	import { CatalogUnreachableError, searchCatalog, type CatalogHit } from '#lib/catalog/lookup.ts';
	import { isValidIsbn, toIsbn13 } from '#lib/catalog/isbn.ts';

	let {
		onpick,
		onmissing
	}: {
		/** Bir sonuç seçildi (ISBN aramasında tek sonuç kendiliğinden seçilir). */
		onpick: (hit: CatalogHit) => void;
		/** ISBN katalogda yok ya da kataloğa ulaşılamadı: form en azından ISBN ile açılsın. */
		onmissing?: (isbn: string) => void;
	} = $props();

	let query = $state('');
	let hits = $state<CatalogHit[]>([]);
	let message = $state('');
	let busy = $state(false);
	let online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);
	let seq = 0;

	/** Dışarıdan da çağrılır (barkod, ?isbn=). */
	export async function search(q: string) {
		query = q;
		const text = q.trim();
		if (!text) return;
		const isbn = isValidIsbn(text) ? (toIsbn13(text) ?? '') : '';
		const my = ++seq;
		busy = true;
		message = '';
		hits = [];
		try {
			const res = await searchCatalog(text);
			if (my !== seq) return;
			if (!res.length) {
				message = t('Katalogda bulunamadı. Bilgileri elle yazabilirsin.');
				if (isbn) onmissing?.(isbn);
			} else if (isbn && res.length === 1) {
				onpick(res[0]);
			} else {
				hits = res;
			}
		} catch (e) {
			if (my !== seq) return;
			if (!(e instanceof CatalogUnreachableError)) console.warn('Katalog araması başarısız.', e);
			message = t('Kataloğa ulaşılamadı. Bilgileri elle yazabilirsin.');
			if (isbn) onmissing?.(isbn);
		} finally {
			if (my === seq) busy = false;
		}
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		void search(query);
	}

	function pick(hit: CatalogHit) {
		hits = [];
		onpick(hit);
	}
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<form class="cs" role="search" onsubmit={submit} novalidate>
	<TextField
		id="f-catalog"
		label={t('ISBN, başlık veya yazar')}
		bind:value={query}
		autocomplete="off"
		enterkeyhint="search"
	/>
	<Button type="submit" variant="primary" {busy} disabled={!online}>{t('Ara')}</Button>
</form>
{#if !online}
	<p class="msg">{t('Katalogda aramak için internet gerekiyor.')}</p>
{:else if message}
	<p class="msg" role="status">{message}</p>
{/if}

{#if hits.length}
	<ul class="hits" aria-label={t('Katalog sonuçları')}>
		{#each hits as h, i (i)}
			<li>
				<button
					type="button"
					class="hit"
					aria-label={t('{title} seç', { title: h.title })}
					onclick={() => pick(h)}
				>
					<Cover
						book={{ title: h.title, coverThumbUrl: '', coverFullUrl: '', coverUrlExternal: h.coverUrl }}
					/>
					<span class="ht">
						<span class="t">{h.title}</span>
						<span class="d">{[h.authors.join(', '), h.publisher].filter(Boolean).join(' · ')}</span>
					</span>
				</button>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.cs {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 8px;
		align-items: end;
	}
	.cs :global(.fld) {
		margin: 0;
	}
	.msg {
		margin: 8px 0 0;
		color: var(--muted);
	}
	.hits {
		list-style: none;
		margin: 8px 0 0;
		padding: 0;
	}
	.hit {
		width: 100%;
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 8px 0;
		border: 0;
		border-bottom: 1px solid var(--border);
		background: none;
		color: var(--text);
		text-align: left;
		font: inherit;
		cursor: pointer;
		min-height: var(--tap);
	}
	.ht {
		min-width: 0;
		display: grid;
		gap: 2px;
	}
	.t {
		font-weight: 600;
	}
	.d {
		font-size: var(--fs-14);
		color: var(--muted);
	}
</style>
