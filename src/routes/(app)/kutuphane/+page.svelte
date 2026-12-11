<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import BookList from '#lib/ui/BookList.svelte';
</script>

<svelte:head><title>{t("Kütüphane'm · Kitaplığım")}</title></svelte:head>

<!-- Kütüphane'm. Masaüstünde liste düzende sol sütunda çizilir; bu sayfa yalnız telefonda görünür. -->
<BookList />
