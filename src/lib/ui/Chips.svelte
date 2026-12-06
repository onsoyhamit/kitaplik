<script lang="ts" generics="T extends string">
	let {
		items,
		value,
		label,
		onchange
	}: {
		items: { value: T; label: string; count?: number }[];
		value: T;
		label: string;
		onchange: (v: T) => void;
	} = $props();
</script>

<div class="chips" role="group" aria-label={label}>
	{#each items as it (it.value)}
		<button type="button" class="chip" aria-pressed={value === it.value} onclick={() => onchange(it.value)}>
			{it.label}{#if it.count !== undefined}<span class="n">{it.count}</span>{/if}
		</button>
	{/each}
</div>

<style>
	.chips {
		display: flex;
		gap: 8px;
		margin: 12px 0 6px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.chip {
		flex: none;
		min-height: var(--tap);
		padding: 0 14px;
		border-radius: 99px;
		border: 1px solid var(--border);
		background: none;
		color: var(--text);
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: 500 var(--fs-14) var(--font-body);
		cursor: pointer;
	}
	.chip[aria-pressed='true'] {
		background: var(--chip-on-bg);
		border-color: var(--chip-on-bg);
		color: var(--chip-on-fg);
	}
	.n {
		font-size: var(--fs-12);
		opacity: 0.85;
	}
</style>
