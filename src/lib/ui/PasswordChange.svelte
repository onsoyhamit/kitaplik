<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import Button from './Button.svelte';
	import PasswordField from './PasswordField.svelte';
	import { changePassword } from '#lib/auth/session.svelte.ts';
	import { authErrorMessage, errorCode } from '#lib/auth/errors.ts';
	import { validatePassword } from '#lib/auth/password.ts';

	let current = $state('');
	let next = $state('');
	let nextError = $state<string | null>(null);
	let error = $state<string | null>(null);
	let note = $state<string | null>(null);
	let busy = $state(false);

	async function save(e: SubmitEvent) {
		e.preventDefault();
		error = note = null;
		nextError = validatePassword(next);
		if (nextError) return;
		busy = true;
		try {
			await changePassword(current, next);
			current = next = '';
			note = t('Şifren değiştirildi.');
		} catch (err) {
			error = authErrorMessage(errorCode(err));
		} finally {
			busy = false;
		}
	}
</script>

<form onsubmit={save} novalidate>
	<PasswordField label={t('Mevcut şifre')} name="current" bind:value={current} />
	<PasswordField
		label={t('Yeni şifre')}
		name="new"
		autocomplete="new-password"
		bind:value={next}
		error={nextError}
	/>
	<Button type="submit" {busy}>{t('Şifreyi değiştir')}</Button>
	{#if note}<p class="ok" role="status">{note}</p>{/if}
	{#if error}<p class="err" role="alert">{error}</p>{/if}
</form>

<style>
	form {
		margin: 18px 0;
	}
	p {
		font-size: var(--fs-14);
		margin: 8px 0 0;
	}
	.ok {
		color: var(--st-ok);
	}
	.err {
		color: var(--st-no);
	}
</style>
