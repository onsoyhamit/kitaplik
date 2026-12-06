<script lang="ts">
	import { resolve } from '$app/paths';
	import AuthCard from '#lib/ui/AuthCard.svelte';
	import Button from '#lib/ui/Button.svelte';
	import TextField from '#lib/ui/TextField.svelte';
	import { resetPassword } from '#lib/auth/session.svelte.ts';
	import { authErrorMessage, errorCode } from '#lib/auth/errors.ts';

	let email = $state('');
	let busy = $state(false);
	let sent = $state(false);
	let error = $state<string | null>(null);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = null;
		try {
			await resetPassword(email);
			sent = true;
		} catch (err) {
			const code = errorCode(err);
			// Hesabın var olup olmadığını belli etme.
			if (code === 'auth/user-not-found') sent = true;
			else error = authErrorMessage(code);
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Şifre sıfırla · Kitaplığım</title></svelte:head>

<AuthCard title="Şifreni sıfırla" lead="E-postana bir sıfırlama bağlantısı gönderelim.">
	{#if sent}
		<p role="status">
			Bir hesap varsa, sıfırlama bağlantısı <b>{email.trim()}</b> adresine gönderildi. E-postanı kontrol et.
		</p>
	{:else}
		{#if error}<p class="alert" role="alert">{error}</p>{/if}
		<form onsubmit={submit} novalidate>
			<TextField
				label="E-posta"
				type="email"
				name="email"
				autocomplete="email"
				inputmode="email"
				required
				bind:value={email}
			/>
			<Button type="submit" variant="primary" {busy}>Bağlantı gönder</Button>
		</form>
	{/if}
	<div class="links">
		<p><a href={resolve('/giris')}>Girişe dön</a></p>
	</div>
</AuthCard>
