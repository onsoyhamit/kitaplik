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
	let password2 = $state('');
	let accepted = $state(false);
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

	const password2Error = $derived(tried && password2 !== password ? 'Şifreler aynı değil.' : null);
	const acceptError = $derived(
		tried && !accepted ? 'Devam etmek için gizlilik politikasını ve kullanım şartlarını kabul et.' : null
	);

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
		if (nameError || emailError || passwordError || password2Error || acceptError) return;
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
		<PasswordField
			label="Şifre tekrar"
			name="password2"
			bind:value={password2}
			autocomplete="new-password"
			error={password2Error}
		/>
		<label class="accept">
			<input
				type="checkbox"
				bind:checked={accepted}
				aria-describedby={acceptError ? 'kabul-hata' : undefined}
			/>
			<span>Gizlilik politikasını ve kullanım şartlarını kabul ediyorum.</span>
		</label>
		{#if acceptError}<p class="alert" id="kabul-hata" role="alert">{acceptError}</p>{/if}
		<Button type="submit" variant="primary" busy={busy === 'email'} disabled={!!busy}>Kayıt ol</Button>
	</form>
	<div class="links">
		<p>Zaten hesabın var mı? <a href={resolve('/giris')}>Giriş yap</a></p>
		<p>Google ile devam edersen de bu metinleri kabul etmiş olursun.</p>
	</div>
	<details>
		<summary>Gizlilik politikası, kullanım şartları ve izinler</summary>
		{#await import('#lib/ui/LegalText.svelte') then { default: LegalText }}
			<LegalText />
		{:catch}
			<p role="alert">Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.</p>
		{/await}
	</details>
</AuthCard>

<style>
	.accept {
		display: flex;
		gap: 10px;
		align-items: center;
		min-height: var(--tap);
		margin: 4px 0 10px;
		font-size: var(--fs-14);
		cursor: pointer;
	}
	.accept input {
		width: 22px;
		height: 22px;
		flex: none;
		accent-color: var(--accent);
	}
	summary {
		min-height: var(--tap);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: var(--fs-14);
		color: var(--accent);
		cursor: pointer;
	}
</style>
