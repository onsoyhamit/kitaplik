<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { onMount } from 'svelte';
	import { startUpdateChecks } from '../pwa/update.ts';

	let apply = $state<(() => void) | null>(null);

	onMount(() => {
		void startUpdateChecks((fn) => (apply = fn));
	});
</script>

{#if apply}
	<div class="toast" role="status">
		<span>{t('Yeni sürüm hazır')}</span>
		<button type="button" onclick={() => apply?.()}>{t('Yenile')}</button>
	</div>
{/if}

<style>
	.toast {
		position: fixed;
		left: 50%;
		bottom: calc(88px + env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 20;
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 8px 8px 8px 16px;
		border-radius: var(--r-lg);
		background: var(--text);
		color: var(--bg);
		font-size: var(--fs-14);
		box-shadow: 0 6px 18px rgb(0 0 0 / 0.22);
		animation: in 0.35s var(--e) both;
	}
	button {
		min-height: 40px;
		padding: 0 14px;
		border: 0;
		border-radius: var(--r-sm);
		background: var(--bg);
		color: var(--text);
		font-weight: 600;
		cursor: pointer;
	}
	@media (min-width: 1024px) {
		.toast {
			bottom: 24px;
		}
	}
</style>
