<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import type { Snippet } from 'svelte';
	let { title, children }: { title: string; children?: Snippet } = $props();
</script>

<section class="stg">
	<h1 style="--k:0">{title}</h1>
	<p class="soon" style="--k:1">{t('Bu bölüm yakında geliyor.')}</p>
	{#if children}<div style="--k:2">{@render children()}</div>{/if}
</section>

<style>
	h1 {
		font-size: var(--fs-28);
		margin: 6px 0 8px;
	}
	.soon {
		color: var(--muted);
	}
</style>
