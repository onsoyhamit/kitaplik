<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { STATUS_LABEL, type BookStatus } from '#lib/books/model.ts';

	let {
		value,
		onchange,
		vertical = false
	}: { value: BookStatus; onchange: (s: BookStatus) => void; vertical?: boolean } = $props();

	const ITEMS: { s: BookStatus; d: string }[] = [
		{ s: 'unread', d: 'M7 7l10 10M17 7L7 17' },
		{
			s: 'reading',
			d: 'M12 12c-1.5-2.3-2.7-3.5-4.5-3.5a3.5 3.5 0 0 0 0 7c1.8 0 3-1.2 4.5-3.5 1.5-2.3 2.7-3.5 4.5-3.5a3.5 3.5 0 0 1 0 7c-1.8 0-3-1.2-4.5-3.5z'
		},
		{ s: 'read', d: 'M5 12.6l4.2 4.2L19 7' }
	];
</script>

<div class="sts" class:vertical role="group" aria-label={t('Okuma durumu')}>
	{#each ITEMS as it (it.s)}
		<button
			type="button"
			class="sb {it.s}"
			class:on={value === it.s}
			aria-pressed={value === it.s}
			aria-label={STATUS_LABEL[it.s]}
			title={STATUS_LABEL[it.s]}
			onclick={() => value !== it.s && onchange(it.s)}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d={it.d} /></svg>
		</button>
	{/each}
	{#if !vertical}<span class="stl {value}" aria-hidden="true">{STATUS_LABEL[value]}</span>{/if}
</div>

<style>
	.sts {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0 0 16px;
	}
	.vertical {
		flex-direction: column;
		margin: 0;
		padding: 4px;
		border: 1px solid var(--border);
		border-radius: 28px;
		background: var(--bg);
	}
	.sb {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		display: grid;
		place-content: center;
		color: var(--c);
		border: 1.5px solid color-mix(in srgb, var(--c) 45%, transparent);
		background: transparent;
		cursor: pointer;
		padding: 0;
	}
	.sb svg {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.sb.on {
		background: var(--c);
		border-color: var(--c);
		color: var(--on-st);
		animation: popSt 0.35s var(--e);
	}
	.sb:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.unread {
		--c: var(--st-no);
	}
	.reading {
		--c: var(--st-wip);
	}
	.read {
		--c: var(--st-ok);
	}
	.stl {
		margin-left: 6px;
		font-weight: 600;
		color: var(--text);
	}
	@keyframes popSt {
		50% {
			transform: scale(1.15);
		}
	}
</style>
