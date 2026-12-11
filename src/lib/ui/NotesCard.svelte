<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import Icon from './Icon.svelte';
	import { notes } from '#lib/notes/store.svelte.ts';
	import { sortNotes } from '#lib/notes/logic.ts';
	import { notePhotoUploads } from '#lib/notes/photo-uploads.svelte.ts';

	let { bookId }: { bookId: string } = $props();

	const list = $derived(sortNotes(notes.list.filter((n) => n.bookId === bookId)));
</script>

<section class="card" aria-labelledby="notes-h">
	<div class="hd">
		<h2 id="notes-h" class="lbl">{t('Notlar')}</h2>
		<a class="add" href={resolve('/(app)/kitap/[id]/not', { id: bookId })}>
			<Icon name="plus" size={18} />{t('Not ekle')}
		</a>
	</div>
	{#if list.length}
		<ul class="notes" aria-label={t('Notlar')}>
			{#each list as n (n.id)}
				<li>
					<a href={resolve('/(app)/kitap/[id]/not/[noteId]', { id: bookId, noteId: n.id })}>
						{#if n.page !== null}<span class="pg">{t('s.')} {n.page}</span>{/if}
						{#if n.text}<span class="tx">{n.text}</span>{:else}<span class="tx muted">
								{t('Fotoğraflı not')}
							</span>{/if}
					</a>
					{#if n.photoUrls.length}
						<div class="ph">
							{#each n.photoUrls as url, i (url)}
								<!-- Fotoğraf yeni sekmede tam boyutuyla açılır (sayfa okunabilsin). -->
								<!-- eslint-disable svelte/no-navigation-without-resolve -->
								<a
									href={url}
									target="_blank"
									rel="noopener"
									aria-label={t('Not fotoğrafı {i}, büyük aç', { i: i + 1 })}
								>
									<img src={url} alt="" loading="lazy" />
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							{/each}
						</div>
					{/if}
					{#if notePhotoUploads.ids.includes(n.id)}<p class="up" role="status">
							{t('Fotoğraf yükleniyor…')}
						</p>{/if}
				</li>
			{/each}
		</ul>
	{:else if notes.loaded}
		<p class="muted">{t('Henüz not yok.')}</p>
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
	.hd {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.lbl {
		font: 600 var(--fs-12) var(--font-body);
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--muted);
		margin: 0;
	}
	.add {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-height: var(--tap);
		color: var(--accent);
		font-weight: 600;
		font-size: var(--fs-14);
	}
	.muted {
		color: var(--muted);
		margin: 0;
	}
	.notes {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.notes li {
		border-top: 1px solid var(--border);
		padding: 8px 0;
	}
	.notes li:first-child {
		border-top: 0;
	}
	.notes a {
		display: flex;
		gap: 10px;
		align-items: baseline;
		min-height: var(--tap);
		color: inherit;
		text-decoration: none;
	}
	.pg {
		flex: none;
		font: 600 var(--fs-12) var(--font-body);
		color: var(--accent);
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
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		margin-top: 6px;
	}
	.ph img {
		width: 56px;
		height: 56px;
		object-fit: cover;
		border-radius: var(--r-sm);
	}
	.up {
		margin: 4px 0 0;
		font-size: var(--fs-12);
		color: var(--muted);
	}
</style>
