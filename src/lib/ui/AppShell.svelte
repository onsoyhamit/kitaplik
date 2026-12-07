<script lang="ts" module>
	import { resolve } from '$app/paths';
	import type { IconName } from './Icon.svelte';
	export const TABS: { path: string; href: string; label: string; icon: IconName; add?: boolean }[] = [
		{ path: '/', href: resolve('/(app)'), label: 'Kitaplar', icon: 'books' },
		{ path: '/odunc', href: resolve('/(app)/odunc'), label: 'Ödünç', icon: 'swap' },
		{ path: '/ekle', href: resolve('/(app)/ekle'), label: 'Ekle', icon: 'plus', add: true },
		{ path: '/notlar', href: resolve('/(app)/notlar'), label: 'Notlar', icon: 'note' },
		{ path: '/profil', href: resolve('/(app)/profil'), label: 'Profil', icon: 'user' }
	];
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import Toast from './Toast.svelte';

	let { children, wide = false }: { children: Snippet; wide?: boolean } = $props();

	const active = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
</script>

<div class="shell">
	<nav class="side" aria-label="Ana menü">
		<p class="brand">Kitaplığım</p>
		{#each TABS as t (t.path)}
			{#if !t.add}
				<a class="nav" href={t.href} aria-current={active(t.path) ? 'page' : undefined}>
					<Icon name={t.icon} />{t.label}
				</a>
			{/if}
		{/each}
		<a class="nav" href={resolve('/(app)/raflar')} aria-current={active('/raflar') ? 'page' : undefined}>
			<Icon name="shelf" />Raflar
		</a>
		<a class="addb" href={resolve('/(app)/ekle')} aria-current={active('/ekle') ? 'page' : undefined}>
			<Icon name="plus" /> Kitap ekle
		</a>
	</nav>

	<main class="content" class:wide>{@render children()}</main>
	<Toast />

	<nav class="tabs" aria-label="Sekmeler">
		{#each TABS as t (t.path)}
			<a class="tab" class:add={t.add} href={t.href} aria-current={active(t.path) ? 'page' : undefined}>
				<span class="ic"><Icon name={t.icon} /></span>
				<span class="lb">{t.label}</span>
			</a>
		{/each}
	</nav>
</div>

<style>
	.content {
		max-width: 640px;
		margin: 0 auto;
		padding: max(12px, env(safe-area-inset-top)) 20px calc(96px + env(safe-area-inset-bottom));
	}
	.side {
		display: none;
	}
	.tabs {
		position: fixed;
		inset: auto 0 0 0;
		z-index: 10;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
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
	.tab.add .ic {
		width: 48px;
		height: 48px;
		border-radius: var(--r-lg);
		background: var(--accent);
		color: var(--on-accent);
		display: grid;
		place-content: center;
	}
	.tab.add .lb {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
	}

	@media (min-width: 1024px) {
		.shell {
			display: grid;
			grid-template-columns: 232px 1fr;
			min-height: 100dvh;
		}
		.tabs {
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
