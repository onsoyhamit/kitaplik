<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import AnimatedLogo from './AnimatedLogo.svelte';
	import { countUp, typewriter } from './motion.ts';
	import { libraryTitle } from './possessive.ts';

	let { name, count }: { name: string | null | undefined; count: number } = $props();
	const title = $derived(libraryTitle(name));
</script>

<header class="mast">
	<AnimatedLogo />
	<div class="txt">
		<h1 class="ttl" aria-label={title}><span aria-hidden="true" use:typewriter={title}></span></h1>
		<p class="tot">{t('Toplam')} <b use:countUp={count}>{count}</b> {t('kitap', { n: count })}</p>
	</div>
</header>

<style>
	/* Mobilde logo solda, metin ortalı; geniş ekranda logo yan menüde durur. */
	.mast {
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 10px 0 16px;
	}
	.txt {
		flex: 1;
		min-width: 0;
		text-align: center;
	}
	.mast :global(.logo) {
		display: block;
	}
	@media (min-width: 1024px) {
		.mast :global(.logo) {
			display: none;
		}
	}
	.ttl {
		font-size: 1.5rem;
		line-height: 1.2;
		min-height: 1.2em;
		color: var(--accent);
		overflow-wrap: anywhere;
	}
	@media (min-width: 1024px) {
		.ttl {
			font-size: var(--fs-28);
		}
	}
	.tot {
		margin: 3px 0 0;
		font-style: italic;
		color: var(--muted);
		font-size: var(--fs-13, 0.8125rem);
	}
	@media (min-width: 1024px) {
		.tot {
			font-size: var(--fs-14);
		}
	}
	.tot b {
		color: var(--text);
		font-style: normal;
		font-variant-numeric: tabular-nums;
	}
</style>
