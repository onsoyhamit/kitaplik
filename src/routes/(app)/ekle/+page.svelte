<script lang="ts">
	import { goto, preloadCode } from '$app/navigation';
	import { resolve } from '$app/paths';
	import BookForm from '#lib/ui/BookForm.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import type { BookInput } from '#lib/books/model.ts';
	import { startCoverUpload } from '#lib/books/cover-uploads.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import { onMount } from 'svelte';

	// Yazma modülü form açılınca yüklenir: bağlantı kaydetmeden önce koparsa da kayıt çalışsın.
	onMount(() => {
		void import('#lib/books/write.ts').catch(() => {});
		void preloadCode('/(app)/kitap/[id]').catch(() => {});
	});

	async function save(data: BookInput, coverFile: File | null) {
		const uid = session.user?.uid;
		if (!uid) return;
		const w = await import('#lib/books/write.ts');
		const id = w.newBookId(uid);
		// Çevrimdışıyken yazma kuyruğa girer; sunucu onayı beklenmez, kitap hemen yerelde görünür.
		w.createBook(uid, id, data).catch((e) => {
			console.warn('Kitap kaydedilemedi.', e);
			showToast({ message: 'Kitap kaydedilemedi. Bağlantını kontrol edip tekrar dene.' });
		});
		if (coverFile) startCoverUpload(uid, id, coverFile);
		await goto(resolve('/(app)/kitap/[id]', { id }), { replaceState: true });
	}
</script>

<svelte:head><title>Kitap ekle · Kitaplığım</title></svelte:head>

<h1>Kitap ekle</h1>
<BookForm shelves={shelves.list} onsubmit={save} />

<style>
	h1 {
		font-size: var(--fs-28);
		margin: 6px 0 16px;
	}
</style>
