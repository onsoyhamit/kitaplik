<script lang="ts">
	import { resolve } from '$app/paths';
	import AuthCard from '#lib/ui/AuthCard.svelte';
	import Button from '#lib/ui/Button.svelte';
	import TextField from '#lib/ui/TextField.svelte';
	import PasswordField from '#lib/ui/PasswordField.svelte';
	import GoogleMark from '#lib/ui/GoogleMark.svelte';
	import { registerWithEmail, signInWithGoogle } from '#lib/auth/session.svelte.ts';
	import { authErrorMessage, errorCode } from '#lib/auth/errors.ts';
	import { validatePassword } from '#lib/auth/password.ts';

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let tried = $state(false);
	let busy = $state<'google' | 'email' | null>(null);
	let error = $state<string | null>(null);

	const nameError = $derived(
		!tried
			? null
			: !name.trim()
				? 'Adını yaz.'
				: name.trim().length > 40
					? 'Ad en fazla 40 karakter olabilir.'
					: null
	);
	const emailError = $derived(
		tried && !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'E-posta adresi geçerli görünmüyor.' : null
	);
	const passwordError = $derived(tried ? validatePassword(password) : null);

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
		tried = true;
		if (nameError || emailError || passwordError) return;
		void run('email', () => registerWithEmail(name, email, password));
	}
</script>

<svelte:head><title>Kayıt · Kitaplığım</title></svelte:head>

<AuthCard title="Hesap oluştur" lead="Kitaplığın yalnız sana görünür.">
	{#if error}<p class="alert" role="alert">{error}</p>{/if}
	<Button
		variant="google"
		busy={busy === 'google'}
		disabled={!!busy}
		onclick={() => run('google', signInWithGoogle)}
	>
		<GoogleMark /> Google ile devam et
	</Button>
	<div class="or">veya e-postayla</div>
	<form onsubmit={submit} novalidate>
		<TextField
			label="Adın"
			name="name"
			autocomplete="given-name"
			maxlength={40}
			required
			bind:value={name}
			error={nameError}
		/>
		<TextField
			label="E-posta"
			type="email"
			name="email"
			autocomplete="email"
			inputmode="email"
			required
			bind:value={email}
			error={emailError}
		/>
		<PasswordField bind:value={password} autocomplete="new-password" error={passwordError} />
		<Button type="submit" variant="primary" busy={busy === 'email'} disabled={!!busy}>Kayıt ol</Button>
	</form>
	<div class="links">
		<p>Zaten hesabın var mı? <a href={resolve('/giris')}>Giriş yap</a></p>
	</div>
</AuthCard>
