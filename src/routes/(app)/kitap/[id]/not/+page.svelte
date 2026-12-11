<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { preloadDetail } from '#lib/ui/preload-detail.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { NoteFormData } from '#lib/ui/NoteForm.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { bookById, library } from '#lib/books/store.svelte.ts';
	import { startNotePhotoUploads } from '#lib/notes/photo-uploads.svelte.ts';

	// Yazma modülü form açılınca yüklenir: bağlantı kaydetmeden önce koparsa da kayıt çalışsın.
	onMount(() => {
		void import('firebase/firestore').catch(() => {});
		// Kaydedince açılacak sayfanın kodu şimdi insin: bağlantı koparsa da açılabilsin.
		preloadDetail();
	});

	const id = $derived(page.params.id ?? '');
	const book = $derived.by(() => {
		const b = bookById(id);
		return b && !b.deletedAt ? b : undefined;
	});

	async function save(d: NoteFormData) {
		const uid = session.user?.uid;
		if (!uid) return;
		const store = await import('#lib/notes/store.svelte.ts');
		const noteId = await store.newNoteId(uid);
		// Beklenmez: çevrimdışıyken yazma kuyruğa girer, not yerelde hemen görünür.
		store.createNote(uid, noteId, { bookId: id, text: d.text, page: d.page }).catch((e) => {
			console.warn('Not kaydedilemedi.', e);
			showToast({ message: t('Not kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
		});
		startNotePhotoUploads(uid, noteId, d.files);
		await goto(resolve('/(app)/kitap/[id]', { id }), { replaceState: true });
	}
</script>

<svelte:head><title>{t('Not ekle')} · {book?.title ?? t('Kitap')} · Kitaplığım</title></svelte:head>

<div class="dh">
	<a class="ib" href={resolve('/(app)/kitap/[id]', { id })} aria-label={t('Vazgeç')}><Icon name="back" /></a>
</div>

{#if book}
	<h1>{t('Not ekle')}</h1>
	<p class="bk">{book.title}</p>
	{#await import('#lib/ui/NoteForm.svelte') then { default: NoteForm }}
		<NoteForm pageCount={book.pageCount} onsubmit={save} />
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
		margin: 0 0 4px;
	}
	.bk {
		color: var(--muted);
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
