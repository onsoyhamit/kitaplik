<script lang="ts" module>
	import { t } from '#lib/i18n/index.ts';
	import { asset, resolve } from '$app/paths';
	import type { IconName } from './Icon.svelte';
	type Item = { path: string; href: string; label: string; icon: IconName };
	/** 1.x'teki üç sekme. */
	export const TABS: Item[] = [
		{ path: '/', href: resolve('/(app)'), label: t('Vitrin'), icon: 'grid' },
		{ path: '/kutuphane', href: resolve('/(app)/kutuphane'), label: t("Kütüphane'm"), icon: 'books' },
		{ path: '/profil', href: resolve('/(app)/profil'), label: t('Profil'), icon: 'user' }
	];
	/** Masaüstü yan menüsünde yer var: telefonda Profil'den açılan sayfalar da görünür. */
	const SIDE: Item[] = [
		TABS[0],
		TABS[1],
		{ path: '/odunc', href: resolve('/(app)/odunc'), label: t('Ödünç'), icon: 'swap' },
		{ path: '/notlar', href: resolve('/(app)/notlar'), label: t('Notlar'), icon: 'note' },
		{ path: '/raflar', href: resolve('/(app)/raflar'), label: t('Raflar'), icon: 'shelf' },
		TABS[2]
	];
</script>

<script lang="ts">
	import { legacyImport } from '#lib/data/legacy-state.svelte.ts';
	const IMPORT_TEXT = {
		books: t('Eski kitapların aktarılıyor…'),
		media: t('Eski kapaklar ve fotoğraflar aktarılıyor…'),
		failed: t('Eski kitaplığın tamamı aktarılamadı. İnternet gelince yeniden denenecek.')
	};
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { afterNavigate, goto } from '$app/navigation';
	import { swipeTarget, TAB_PATHS } from './swipe.ts';
	import { lastTab } from './last-tab.svelte.ts';
	import { reducedMotion } from './motion.ts';
	import Icon from './Icon.svelte';
	import Toast from './Toast.svelte';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import { shelfFab } from './shelf-fab.svelte.ts';

	let { children, wide = false }: { children: Snippet; wide?: boolean } = $props();

	const active = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);

	const tabIndex = $derived((TAB_PATHS as readonly string[]).indexOf(page.url.pathname));
	let main = $state<HTMLElement>();

	// Kitap ekle düğmesi sekmeye her gelişte yazılı açılır, 2 saniye sonra + olur.
	let spelled = $state(true);
	$effect(() => {
		if (tabIndex !== 0 && tabIndex !== 1) return;
		spelled = true;
		const id = setTimeout(() => (spelled = false), 2000);
		return () => clearTimeout(id);
	});
	/** Sekmeden sekmeye geçişte sayfa gidilen yönden kayarak gelir. */
	afterNavigate((nav) => {
		const paths = TAB_PATHS as readonly string[];
		const to = paths.indexOf(nav.to?.url.pathname ?? '');
		const from = paths.indexOf(nav.from?.url.pathname ?? '');
		if (to === 0 || to === 1) lastTab.path = to === 0 ? '/' : '/kutuphane';
		if (to < 0 || from < 0 || to === from || reducedMotion()) return;
		main?.animate?.(
			[
				{ transform: `translateX(${to > from ? 40 : -40}px)`, opacity: 0.2 },
				{ transform: 'none', opacity: 1 }
			],
			{ duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
		);
	});

	let start: { x: number; y: number } | null = null;
	function touchStart(e: TouchEvent) {
		const el = e.target as HTMLElement;
		// Yana kayan alanlar (raf sırtları, süzgeçler) ve yazı alanları kendi hareketini kullanır.
		start =
			e.touches.length === 1 && !el.closest('input, textarea, select, dialog, [data-noswipe]')
				? { x: e.touches[0].clientX, y: e.touches[0].clientY }
				: null;
	}
	function touchEnd(e: TouchEvent) {
		if (!start) return;
		const t = e.changedTouches[0];
		const to = swipeTarget(page.url.pathname, t.clientX - start.x, t.clientY - start.y);
		start = null;
		if (to)
			void goto(resolve(to === '/' ? '/(app)' : to === '/kutuphane' ? '/(app)/kutuphane' : '/(app)/profil'));
	}
</script>

<div class="shell">
	<nav class="side" aria-label={t('Ana menü')}>
		<p class="brand">
			<img class="logo" src={asset('logo.svg')} alt="" width="32" height="32" />Kitaplığım
		</p>
		{#each SIDE as t (t.path)}
			<a
				class="nav"
				data-tour={t.path === '/profil' ? 'profile' : undefined}
				href={t.href}
				aria-current={active(t.path) ? 'page' : undefined}
			>
				<Icon name={t.icon} />{t.label}
			</a>
		{/each}
		<a
			class="addb"
			data-tour="add"
			href={resolve('/(app)/ekle')}
			aria-current={active('/ekle') ? 'page' : undefined}
		>
			<Icon name="plus" />
			{t('Kitap ekle')}
		</a>
	</nav>

	<main
		class="content"
		class:wide
		bind:this={main}
		ontouchstart={touchStart}
		ontouchend={touchEnd}
		ontouchcancel={() => (start = null)}
	>
		<p class="import" role="status" class:on={legacyImport.step}>
			{legacyImport.step ? IMPORT_TEXT[legacyImport.step] : ''}
		</p>
		{@render children()}
	</main>
	{#if tabIndex === 0 || tabIndex === 1}
		<a
			class="fab"
			data-tour="add"
			class:mini={!spelled}
			href={resolve('/(app)/ekle')}
			aria-label={t('Yeni kitap ekle')}
		>
			<Icon name="plus" size={26} /><span class="lbl" aria-hidden={!spelled}>{t('Yeni kitap ekle')}</span>
		</a>
	{/if}
	{#if tabIndex === 0 && shelves.list.length && shelfFab.open}
		<button type="button" class="shelfab" data-tour="raf" onclick={() => shelfFab.open?.()}>
			<Icon name="shelf" size={20} />{t('Yeni raf ekle')}
		</button>
	{/if}
	<Toast />

	<nav class="tabs" aria-label={t('Sekmeler')}>
		<span class="ind" class:none={tabIndex < 0} style:transform="translateX({Math.max(tabIndex, 0) * 100}%)"
		></span>
		{#each TABS as t (t.path)}
			<a
				class="tab"
				data-tour={t.path === '/profil' ? 'profile' : undefined}
				href={t.href}
				aria-current={active(t.path) ? 'page' : undefined}
			>
				<span class="ic"><Icon name={t.icon} /></span>
				<span>{t.label}</span>
			</a>
		{/each}
	</nav>
</div>

<style>
	.content {
		min-height: 100dvh;
		max-width: 640px;
		margin: 0 auto;
		padding: max(12px, env(safe-area-inset-top)) 20px calc(96px + env(safe-area-inset-bottom));
	}
	.side {
		display: none;
	}
	.import {
		margin: 0;
	}
	.import.on {
		margin-bottom: 12px;
		text-align: center;
		font-size: 14px;
	}
	.tabs {
		position: fixed;
		inset: auto 0 0 0;
		z-index: 10;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		align-items: center;
		height: calc(72px + env(safe-area-inset-bottom));
		padding-bottom: calc(6px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--border);
		background: var(--nav-bg);
	}
	.tab {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-height: 56px;
		font-size: var(--fs-12);
		font-weight: 500;
		color: var(--muted);
		text-decoration: none;
	}
	.tab[aria-current='page'] {
		color: var(--accent);
	}
	.ind {
		position: absolute;
		top: -1px;
		left: 0;
		width: calc(100% / 3);
		height: 2px;
		background: var(--accent);
		transition: transform 0.45s var(--e);
	}
	.ind.none {
		opacity: 0;
	}
	.tab .ic {
		transition: transform 0.3s var(--e);
	}
	.tab[aria-current='page'] .ic {
		transform: translateY(-2px);
	}
	.fab {
		position: fixed;
		right: max(20px, calc(50% - 300px));
		bottom: calc(88px + env(safe-area-inset-bottom));
		z-index: 9;
		min-width: 52px;
		height: 52px;
		padding: 0 13px;
		display: flex;
		align-items: center;
		justify-content: center;
		font: 600 var(--fs-14) var(--font-body);
		text-decoration: none;
		white-space: nowrap;
		border-radius: var(--r-lg);
		background: var(--accent);
		color: var(--on-accent);
		box-shadow: 0 6px 18px rgb(0 0 0 / 0.3);
		transition: transform 0.2s var(--e);
	}
	.fab:active,
	.shelfab:active {
		transform: scale(0.94);
	}
	.fab .lbl {
		overflow: hidden;
		max-width: 160px;
		margin-left: 8px;
		transition:
			max-width 0.55s cubic-bezier(0.65, 0, 0.35, 1),
			margin 0.55s cubic-bezier(0.65, 0, 0.35, 1),
			opacity 0.3s ease;
	}
	.fab :global(svg) {
		transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
	}
	.fab.mini .lbl {
		max-width: 0;
		margin-left: 0;
		opacity: 0;
	}
	.fab.mini :global(svg) {
		transform: rotate(180deg);
	}
	.shelfab {
		position: fixed;
		left: max(20px, calc(50% - 300px));
		bottom: calc(88px + env(safe-area-inset-bottom));
		z-index: 9;
		display: flex;
		align-items: center;
		gap: 8px;
		height: 52px;
		padding: 0 14px;
		border: 1px solid var(--accent);
		border-radius: var(--r-lg);
		background: var(--bg);
		color: var(--accent);
		font: 600 var(--fs-14) var(--font-body);
		box-shadow: 0 4px 14px rgb(0 0 0 / 0.18);
		cursor: pointer;
		transition: transform 0.2s var(--e);
	}
	/* En dar telefonlarda iki yazılı düğme yan yana sığmaz. */
	@media (max-width: 359px) {
		.fab .lbl {
			display: none;
		}
	}

	@media (min-width: 1024px) {
		.shell {
			display: grid;
			grid-template-columns: 232px 1fr;
			min-height: 100dvh;
		}
		.tabs,
		.fab,
		.shelfab {
			display: none;
		}
		.side {
			position: sticky;
			top: 0;
			height: 100dvh;
			display: flex;
			flex-direction: column;
			gap: 4px;
			padding: 24px 16px;
			border-right: 1px solid var(--border);
		}
		.brand {
			display: flex;
			align-items: center;
			gap: 10px;
			font: 600 var(--fs-22) var(--font-head);
			margin: 0 10px 20px;
		}
		.nav {
			display: flex;
			align-items: center;
			gap: 12px;
			min-height: 44px;
			padding: 0 12px;
			border-radius: var(--r-sm);
			font-weight: 500;
			color: var(--muted);
			text-decoration: none;
		}
		.nav[aria-current='page'] {
			background: var(--surface);
			color: var(--text);
			font-weight: 600;
		}
		.addb {
			margin-top: 16px;
			display: flex;
			align-items: center;
			justify-content: center;
			gap: 8px;
			min-height: 44px;
			border-radius: var(--r-sm);
			background: var(--accent);
			color: var(--on-accent);
			font-weight: 600;
			text-decoration: none;
		}
		.content {
			max-width: 1040px;
			width: 100%;
			padding: 24px 28px 40px;
		}
		.content.wide {
			max-width: 1120px;
		}
	}
</style>
