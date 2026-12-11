<script lang="ts">
	// Dil seçimi: bayrak ve dilin kendi adı (iki dilde de aynı yazılır). Seçince sayfa yeniden açılır.
	import { lang, setLanguage, type Lang } from '#lib/i18n/index.ts';

	const OPTIONS: { value: Lang; name: string }[] = [
		{ value: 'tr', name: 'Türkçe' },
		{ value: 'en', name: 'English' }
	];
</script>

<fieldset class="lang">
	<legend>Dil · Language</legend>
	<div class="row">
		{#each OPTIONS as o (o.value)}
			<button
				type="button"
				aria-pressed={lang === o.value}
				onclick={() => o.value !== lang && setLanguage(o.value)}
			>
				<svg viewBox="0 0 30 20" width="30" height="20" aria-hidden="true">
					{#if o.value === 'tr'}
						<rect width="30" height="20" fill="#E30A17" />
						<circle cx="11" cy="10" r="5" fill="#fff" />
						<circle cx="12.4" cy="10" r="4" fill="#E30A17" />
						<path d="M15.2 10l4.6-1.5-2.9 3.9V7.6l2.9 3.9z" fill="#fff" />
					{:else}
						<rect width="30" height="20" fill="#012169" />
						<path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4" />
						<path d="M0 0l30 20M30 0L0 20" stroke="#C8102E" stroke-width="1.6" />
						<path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6.5" />
						<path d="M15 0v20M0 10h30" stroke="#C8102E" stroke-width="4" />
					{/if}
				</svg>
				<span>{o.name}</span>
			</button>
		{/each}
	</div>
</fieldset>

<style>
	.lang {
		margin: 0 0 12px;
		padding: 0;
		border: 0;
	}
	legend {
		margin-bottom: 6px;
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	button {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		min-height: var(--tap);
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: none;
		font-weight: 600;
		cursor: pointer;
	}
	button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--surface);
		box-shadow: inset 0 0 0 1px var(--accent);
	}
	svg {
		border-radius: 3px;
		flex: none;
	}
</style>
