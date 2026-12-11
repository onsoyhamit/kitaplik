<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { resolve } from '$app/paths';
	import AuthCard from '#lib/ui/AuthCard.svelte';
	import Button from '#lib/ui/Button.svelte';
	import TextField from '#lib/ui/TextField.svelte';
	import PasswordField from '#lib/ui/PasswordField.svelte';
	import GoogleMark from '#lib/ui/GoogleMark.svelte';
	import { session, signInWithEmail, signInWithGoogle } from '#lib/auth/session.svelte.ts';
	import { authErrorMessage, errorCode } from '#lib/auth/errors.ts';

	let email = $state('');
	let password = $state('');
	let busy = $state<'google' | 'email' | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		if (session.redirectError) error = authErrorMessage(errorCode(session.redirectError));
	});

	async function run(kind: 'google' | 'email', fn: () => Promise<void>) {
		busy = kind;
		error = null;
		try {
			await fn();
		} catch (e) {
			error = authErrorMessage(errorCode(e));
		} finally {
			busy = null;
		}
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		void run('email', () => signInWithEmail(email, password));
	}
</script>

<svelte:head><title>{t('Giriş · Kitaplığım')}</title></svelte:head>

<AuthCard title={t('Kitaplığım')} lead={t('Kitapların, notların ve kime ne verdiğin — tek yerde.')}>
	{#if session.notice}<p class="alert" role="status">{session.notice}</p>{/if}
	{#if error}<p class="alert" role="alert">{error}</p>{/if}
	<Button
		variant="google"
		busy={busy === 'google'}
		disabled={!!busy}
		onclick={() => run('google', signInWithGoogle)}
	>
		<GoogleMark />
		{t('Google ile devam et')}
	</Button>
	<div class="or">{t('veya e-postayla')}</div>
	<form onsubmit={submit} novalidate>
		<TextField
			label={t('E-posta')}
			type="email"
			name="email"
			autocomplete="email"
			inputmode="email"
			required
			bind:value={email}
		/>
		<PasswordField bind:value={password} />
		<Button type="submit" variant="primary" busy={busy === 'email'} disabled={!!busy}>
			{t('Giriş yap')}
		</Button>
	</form>
	<div class="links">
		<p><a href={resolve('/sifre-sifirla')}>{t('Şifremi unuttum')}</a></p>
		<p>{t('Hesabın yok mu?')} <a href={resolve('/kayit')}>{t('Kayıt ol')}</a></p>
	</div>
</AuthCard>
