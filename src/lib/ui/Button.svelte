<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		variant = 'default',
		type = 'button',
		busy = false,
		disabled = false,
		onclick,
		children
	}: {
		variant?: 'default' | 'primary' | 'google' | 'quiet';
		type?: 'button' | 'submit';
		busy?: boolean;
		disabled?: boolean;
		onclick?: (e: MouseEvent) => void;
		children: Snippet;
	} = $props();
</script>

<button class="btn {variant}" {type} disabled={disabled || busy} aria-busy={busy} {onclick}>
	{@render children()}
</button>

<style>
	.btn {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		min-height: 48px;
		padding: 0 16px;
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--text);
		font-weight: 600;
		font-size: var(--fs-16);
		cursor: pointer;
		transition:
			transform 0.12s var(--e),
			opacity 0.12s;
	}
	.btn:active:not(:disabled) {
		transform: scale(0.98);
	}
	.btn:disabled {
		opacity: 0.6;
		cursor: default;
	}
	.btn[aria-busy='true'] {
		cursor: progress;
	}
	.primary {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--on-accent);
	}
	.google {
		background: #fff;
		color: #2a2420;
	}
	:global([data-theme='dark']) .google {
		background: #f2eadf;
		border-color: #f2eadf;
		color: #171310;
	}
	.quiet {
		background: transparent;
		border-color: transparent;
		color: var(--accent);
		min-height: 44px;
	}
</style>
