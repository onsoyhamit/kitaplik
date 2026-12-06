<script lang="ts">
	import { hideToast, toast } from './toast.svelte.ts';

	async function act() {
		const a = toast.current?.action;
		hideToast();
		await a?.run();
	}
</script>

<div class="wrap" role="status" aria-live="polite">
	{#if toast.current}
		{#key toast.current.id}
			<div class="toast">
				<span>{toast.current.message}</span>
				{#if toast.current.action}
					<button type="button" onclick={act}>{toast.current.action.label}</button>
				{/if}
			</div>
		{/key}
	{/if}
</div>

<style>
	.wrap {
		position: fixed;
		inset: auto 16px calc(84px + env(safe-area-inset-bottom)) 16px;
		z-index: 20;
		display: flex;
		justify-content: center;
		pointer-events: none;
	}
	.toast {
		pointer-events: auto;
		display: flex;
		align-items: center;
		gap: 12px;
		max-width: 480px;
		width: 100%;
		min-height: 48px;
		padding: 4px 6px 4px 16px;
		border-radius: var(--r-lg);
		background: var(--text);
		color: var(--bg);
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.2);
		animation: in 0.3s var(--e) both;
	}
	.toast span {
		flex: 1;
	}
	button {
		min-height: var(--tap);
		padding: 0 12px;
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		color: var(--bg);
		font: 700 var(--fs-14) var(--font-body);
		text-decoration: underline;
		cursor: pointer;
	}
	@media (min-width: 1024px) {
		.wrap {
			inset: auto 24px 24px 256px;
		}
	}
</style>
