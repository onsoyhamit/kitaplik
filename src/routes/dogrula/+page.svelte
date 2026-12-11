<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { onMount } from 'svelte';
	import AuthCard from '#lib/ui/AuthCard.svelte';
	import Button from '#lib/ui/Button.svelte';
	import {
		refreshVerification,
		resendVerification,
		session,
		signOutAndClear
	} from '#lib/auth/session.svelte.ts';
	import { authErrorMessage, errorCode } from '#lib/auth/errors.ts';

	const COOLDOWN = 60;
	let wait = $state(COOLDOWN);
	let busy = $state(false);
	let note = $state<string | null>(null);
	let error = $state<string | null>(null);

	const check = () => void refreshVerification().catch(() => {});

	onMount(() => {
		// Yalnız sayfa görünürken ve bağlantı varken yoklar (pil ve kota boşa gitmesin).
		const poll = setInterval(() => {
			if (document.visibilityState === 'visible' && navigator.onLine) check();
		}, 5000);
		const tick = setInterval(() => (wait = Math.max(0, wait - 1)), 1000);
		const onVisible = () => document.visibilityState === 'visible' && check();
		document.addEventListener('visibilitychange', onVisible);
		window.addEventListener('focus', check);
		return () => {
			clearInterval(poll);
			clearInterval(tick);
			document.removeEventListener('visibilitychange', onVisible);
			window.removeEventListener('focus', check);
		};
	});

	async function resend() {
		busy = true;
		error = note = null;
		try {
			await resendVerification();
			note = t('Yeni bağlantı gönderildi.');
			wait = COOLDOWN;
		} catch (e) {
			error = authErrorMessage(errorCode(e));
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>{t('E-postanı doğrula · Kitaplığım')}</title></svelte:head>

<AuthCard title={t('E-postanı doğrula')}>
	<p>
		<b>{session.user?.email}</b>
		{t(
			'adresine bir doğrulama bağlantısı gönderdik. Bağlantıya tıkladıktan sonra bu sayfaya dön; kendiliğinden devam edeceğiz.'
		)}
	</p>
	<p class="hint">{t('Gelmediyse istenmeyen (spam) klasörüne de bak.')}</p>
	{#if session.notice}<p class="alert" role="alert">{session.notice}</p>{/if}
	{#if error}<p class="alert" role="alert">{error}</p>{/if}
	{#if note}<p role="status" class="hint">{note}</p>{/if}
	<Button variant="primary" onclick={check}>{t('Doğruladım')}</Button>
	<div class="gap"></div>
	<Button {busy} disabled={wait > 0} onclick={resend}>
		{wait > 0 ? t('Tekrar gönder ({n})', { n: wait }) : t('Tekrar gönder')}
	</Button>
	<div class="links">
		<p>
			<button type="button" class="linkish" onclick={() => signOutAndClear()}>
				{t('Başka hesapla giriş yap')}
			</button>
		</p>
	</div>
</AuthCard>

<style>
	.hint {
		color: var(--muted);
		font-size: var(--fs-14);
	}
	.gap {
		height: 10px;
	}
	.linkish {
		border: 0;
		background: none;
		padding: 10px;
		color: var(--accent);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
		font-size: var(--fs-14);
	}
</style>
