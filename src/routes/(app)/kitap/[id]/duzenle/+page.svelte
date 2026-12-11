<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { preloadDetail } from '#lib/ui/preload-detail.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Icon from '#lib/ui/Icon.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { bookById, library } from '#lib/books/store.svelte.ts';
	import { diffInput, toInput } from '#lib/books/form.ts';
	import type { BookInput } from '#lib/books/model.ts';
	import { startCoverUpload } from '#lib/books/cover-uploads.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import { onMount } from 'svelte';

	// Yazma modülü form açılınca yüklenir: bağlantı kaydetmeden önce koparsa da kayıt çalışsın.
	onMount(() => {
		void import('#lib/books/write.ts').catch(() => {});
		preloadDetail();
	});

	const id = $derived(page.params.id ?? '');
	const book = $derived.by(() => {
		const b = bookById(id);
		return b && !b.deletedAt ? b : undefined;
	});
	// Form açıldığı andaki hâliyle başlar; fark bu hâle göre alınır.
	let initial = $state<BookInput | null>(null);
	$effect.pre(() => {
		if (book && !initial) initial = toInput(book);
	});

	async function save(data: BookInput, coverFile: File | null) {
		const uid = session.user?.uid;
		if (!uid || !initial) return;
		const patch = diffInput(initial, data);
		if (Object.keys(patch).length) {
			const w = await import('#lib/books/write.ts');
			w.updateBook(uid, id, patch).catch((e) => {
				console.warn('Kitap kaydedilemedi.', e);
				showToast({ message: t('Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
			});
		}
		if (coverFile) startCoverUpload(uid, id, coverFile);
		await goto(resolve('/(app)/kitap/[id]', { id }), { replaceState: true });
	}
</script>

<svelte:head><title>{t('Düzenle')} · {book?.title ?? t('Kitap')} · Kitaplığım</title></svelte:head>

<div class="dh">
	<a class="ib" href={resolve('/(app)/kitap/[id]', { id })} aria-label={t('Vazgeç')}><Icon name="back" /></a>
</div>

{#if initial}
	<h1>{t('Kitabı düzenle')}</h1>
	{#await import('#lib/ui/BookForm.svelte') then { default: BookForm }}
		<BookForm {initial} added={book?.createdAt} shelves={shelves.list} onsubmit={save} />
	{:catch}
		<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
	{/await}
{:else if library.loaded}
	<section class="nf">
		<h1>{t('Bu kitap bulunamadı')}</h1>
		<a href={resolve('/(app)/kutuphane')}>{t('Kitaplara dön')}</a>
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
		margin: 0 0 16px;
	}
	.nf a {
		display: inline-flex;
		align-items: center;
		min-height: var(--tap);
		color: var(--accent);
		font-weight: 600;
	}
</style>
