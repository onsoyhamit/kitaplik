<script lang="ts">
	import '#lib/styles/tokens.css';
	import '#lib/styles/base.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { initSession, session } from '#lib/auth/session.svelte.ts';
	import { guardRoute } from '#lib/auth/guard.ts';
	import { startAppCheck } from '#lib/firebase/app.ts';
	import { applySettings, readStoredSettings } from '#lib/design/apply-theme.ts';
	import Skeleton from '#lib/ui/Skeleton.svelte';
	import UpdateToast from '#lib/ui/UpdateToast.svelte';

	let { children } = $props();
	let configError = $state<string | null>(null);

	onMount(() => {
		// Cihaz teması değişince "Sistem" tercihi izlensin.
		const mq = matchMedia('(prefers-color-scheme: dark)');
		const onScheme = () => applySettings(readStoredSettings());
		mq.addEventListener('change', onScheme);
		try {
			initSession();
			startAppCheck();
		} catch (e) {
			configError = e instanceof Error ? e.message : String(e);
			console.error(e);
		}
		return () => mq.removeEventListener('change', onScheme);
	});

	const target = $derived(guardRoute(session.status, page.url.pathname));

	$effect(() => {
		if (target)
			void goto(
				target === '/' ? resolve('/(app)') : target === '/giris' ? resolve('/giris') : resolve('/dogrula'),
				{ replaceState: true }
			);
	});
</script>

{#if configError}
	<main class="cfg" role="alert">
		<h1>Uygulama başlatılamadı</h1>
		<p>Sunucu ayarları eksik. Lütfen daha sonra tekrar dene.</p>
	</main>
{:else if session.status === 'loading' || target}
	<Skeleton />
{:else}
	{@render children()}
{/if}
<UpdateToast />

<style>
	.cfg {
		max-width: 420px;
		margin: 0 auto;
		padding: 56px 20px;
	}
	.cfg h1 {
		font-size: var(--fs-28);
		margin-bottom: 8px;
	}
</style>
