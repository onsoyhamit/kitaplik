<script lang="ts">
	// Profildeki "Uygulama görünümü" bölümü. Ayrı parça: kapalı bölüm ilk açılışın JS'ine girmesin.
	import { t } from '#lib/i18n/index.ts';
	import { applySettings } from '#lib/design/apply-theme.ts';
	import type { Accent, FontScale, Settings, Theme } from '#lib/data/profile-logic.ts';
	import { ACCENTS, hexToHsl, hslToHex, type AccentName } from '#lib/design/themes.ts';

	let { settings, change }: { settings: Settings; change: (patch: Partial<Settings>) => void } = $props();

	const THEME_OPTIONS: { value: Theme; label: string }[] = [
		{ value: 'system', label: t('Sistem') },
		{ value: 'light', label: t('Açık') },
		{ value: 'dark', label: t('Koyu') }
	];
	// Düğmelerde yazı yoktur; adlar ekran okuyucu içindir.
	const ACCENT_OPTIONS: { value: AccentName; label: string }[] = [
		{ value: 'teal', label: t('Deniz') },
		{ value: 'amber', label: t('Kehribar') },
		{ value: 'forest', label: t('Orman') },
		{ value: 'brick', label: t('Kiremit') },
		{ value: 'navy', label: t('Gece mavisi') },
		{ value: 'plum', label: t('Erik') }
	];
	const SCALE_OPTIONS: { value: FontScale; label: string }[] = [
		{ value: 0.9, label: '%90' },
		{ value: 1, label: '%100' },
		{ value: 1.15, label: '%115' },
		{ value: 1.3, label: '%130' }
	];

	const SATURATION = 0.6;
	const custom = $derived(settings.accent?.startsWith('#') ? settings.accent : null);
	/** Kaydırıcıların değeri: kayıtlı özel renkten; henüz yoksa mor bir başlangıç. */
	let hue = $state(265);
	let tone = $state(40);
	$effect(() => {
		if (!custom) return;
		const [h, , l] = hexToHsl(custom);
		hue = Math.round(h);
		tone = Math.round(l * 100);
	});
	const picked = () => hslToHex(hue, SATURATION, tone / 100) as Accent;
	/** Sürüklerken yalnız ekranda gösterilir; bırakınca (change) kaydedilir. */
	function preview() {
		applySettings({ ...settings, accent: picked() });
	}
</script>

<fieldset>
	<legend>{t('Tema')}</legend>
	<div class="seg">
		{#each THEME_OPTIONS as o (o.value)}
			<label>
				<input
					type="radio"
					name="theme"
					value={o.value}
					checked={settings.theme === o.value}
					onchange={() => change({ theme: o.value })}
				/>
				<span>{o.label}</span>
			</label>
		{/each}
	</div>
</fieldset>
<fieldset>
	<legend>{t('Vurgu rengi')}</legend>
	<div class="swatches">
		{#each ACCENT_OPTIONS as o (o.value)}
			<label>
				<input
					type="radio"
					name="accent"
					value={o.value}
					aria-label={o.label}
					checked={(settings.accent ?? 'teal') === o.value}
					onchange={() => change({ accent: o.value })}
				/>
				<span
					class="sw"
					style:--light={ACCENTS[o.value].light.accent}
					style:--dark={ACCENTS[o.value].dark.accent}
				></span>
			</label>
		{/each}
		<label>
			<input
				type="radio"
				name="accent"
				value="custom"
				aria-label={t('Özel renk')}
				checked={custom !== null}
				onchange={() => change({ accent: picked() })}
			/>
			<span class="sw pal"></span>
		</label>
	</div>
	{#if custom}
		<label class="range">
			{t('Renk')}
			<input
				type="range"
				class="hue"
				min="0"
				max="359"
				bind:value={hue}
				oninput={preview}
				onchange={() => change({ accent: picked() })}
			/>
		</label>
		<label class="range">
			{t('Ton')}
			<input
				type="range"
				min="20"
				max="80"
				style:background="linear-gradient(90deg, hsl({hue} 60% 20%), hsl({hue} 60% 50%), hsl({hue} 60% 80%))"
				bind:value={tone}
				oninput={preview}
				onchange={() => change({ accent: picked() })}
			/>
		</label>
	{/if}
</fieldset>
<fieldset>
	<legend>{t('Yazı boyutu')}</legend>
	<div class="seg">
		{#each SCALE_OPTIONS as o (o.value)}
			<label>
				<input
					type="radio"
					name="scale"
					value={o.value}
					checked={settings.fontScale === o.value}
					onchange={() => change({ fontScale: o.value })}
				/>
				<span>{o.label}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	fieldset {
		border: 0;
		padding: 0;
		margin: 0 0 14px;
	}
	legend {
		font-size: var(--fs-14);
		color: var(--muted);
		margin-bottom: 6px;
	}
	.seg {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		overflow: hidden;
		background: var(--bg);
	}
	.seg label {
		position: relative;
		border-right: 1px solid var(--border);
	}
	.seg label:last-child {
		border-right: 0;
	}
	.seg input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}
	.seg span {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 44px;
		font-size: var(--fs-14);
		font-weight: 500;
		color: var(--muted);
	}
	.swatches {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		justify-items: center;
	}
	.swatches label {
		position: relative;
		width: 100%;
		min-height: 44px;
		display: grid;
		place-items: center;
	}
	.swatches input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.sw {
		width: 32px;
		max-width: 100%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--light);
		pointer-events: none;
	}
	:global([data-theme='dark']) .sw {
		background: var(--dark);
	}
	.sw.pal,
	:global([data-theme='dark']) .sw.pal {
		background: conic-gradient(#e5484d, #f5a524, #e9d44a, #46a758, #12a5b8, #3e63dd, #8e4ec6, #e5484d);
	}
	.swatches input:checked + .pal {
		background: var(--accent);
	}
	.swatches input:checked + .sw {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.swatches input:focus-visible + .sw {
		outline: 2px solid var(--text);
		outline-offset: 2px;
	}
	.range {
		display: block;
		font-size: var(--fs-14);
		color: var(--muted);
		margin-top: 10px;
	}
	.range input {
		appearance: none;
		display: block;
		width: 100%;
		height: 22px;
		margin: 4px 0 0;
		border-radius: 11px;
		cursor: pointer;
	}
	.range .hue {
		background: linear-gradient(90deg, #cc3333, #cccc33, #33cc33, #33cccc, #3333cc, #cc33cc, #cc3333);
	}
	.range input::-webkit-slider-thumb {
		appearance: none;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: #fff;
		border: 3px solid #222;
	}
	.range input::-moz-range-thumb {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: #fff;
		border: 3px solid #222;
	}
	.seg input:checked + span {
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 600;
	}
	.seg input:focus-visible + span {
		outline: 2px solid var(--accent);
		outline-offset: -4px;
	}
</style>
