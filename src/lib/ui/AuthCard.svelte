<script lang="ts">
	import type { Snippet } from 'svelte';
	import { asset } from '$app/paths';

	let { title, lead, children }: { title: string; lead?: string; children: Snippet } = $props();
</script>

<!-- İlk açılan sayfa: yazılar saydamlıktan gelmez, ilk çizimde okunur; yalnız hafifçe yükselir. -->
<main class="auth stg rise">
	<img class="logo" style="--k:0" src={asset('logo.svg')} alt="" width="64" height="64" />
	<h1 style="--k:1">{title}</h1>
	{#if lead}<p class="lead" style="--k:2">{lead}</p>{/if}
	<div style="--k:3">{@render children()}</div>
</main>

<style>
	.auth {
		max-width: 420px;
		margin: 0 auto;
		padding: max(56px, env(safe-area-inset-top)) 20px 40px;
	}
	.logo {
		display: block;
		margin: 0 auto;
	}
	h1 {
		font-size: var(--fs-36);
		line-height: 1.15;
		margin-top: 14px;
	}
	.lead {
		color: var(--muted);
		margin: 6px 0 32px;
	}
	.auth :global(.or) {
		display: flex;
		align-items: center;
		gap: 12px;
		color: var(--muted);
		font-size: var(--fs-14);
		margin: 18px 0;
	}
	.auth :global(.or::before),
	.auth :global(.or::after) {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--border);
	}
	.auth :global(.alert) {
		margin: 0 0 14px;
		padding: 10px 14px;
		border-radius: var(--r-sm);
		background: var(--warn-bg);
		color: var(--warn);
		font-size: var(--fs-14);
	}
	.auth :global(.links) {
		text-align: center;
		font-size: var(--fs-14);
		margin: 18px 0 0;
	}
	.auth :global(.links p) {
		margin: 0 0 8px;
		color: var(--muted);
	}
</style>
