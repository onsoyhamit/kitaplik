<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ConfirmDialog from '#lib/ui/ConfirmDialog.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { NoteFormData } from '#lib/ui/NoteForm.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { bookById } from '#lib/books/store.svelte.ts';
	import { notes } from '#lib/notes/store.svelte.ts';
	import { startNotePhotoUploads } from '#lib/notes/photo-uploads.svelte.ts';
	import type { Note } from '#lib/notes/logic.ts';

	const id = $derived(page.params.id ?? '');
	const noteId = $derived(page.params.noteId ?? '');
	const book = $derived(bookById(id));
	// Form açıldığı andaki hâliyle başlar (başka cihazdan gelen değişiklik yazılanı ezmez).
	let initial = $state<Note | null>(null);
	$effect.pre(() => {
		if (!initial) initial = notes.list.find((n) => n.id === noteId) ?? null;
	});
	let confirm = $state<ReturnType<typeof ConfirmDialog>>();

	const failed = (e: unknown) => {
		console.warn('Not kaydedilemedi.', e);
		showToast({ message: t('Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
	};
	const back = () => goto(resolve('/(app)/kitap/[id]', { id }), { replaceState: true });

	async function save(d: NoteFormData) {
		const uid = session.user?.uid;
		if (!uid || !initial) return;
		const store = await import('#lib/notes/store.svelte.ts');
		const kept = new Set(d.keep.map((k) => k.path));
		const removed = initial.photoPaths.filter((p) => !kept.has(p));
		const keptUrls = new Set(d.keep.map((k) => k.url));
		const removedUrls = initial.photoUrls.filter((u) => !keptUrls.has(u));
		store
			.editNote(uid, noteId, { text: d.text, page: d.page }, { paths: removed, urls: removedUrls })
			.then(async () => {
				if (!removed.length) return;
				const { deleteNotePhotos } = await import('#lib/notes/photos.ts');
				await deleteNotePhotos(removed);
			})
			.catch(failed);
		startNotePhotoUploads(uid, noteId, d.files);
		await back();
	}

	async function remove() {
		const uid = session.user?.uid;
		// Güncel hâl: form açıkken arka planda eklenen fotoğraflar da silinsin.
		const n = notes.list.find((x) => x.id === noteId) ?? initial;
		if (!uid || !n) return;
		const store = await import('#lib/notes/store.svelte.ts');
		store.deleteNote(uid, n).catch(failed);
		await back();
	}
</script>

<svelte:head><title>{t('Notu düzenle')} · {book?.title ?? t('Kitap')} · Kitaplığım</title></svelte:head>

<div class="dh">
	<a class="ib" href={resolve('/(app)/kitap/[id]', { id })} aria-label={t('Vazgeç')}><Icon name="back" /></a>
</div>

{#if initial}
	<h1>{t('Notu düzenle')}</h1>
	{#if book}<p class="bk">{book.title}</p>{/if}
	{#await import('#lib/ui/NoteForm.svelte') then { default: NoteForm }}
		<NoteForm
			pageCount={book?.pageCount ?? null}
			{initial}
			onsubmit={save}
			ondelete={() => confirm?.open()}
		/>
	{:catch}
		<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
	{/await}
	<ConfirmDialog
		bind:this={confirm}
		title={t('Not silinsin mi?')}
		body={t('Not ve fotoğrafları kalıcı olarak silinir.')}
		confirmLabel={t('Sil')}
		onconfirm={remove}
	/>
{:else if notes.loaded}
	<section class="nf">
		<h1>{t('Bu not bulunamadı')}</h1>
		<a href={resolve('/(app)/kitap/[id]', { id })}>{t('Kitaba dön')}</a>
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
