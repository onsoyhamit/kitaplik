<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { page } from '$app/state';
	import { afterNavigate, beforeNavigate, preloadCode } from '$app/navigation';
	import AppShell from '#lib/ui/AppShell.svelte';
	import BookList from '#lib/ui/BookList.svelte';
	import { session } from '#lib/auth/session.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import { legacyImport } from '#lib/data/legacy-state.svelte.ts';
	import { tour, tourWaiting } from '#lib/tour/state.svelte.ts';
	let { children } = $props();

	// Yeni hesaba tanıtım turu bir kez, boş kitaplıkta.
	$effect(() => {
		const uid = session.user?.uid;
		if (tour.on || !uid || !library.loaded || !shelves.loaded || library.books.length || legacyImport.step)
			return;
		if (tourWaiting(uid)) tour.on = true;
	});
	// Geri tuşu kuralı ilk çizimi büyütmesin diye sonradan iner; o ana dek geçmiş olağan işler.
	let backRule: ReturnType<typeof import('#lib/ui/nav-history.ts').keepHistoryShort> | undefined;
	void import('#lib/ui/nav-history.ts').then((m) => {
		backRule = m.keepHistoryShort();
		backRule.after();
	});
	beforeNavigate((nav) => backRule?.before(nav));
	afterNavigate(() => backRule?.after());

	// Masaüstünde (≥ 1024 px) kitaplık bölümü iki sütun: solda liste (kendi kaydırmasıyla, kitaptan kitaba
	// geçişte yerinde kalır), sağda seçili kitap. Telefonda her sayfa tek başına.
	const query = typeof matchMedia === 'function' ? matchMedia('(min-width: 1024px)') : undefined;
	let wide = $state(query?.matches ?? false);
	$effect(() => {
		if (!query) return;
		const on = () => (wide = query.matches);
		query.addEventListener('change', on);
		return () => query.removeEventListener('change', on);
	});
	// Ana sayfaların kodu boşta önceden iner: service worker önbelleği dolmadan bağlantı koparsa da
	// sekmeler arasında gezilebilsin (yoksa inmemiş sayfa "500" gösterir).
	$effect(() => {
		const routes = [
			'/(app)',
			'/(app)/kutuphane',
			'/(app)/istatistik',
			'/(app)/kitap/[id]',
			'/(app)/kitap/[id]/not',
			'/(app)/kitap/[id]/odunc',
			'/(app)/kitap/[id]/duzenle',
			'/(app)/ekle',
			'/(app)/notlar',
			'/(app)/odunc',
			'/(app)/profil',
			'/(app)/raflar',
			'/(app)/cop'
		] as const;
		// Sayfaların sonradan yüklenen parçaları da iner: bağlantı koparsa eksik kalmasın.
		const parts = [
			() => import('#lib/ui/ScannerView.svelte'),
			() => import('#lib/ui/BookForm.svelte'),
			() => import('#lib/ui/NoteForm.svelte'),
			() => import('#lib/ui/LoanCard.svelte'),
			() => import('#lib/ui/NotesCard.svelte'),
			() => import('#lib/ui/StatsView.svelte'),
			() => import('#lib/ui/ShelfDialog.svelte'),
			() => import('#lib/ui/BackupCard.svelte'),
			() => import('#lib/ui/FillTools.svelte'),
			() => import('#lib/ui/PasswordChange.svelte'),
			() => import('#lib/ui/AppearanceSettings.svelte'),
			() => import('#lib/ui/LegalText.svelte'),
			() => import('#lib/tour/Tour.svelte')
		];
		const run = () => {
			routes.forEach((r) => void preloadCode(r).catch(() => {}));
			parts.forEach((load) => void load().catch(() => {}));
		};
		const id = window.setTimeout(run, 800);
		return () => window.clearTimeout(id);
	});
	const list = $derived(page.route.id === '/(app)/kutuphane');
	const split = $derived(wide && (list || (page.route.id ?? '').startsWith('/(app)/kitap/[id]')));
	// Yan yana görünümde gezinince odak ayrıntıya geçer; yoksa sayfa başına döner ve klavyeyle ayrıntıya varmak
	// için bütün liste Tab'la geçilir.
	let detail = $state<HTMLElement>();
	afterNavigate((nav) => {
		if (split && !list && nav.type !== 'enter') detail?.focus({ preventScroll: true });
	});
</script>

<AppShell wide={split}>
	{#if split}
		<div class="split">
			<aside class="pane" data-list-pane aria-label={t('Kitap listesi')}>
				<BookList />
			</aside>
			<section class="detail" bind:this={detail} tabindex="-1" aria-label={t('Kitap ayrıntısı')}>
				{#if list}
					<div class="pick">
						<p>{t('Bir kitap seç')}</p>
						<p class="muted">{t('Ayrıntısı burada açılır.')}</p>
					</div>
				{:else}
					{@render children()}
				{/if}
			</section>
		</div>
	{:else}
		{@render children()}
	{/if}
</AppShell>

{#if tour.on}
	{#await import('#lib/tour/Tour.svelte') then { default: Tour }}<Tour />{/await}
{/if}

<style>
	.split {
		display: grid;
		grid-template-columns: 380px minmax(0, 1fr);
		gap: 32px;
		align-items: start;
	}
	.pane {
		position: sticky;
		top: 24px;
		max-height: calc(100dvh - 48px);
		overflow-y: auto;
		overscroll-behavior: contain;
		padding-right: 8px;
	}
	.detail {
		min-width: 0;
		max-width: 640px;
	}
	.detail:focus {
		outline: none;
	}
	.pick {
		margin-top: 96px;
		text-align: center;
		font: 600 var(--fs-22) var(--font-head);
	}
	.pick p {
		margin: 0 0 6px;
	}
	.muted {
		color: var(--muted);
		font: var(--fs-16) var(--font-body);
	}
</style>
