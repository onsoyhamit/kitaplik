<script lang="ts">
	import { page } from '$app/state';
	import { bookById } from '#lib/books/store.svelte.ts';
	const book = $derived(bookById(page.params.id ?? ''));
</script>

<svelte:head><title>{book?.title ?? 'Kitap'} · Kitaplığım</title></svelte:head>
<h1>{book?.title ?? 'Kitap'}</h1>
