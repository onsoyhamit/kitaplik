<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import Icon from '#lib/ui/Icon.svelte';
	import { lastTab } from '#lib/ui/last-tab.svelte.ts';

	const backRoute = $derived(lastTab.path === '/' ? ('/(app)' as const) : ('/(app)/kutuphane' as const));
</script>

<svelte:head><title>{t('İstatistikler · Kitaplığım')}</title></svelte:head>

<a class="ib" href={resolve(backRoute)} aria-label={t('Geri')}><Icon name="back" /></a>
<h1>{t('İstatistiklerin')}</h1>

{#await import('#lib/ui/StatsView.svelte') then { default: StatsView }}
	<StatsView />
{:catch}
	<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
{/await}

<style>
	.ib {
		width: var(--tap);
		height: var(--tap);
		display: grid;
		place-content: center;
		color: var(--text);
	}
	h1 {
		font-size: var(--fs-28);
		margin: 0 0 14px;
	}
</style>
