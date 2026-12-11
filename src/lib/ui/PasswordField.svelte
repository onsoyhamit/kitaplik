<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import TextField from './TextField.svelte';
	import Icon from './Icon.svelte';

	let {
		label = t('Şifre'),
		value = $bindable(''),
		error = null,
		autocomplete = 'current-password',
		name = 'password'
	}: {
		label?: string;
		value?: string;
		error?: string | null;
		autocomplete?: 'current-password' | 'new-password';
		name?: string;
	} = $props();

	let shown = $state(false);
</script>

<TextField {label} bind:value {error} {name} {autocomplete} type={shown ? 'text' : 'password'} required>
	{#snippet trailing()}
		<button
			type="button"
			class="eye"
			aria-pressed={shown}
			aria-label={shown ? t('Şifreyi gizle') : t('Şifreyi göster')}
			onclick={() => (shown = !shown)}
		>
			<Icon name={shown ? 'eyeOff' : 'eye'} size={20} />
		</button>
	{/snippet}
</TextField>

<style>
	.eye {
		width: 44px;
		height: 44px;
		display: grid;
		place-content: center;
		border: 0;
		background: transparent;
		color: var(--muted);
		cursor: pointer;
		border-radius: var(--r-sm);
	}
</style>
