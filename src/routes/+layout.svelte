<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import '#lib/styles/tokens.css';
	import '#lib/styles/base.css';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { hadSession, initSession, session } from '#lib/auth/session.svelte.ts';
	import { guardRoute, guestFirst } from '#lib/auth/guard.ts';
	import { startAppCheck } from '#lib/firebase/app.ts';
	import { applySettings, readStoredSettings } from '#lib/design/apply-theme.ts';
	import Skeleton from '#lib/ui/Skeleton.svelte';
	import UpdateToast from '#lib/ui/UpdateToast.svelte';

	let { children } = $props();
	let configError = $state<string | null>(null);

	onMount(() => {
		// Açılış ekranı: static/splash.js'in bildirdiği zamana (en az 0,7 sn; tam animasyonda 1,7 sn) kadar durur,
		// sonra solarak kalkar.
		const splash = document.getElementById('splash');
		const hide = () => {
			const left = ((window as { __splashEnd?: number }).__splashEnd ?? 0) - performance.now();
			if (left > 0) return void setTimeout(hide, left);
			splash!.style.opacity = '0';
			setTimeout(() => splash!.remove(), 300);
		};
		if (splash) hide();
		// Cihaz teması değişince "Sistem" tercihi izlensin.
		const mq = matchMedia('(prefers-color-scheme: dark)');
		const onScheme = () => applySettings(readStoredSettings());
		mq.addEventListener('change', onScheme);
		const start = () => {
			try {
				initSession();
				startAppCheck();
			} catch (e) {
				configError = e instanceof Error ? e.message : String(e);
				console.error(e);
			}
		};
		// Oturum izi olmayan cihazda giriş sayfası önce çizilir ve tepki verir; Firebase Auth'un açılışı
		// (ana iş parçacığında uzun bir iş) tarayıcı boşa çıkınca yapılır.
		if (guestFirst('loading', page.url.pathname, hadSession()) && 'requestIdleCallback' in window)
			requestIdleCallback(start, { timeout: 2000 });
		else start();
		return () => mq.removeEventListener('change', onScheme);
	});

	const target = $derived(guardRoute(session.status, page.url.pathname));
	const early = $derived(guestFirst(session.status, page.url.pathname, hadSession()));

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
		<h1>{t('Uygulama başlatılamadı')}</h1>
		<p>{t('Sunucu ayarları eksik. Lütfen daha sonra tekrar dene.')}</p>
	</main>
{:else if (session.status === 'loading' && !early) || target}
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
