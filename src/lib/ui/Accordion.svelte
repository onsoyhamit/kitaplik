<script lang="ts">
	// 1.x Profil'indeki açılır bölüm.
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from './Icon.svelte';

	let {
		icon,
		title,
		sub = '',
		children
	}: { icon: IconName; title: string; sub?: string; children: Snippet } = $props();
</script>

<details>
	<summary>
		<Icon name={icon} />
		<span>
			<b>{title}</b>{#if sub}<small>{sub}</small>{/if}
		</span>
		<span class="x"><Icon name="down" size={18} /></span>
	</summary>
	<div class="body">{@render children()}</div>
</details>

<style>
	details {
		border-bottom: 1px solid var(--border);
	}
	summary {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 56px;
		padding: 8px 0;
		cursor: pointer;
		list-style: none;
		color: var(--accent);
	}
	summary::-webkit-details-marker {
		display: none;
	}
	span:not(.x) {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		color: var(--text);
	}
	b {
		font-weight: 600;
	}
	small {
		font-size: var(--fs-12);
		color: var(--muted);
		overflow-wrap: anywhere;
	}
	.x {
		color: var(--muted);
		transition: transform 0.25s var(--e);
	}
	details[open] .x {
		transform: rotate(180deg);
	}
	.body {
		padding: 4px 0 14px;
	}
	details[open] .body {
		animation: in 0.35s var(--e);
	}
</style>
