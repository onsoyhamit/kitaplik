<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';
	import type { CameraErrorKind } from '#lib/scan/scanner.ts';

	let {
		onisbn,
		onclose,
		inline = false
	}: {
		onisbn: (isbn: string) => void;
		onclose?: () => void;
		/** Seri modda sayfanın içinde durur; tekli modda tam ekran üst katmandır. */
		inline?: boolean;
	} = $props();

	const MESSAGES: Record<CameraErrorKind, string> = {
		denied: t("Kameraya izin verilmedi. ISBN'i elle yazabilirsin."),
		missing: t("Kamera bulunamadı. ISBN'i elle yazabilirsin."),
		other: t("Kamera açılamadı. ISBN'i elle yazabilirsin.")
	};

	let video = $state<HTMLVideoElement>();
	let closeBtn = $state<HTMLButtonElement>();

	// Tam ekran kipinde gerçek bir modal: odak Kapat'ta başlar, sayfada kalmaz, Escape kapatır.
	$effect(() => {
		if (!inline) closeBtn?.focus();
	});
	function onkey(e: KeyboardEvent) {
		if (inline || !onclose) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			onclose();
		} else if (e.key === 'Tab') {
			e.preventDefault();
			closeBtn?.focus();
		}
	}
	let error = $state('');
	let ready = $state(false);

	onMount(() => {
		let stop: (() => void) | undefined;
		let gone = false;
		void (async () => {
			try {
				const { startScanner } = await import('#lib/scan/scanner.ts');
				const s = await startScanner(video!, (isbn) => {
					navigator.vibrate?.(60);
					onisbn(isbn);
				});
				if (gone) s();
				else {
					stop = s;
					ready = true;
				}
			} catch (e) {
				const kind = (e as { kind?: CameraErrorKind }).kind ?? 'other';
				if (!gone) error = MESSAGES[kind];
			}
		})();
		// Sayfadan çıkınca kamera kapanır (ışık açık kalmasın).
		return () => {
			gone = true;
			stop?.();
		};
	});
</script>

<svelte:window onkeydown={onkey} />

<div
	class="sc"
	class:inline
	role={inline ? undefined : 'dialog'}
	aria-modal={inline ? undefined : 'true'}
	aria-label={t('Barkod okut')}
>
	<div class="view">
		<video bind:this={video} muted playsinline></video>
		{#if !error}
			<div class="frame" aria-hidden="true"></div>
			<p class="hint">{ready ? t('Barkodu çerçeveye tut') : t('Kamera açılıyor…')}</p>
		{/if}
	</div>
	{#if error}<p class="err" role="alert">{error}</p>{/if}
	{#if onclose}
		<button type="button" class="close" bind:this={closeBtn} onclick={onclose}>
			<Icon name="close" />
			{t('Kapat')}
		</button>
	{/if}
</div>

<style>
	.sc {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: grid;
		grid-template-rows: 1fr auto auto;
		gap: 12px;
		padding: max(16px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
		background: #0b0f17;
		color: #f4efe4;
	}
	.sc.inline {
		position: relative;
		inset: auto;
		z-index: auto;
		padding: 0;
		background: none;
		color: var(--text);
		grid-template-rows: auto;
	}
	.view {
		position: relative;
		overflow: hidden;
		border-radius: var(--r-lg);
		background: #000;
		min-height: 220px;
	}
	.inline .view {
		aspect-ratio: 4 / 3;
		max-height: 46vh;
		width: 100%;
	}
	video {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.frame {
		position: absolute;
		inset: 30% 12%;
		border: 3px solid rgb(255 255 255 / 0.85);
		border-radius: var(--r-sm);
		box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.35);
	}
	.hint {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 12px;
		margin: 0;
		text-align: center;
		color: #fff;
		font-weight: 600;
		text-shadow: 0 1px 3px rgb(0 0 0 / 0.8);
	}
	.err {
		margin: 0;
		padding: 12px;
		border-radius: var(--r-sm);
		background: var(--warn-bg);
		color: var(--text);
	}
	.close {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 48px;
		border-radius: var(--r-sm);
		border: 1px solid rgb(255 255 255 / 0.4);
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}
	.inline .close {
		border-color: var(--border);
	}
	@media (prefers-reduced-motion: no-preference) {
		.frame {
			animation: pulse 1.6s var(--e) infinite alternate;
		}
		@keyframes pulse {
			to {
				border-color: rgb(143 208 224 / 0.95);
			}
		}
	}
</style>
