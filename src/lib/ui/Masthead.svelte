<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { asset } from '$app/paths';
	import { countUp, typewriter } from './motion.ts';
	import { libraryTitle } from './possessive.ts';

	let { name, count }: { name: string | null | undefined; count: number } = $props();
	const title = $derived(libraryTitle(name));
</script>

<header class="mast">
	<img class="logo" src={asset('logo.svg')} alt="" width="44" height="44" />
	<h1 class="ttl" aria-label={title}><span aria-hidden="true" use:typewriter={title}></span></h1>
	<p class="tot">{t('Toplam')} <b use:countUp={count}>{count}</b> {t('kitap', { n: count })}</p>
</header>

<style>
	.mast {
		text-align: center;
		margin: 10px 0 16px;
	}
	.logo {
		display: block;
		margin: 0 auto 6px;
	}
	/* Geniş ekranda logo yan menüde durur. */
	@media (min-width: 1024px) {
		.logo {
			display: none;
		}
	}
	.ttl {
		font-size: var(--fs-28);
		line-height: 1.2;
		min-height: 1.2em;
		color: var(--accent);
		overflow-wrap: anywhere;
	}
	.tot {
		margin: 4px 0 0;
		font-style: italic;
		color: var(--muted);
		font-size: var(--fs-14);
	}
	.tot b {
		color: var(--text);
		font-style: normal;
		font-variant-numeric: tabular-nums;
	}
</style>
