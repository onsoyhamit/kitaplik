<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import Button from './Button.svelte';

	let {
		title,
		body,
		confirmLabel,
		onconfirm
	}: { title: string; body: string; confirmLabel: string; onconfirm: () => void | Promise<void> } = $props();

	let dialog = $state<HTMLDialogElement>();
	let busy = $state(false);
	const hid = $props.id();

	export function open() {
		dialog?.showModal();
	}

	async function confirm(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await onconfirm();
			dialog?.close();
		} finally {
			busy = false;
		}
	}
</script>

<dialog bind:this={dialog} aria-labelledby={hid}>
	<form onsubmit={confirm} novalidate>
		<h2 id={hid}>{title}</h2>
		<p>{body}</p>
		<div class="actions">
			<Button onclick={() => dialog?.close()} disabled={busy}>{t('Vazgeç')}</Button>
			<button type="submit" class="danger" disabled={busy} aria-busy={busy}>{confirmLabel}</button>
		</div>
	</form>
</dialog>

<style>
	dialog {
		width: min(440px, calc(100vw - 32px));
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		background: var(--bg);
		color: var(--text);
		padding: 20px;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	h2 {
		font-size: var(--fs-22);
		margin: 0 0 8px;
	}
	.actions {
		display: flex;
		gap: 10px;
		margin-top: 16px;
	}
	.actions :global(.btn),
	.danger {
		flex: 1;
	}
	.danger {
		min-height: 48px;
		border: 0;
		border-radius: var(--r-sm);
		background: var(--st-no);
		color: var(--on-st);
		font: 600 var(--fs-16) var(--font-body);
		cursor: pointer;
	}
	.danger:disabled {
		opacity: 0.6;
	}
</style>
