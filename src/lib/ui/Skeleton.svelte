<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
</script>

<!-- Oturum belirlenirken gösterilen iskelet; yazı yok, ekran okuyucuya "meşgul" bildirilir. -->
<div class="sk" aria-busy="true" aria-label={t('Açılıyor')}>
	<span class="bar w40"></span>
	<span class="bar w70 tall"></span>
	<span class="bar w100"></span>
	{#each [0, 1, 2, 3, 4] as i (i)}
		<span class="row">
			<span class="cv"></span><span class="lines">
				<span class="bar w70"></span><span class="bar w40"></span>
			</span>
		</span>
	{/each}
</div>

<style>
	.sk {
		max-width: 640px;
		margin: 0 auto;
		padding: 56px 20px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.bar {
		display: block;
		height: 14px;
		border-radius: var(--r-sm);
		background: var(--surface);
	}
	.tall {
		height: 28px;
		margin-bottom: 12px;
	}
	.w40 {
		width: 40%;
	}
	.w70 {
		width: 70%;
	}
	.w100 {
		width: 100%;
		height: 44px;
	}
	.row {
		display: flex;
		gap: 14px;
		align-items: center;
	}
	.cv {
		width: 44px;
		height: 64px;
		border-radius: 3px;
		background: var(--surface);
		flex: none;
	}
	.lines {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	@media (prefers-reduced-motion: no-preference) {
		.sk {
			animation: pulse 1.4s ease-in-out infinite;
		}
	}
	@keyframes pulse {
		50% {
			opacity: 0.55;
		}
	}
</style>
