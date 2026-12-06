<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	let {
		label,
		id: idProp,
		value = $bindable(''),
		error = null,
		type = 'text',
		trailing,
		...rest
	}: {
		label: string;
		id?: string;
		value?: string;
		error?: string | null;
		type?: 'text' | 'email' | 'password';
		trailing?: Snippet;
	} & Omit<HTMLInputAttributes, 'value' | 'type'> = $props();

	const uid = $props.id();
	const id = $derived(idProp ?? uid);
</script>

<div class="fld">
	<label for={id}>{label}</label>
	<div class="box" class:bad={!!error}>
		<input
			{id}
			{type}
			bind:value
			aria-invalid={error ? 'true' : undefined}
			aria-describedby={error ? `${id}-err` : undefined}
			{...rest}
		/>
		{@render trailing?.()}
	</div>
	{#if error}<p class="err" id="{id}-err">{error}</p>{/if}
</div>

<style>
	.fld {
		margin-bottom: 14px;
	}
	label {
		display: block;
		font-size: var(--fs-14);
		color: var(--muted);
		margin-bottom: 6px;
	}
	.box {
		display: flex;
		align-items: center;
		min-height: 48px;
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: var(--surface);
	}
	.box:focus-within {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.box.bad {
		border-color: var(--st-no);
	}
	input {
		flex: 1;
		min-width: 0;
		height: 46px;
		padding: 0 14px;
		border: 0;
		background: transparent;
		font-size: var(--fs-16);
		outline: none;
	}
	.err {
		margin: 6px 0 0;
		font-size: var(--fs-14);
		color: var(--st-no);
	}
</style>
