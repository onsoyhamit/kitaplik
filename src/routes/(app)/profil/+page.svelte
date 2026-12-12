<script lang="ts">
	import { goto } from '$app/navigation';
	import { t } from '#lib/i18n/index.ts';
	import LanguagePicker from '#lib/ui/LanguagePicker.svelte';
	import { tour } from '#lib/tour/state.svelte.ts';
	import Button from '#lib/ui/Button.svelte';
	import TextField from '#lib/ui/TextField.svelte';
	import PasswordField from '#lib/ui/PasswordField.svelte';
	import {
		completePendingDelete,
		deleteAccount,
		hasUnsentChanges,
		session,
		signInMethod,
		signOutAndClear
	} from '#lib/auth/session.svelte.ts';
	import { authErrorMessage, errorCode } from '#lib/auth/errors.ts';
	import ConfirmDialog from '#lib/ui/ConfirmDialog.svelte';
	import Accordion from '#lib/ui/Accordion.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { typewriter } from '#lib/ui/motion.ts';
	import { APP_VERSION, CONTACT_EMAIL } from '#lib/legal.ts';
	import { loans } from '#lib/loans/store.svelte.ts';

	let unsentDialog = $state<ConfirmDialog>();
	let checkingOut = $state(false);
	/** Gönderilmemiş değişiklik varsa çıkış önce sorar (çıkış bu cihazdaki kuyruğu siler). */
	async function signOutSafely() {
		checkingOut = true;
		try {
			if (await hasUnsentChanges()) unsentDialog?.open();
			else await signOutAndClear();
		} finally {
			checkingOut = false;
		}
	}
	import { effectiveSettings, profile } from '#lib/data/profile-store.svelte.ts';
	// Firestore yazıcısı tembel yüklenir: /profil doğrudan açılınca ilk yük büyümesin.
	const writer = () => import('#lib/data/settings.ts');
	import { applySettings, markSettingsDirty, readStoredSettings } from '#lib/design/apply-theme.ts';
	import type { Accent, FontScale, Settings, Theme } from '#lib/data/profile-logic.ts';
	import { ACCENTS, hexToHsl, hslToHex, type AccentName } from '#lib/design/themes.ts';
	import { resolve } from '$app/paths';
	import { library } from '#lib/books/store.svelte.ts';

	const trashCount = $derived(library.books.filter((b) => b.deletedAt).length);

	const THEME_OPTIONS: { value: Theme; label: string }[] = [
		{ value: 'system', label: t('Sistem') },
		{ value: 'light', label: t('Açık') },
		{ value: 'dark', label: t('Koyu') }
	];
	// Düğmelerde yazı yoktur; adlar ekran okuyucu içindir.
	const ACCENT_OPTIONS: { value: AccentName; label: string }[] = [
		{ value: 'teal', label: t('Deniz') },
		{ value: 'amber', label: t('Kehribar') },
		{ value: 'forest', label: t('Orman') },
		{ value: 'brick', label: t('Kiremit') },
		{ value: 'navy', label: t('Gece mavisi') },
		{ value: 'plum', label: t('Erik') }
	];
	const SCALE_OPTIONS: { value: FontScale; label: string }[] = [
		{ value: 0.9, label: '%90' },
		{ value: 1, label: '%100' },
		{ value: 1.15, label: '%115' },
		{ value: 1.3, label: '%130' }
	];

	const uid = $derived(session.user?.uid ?? '');
	const settings = $derived<Settings>(effectiveSettings() ?? readStoredSettings());
	const method = $derived(signInMethod());

	let name = $state('');
	let nameTouched = $state(false);
	let nameNote = $state<string | null>(null);
	let nameError = $state<string | null>(null);
	$effect(() => {
		if (!nameTouched) name = profile.data?.displayName ?? session.user?.displayName ?? '';
	});

	async function startTour() {
		await goto(resolve('/(app)'));
		tour.on = true;
	}

	function saveName(e: SubmitEvent) {
		e.preventDefault();
		nameError = nameNote = null;
		if (!name.trim()) {
			nameError = t('Adını yaz.');
			return;
		}
		// Çevrimdışıyken yazma bağlantı gelince gider; o zamana kadar "Kaydediliyor…" kalır.
		nameNote = t('Kaydediliyor…');
		// Yazılacak değer şimdi alınır; kutu ancak yazma bitince profildeki adı izlemeye döner (yoksa
		// kayıttan önce eski ada döner ve eski ad kaydedilir).
		const value = name;
		writer()
			.then((m) => m.updateDisplayName(uid, value))
			.then(() => {
				if (name === value) nameTouched = false;
				nameNote = t('Kaydedildi.');
			})
			.catch(() => {
				nameNote = null;
				nameError = t('Kaydedilemedi. Tekrar dene.');
			});
	}

	const SATURATION = 0.6;
	const custom = $derived(settings.accent?.startsWith('#') ? settings.accent : null);
	/** Kaydırıcıların değeri: kayıtlı özel renkten; henüz yoksa mor bir başlangıç. */
	let hue = $state(265);
	let tone = $state(40);
	$effect(() => {
		if (!custom) return;
		const [h, , l] = hexToHsl(custom);
		hue = Math.round(h);
		tone = Math.round(l * 100);
	});
	const picked = () => hslToHex(hue, SATURATION, tone / 100) as Accent;
	/** Sürüklerken yalnız ekranda gösterilir; bırakınca (change) kaydedilir. */
	function preview() {
		applySettings({ ...settings, accent: picked() });
	}

	let settingsError = $state<string | null>(null);
	function change(patch: Partial<Settings>) {
		settingsError = null;
		// Hemen uygulanır (yazıcı modülü inmeden); çevrimdışıysa yazma bağlanınca gider.
		const next: Settings = { ...(effectiveSettings() ?? readStoredSettings()), ...patch };
		profile.pending = next;
		markSettingsDirty();
		applySettings(next);
		writer()
			.then((m) => m.updateSettings(uid, next, {}))
			.catch(() => {
				settingsError = t('Ayar bu cihazda uygulandı ama hesaba kaydedilemedi.');
			});
	}

	let dialog = $state<HTMLDialogElement>();
	let password = $state('');
	let deleting = $state(false);
	let deleteError = $state<string | null>(null);

	// iOS: Google yeniden girişinden dönüldü, onay yeniden sorulur.
	$effect(() => {
		if (session.pendingDelete && dialog && !dialog.open) {
			deleteError = null;
			dialog.showModal();
		}
	});

	function cancelDelete() {
		session.pendingDelete = false;
		dialog?.close();
	}

	function openDelete() {
		password = '';
		deleteError = null;
		dialog?.showModal();
	}

	async function confirmDelete(e: SubmitEvent) {
		e.preventDefault();
		deleting = true;
		deleteError = null;
		try {
			if (session.pendingDelete) await completePendingDelete();
			else await deleteAccount(method === 'password' ? password : undefined);
			dialog?.close();
		} catch (err) {
			deleteError = authErrorMessage(errorCode(err));
		} finally {
			deleting = false;
		}
	}
</script>

<svelte:head><title>{t('Profil · Kitaplığım')}</title></svelte:head>

<div class="stg">
	<header class="mast" style="--k:0">
		<h1>{t('Ayarlar & Profil')}</h1>
		<p>
			<span class="sr-only">{t('Kitaplığın, zevkine göre şekillensin')}</span>
			<span aria-hidden="true" use:typewriter={t('Kitaplığın, zevkine göre şekillensin')}></span>
		</p>
	</header>

	<section style="--k:1" aria-labelledby="h-odunc">
		<h2 class="eb" id="h-odunc">{t('Ödünç takibi')}</h2>
		<a class="row" href={resolve('/(app)/odunc')}>
			<Icon name="swap" />{t('Ödünç geçmişi ({n})', { n: loans.list.length })}<span class="ch">
				<Icon name="chevron" size={18} />
			</span>
		</a>
		<a class="row" href={resolve('/(app)/notlar')}>
			<Icon name="note" />{t('Notlarım')}<span class="ch"><Icon name="chevron" size={18} /></span>
		</a>
	</section>

	<section style="--k:2" aria-labelledby="h-ist">
		<h2 class="eb" id="h-ist">{t('İstatistikler')}</h2>
		<a class="row" href={resolve('/(app)/istatistik')}>
			<Icon name="chart" />{t('Okuma istatistiklerini gör')}<span class="ch">
				<Icon name="chevron" size={18} />
			</span>
		</a>
	</section>

	<div class="accs" style="--k:3">
		<Accordion icon="database" title={t('Veriler')} sub={t('Yedek, eksik bilgiler, raflar ve çöp kutusu')}>
			{#await import('#lib/ui/BackupCard.svelte') then { default: BackupCard }}
				<BackupCard {uid} k={0} />
			{:catch}
				<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
			{/await}
			{#await import('#lib/ui/FillTools.svelte') then { default: FillTools }}
				<FillTools {uid} />
			{:catch}
				<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
			{/await}
			<a class="row" href={resolve('/(app)/raflar')}><Icon name="shelf" />{t('Raflar')}</a>
			<a class="row" href={resolve('/(app)/cop')}>
				<Icon name="trash" />{t('Çöp kutusu · {n}', { n: trashCount })}
			</a>
		</Accordion>

		<LanguagePicker />
		<button type="button" class="tourb" onclick={startTour}>
			<Icon name="info" />{t('Tanıtım turunu başlat')}
		</button>

		<Accordion icon="palette" title={t('Uygulama görünümü')} sub={t('Tema, vurgu rengi, yazı boyutu')}>
			<fieldset>
				<legend>{t('Tema')}</legend>
				<div class="seg">
					{#each THEME_OPTIONS as o (o.value)}
						<label>
							<input
								type="radio"
								name="theme"
								value={o.value}
								checked={settings.theme === o.value}
								onchange={() => change({ theme: o.value })}
							/>
							<span>{o.label}</span>
						</label>
					{/each}
				</div>
			</fieldset>
			<fieldset>
				<legend>{t('Vurgu rengi')}</legend>
				<div class="swatches">
					{#each ACCENT_OPTIONS as o (o.value)}
						<label>
							<input
								type="radio"
								name="accent"
								value={o.value}
								aria-label={o.label}
								checked={(settings.accent ?? 'teal') === o.value}
								onchange={() => change({ accent: o.value })}
							/>
							<span
								class="sw"
								style:--light={ACCENTS[o.value].light.accent}
								style:--dark={ACCENTS[o.value].dark.accent}
							></span>
						</label>
					{/each}
					<label>
						<input
							type="radio"
							name="accent"
							value="custom"
							aria-label={t('Özel renk')}
							checked={custom !== null}
							onchange={() => change({ accent: picked() })}
						/>
						<span class="sw pal"></span>
					</label>
				</div>
				{#if custom}
					<label class="range">
						{t('Renk')}
						<input
							type="range"
							class="hue"
							min="0"
							max="359"
							bind:value={hue}
							oninput={preview}
							onchange={() => change({ accent: picked() })}
						/>
					</label>
					<label class="range">
						{t('Ton')}
						<input
							type="range"
							min="20"
							max="80"
							style:background="linear-gradient(90deg, hsl({hue} 60% 20%), hsl({hue} 60% 50%), hsl({hue} 60% 80%))"
							bind:value={tone}
							oninput={preview}
							onchange={() => change({ accent: picked() })}
						/>
					</label>
				{/if}
			</fieldset>
			<fieldset>
				<legend>{t('Yazı boyutu')}</legend>
				<div class="seg">
					{#each SCALE_OPTIONS as o (o.value)}
						<label>
							<input
								type="radio"
								name="scale"
								value={o.value}
								checked={settings.fontScale === o.value}
								onchange={() => change({ fontScale: o.value })}
							/>
							<span>{o.label}</span>
						</label>
					{/each}
				</div>
			</fieldset>
			{#if settingsError}<p class="err" role="alert">{settingsError}</p>{/if}
		</Accordion>

		<Accordion
			icon="user"
			title={t('Hesabım ve güvenlik')}
			sub={[profile.data?.displayName, session.user?.email].filter(Boolean).join(' · ')}
		>
			<p class="meta">
				{session.user?.email}
				<span class="tag">{method === 'google' ? t('Google ile') : 'E-posta ile'}</span>
			</p>
			<form onsubmit={saveName} novalidate class="name">
				<TextField
					label={t('Adın')}
					name="name"
					autocomplete="given-name"
					maxlength={40}
					bind:value={name}
					error={nameError}
					oninput={() => {
						nameTouched = true;
						nameNote = null;
					}}
				/>
				<Button type="submit">{t('Adı kaydet')}</Button>
				{#if nameNote}<p class="ok" role="status">{nameNote}</p>{/if}
			</form>
			{#if method === 'password'}
				{#await import('#lib/ui/PasswordChange.svelte') then { default: PasswordChange }}
					<PasswordChange />
				{:catch}
					<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
				{/await}
			{/if}
			<Button busy={checkingOut} onclick={signOutSafely}>{t('Çıkış yap')}</Button>
			<p class="hint">{t('Çıkışta bu cihazdaki kayıtlı kopya da silinir.')}</p>
			<button type="button" class="danger" onclick={openDelete}>{t('Hesabımı ve tüm verilerimi sil')}</button>
		</Accordion>

		<Accordion
			icon="info"
			title={t('Hakkımızda ve iletişim')}
			sub={t('Sürüm {v} · Geri bildirim', { v: APP_VERSION })}
		>
			<p class="hint">
				{t(
					'Kitaplığım; okuduğunuz kitapları, ödünç verdiklerinizi ve notlarınızı tek yerde tutan kişisel bir kitaplık uygulamasıdır.'
				)}
			</p>
			<a class="row" href="mailto:{CONTACT_EMAIL}?subject=Kitapl%C4%B1%C4%9F%C4%B1m%20geri%20bildirim">
				<Icon name="note" />{t('Geri bildirim gönder')}
			</a>
			<a class="row" href="mailto:{CONTACT_EMAIL}"><Icon name="mail" />{CONTACT_EMAIL}</a>
		</Accordion>

		<Accordion
			icon="lock"
			title={t('Gizlilik, kullanım ve izinler')}
			sub={t('Gizlilik politikası · şartlar · izinler')}
		>
			{#await import('#lib/ui/LegalText.svelte') then { default: LegalText }}
				<LegalText />
			{:catch}
				<p role="alert">{t('Bu bölüm yüklenemedi. Bağlantını kontrol edip sayfayı yenile.')}</p>
			{/await}
		</Accordion>
	</div>
</div>

<ConfirmDialog
	bind:this={unsentDialog}
	title={t('Henüz gönderilmemiş değişiklikler var')}
	body={t(
		'Bu cihazda internete bağlanınca gönderilecek değişiklikler var. Şimdi çıkarsan kaybolurlar. Önce bağlantının gelmesini bekle.'
	)}
	confirmLabel={t('Yine de çıkış yap')}
	onconfirm={async () => {
		await signOutAndClear();
	}}
/>

<dialog bind:this={dialog} aria-labelledby="h-sil" onclose={() => (session.pendingDelete = false)}>
	<form onsubmit={confirmDelete} novalidate>
		<h2 id="h-sil">{t('Hesap kalıcı olarak silinsin mi?')}</h2>
		<p>
			{t(
				'Kitapların, notların, ödünç kayıtların ve eski sürümden kalan verilerin dahil her şey silinir. Bu işlem geri alınamaz.'
			)}
		</p>
		{#if session.pendingDelete}
			<p class="hint">{t('Google ile kimliğin doğrulandı. Silmeyi tamamlamak için onayla.')}</p>
		{:else if method === 'password'}
			<PasswordField label={t('Onay için şifren')} bind:value={password} />
		{:else}
			<p class="hint">{t('Onay için Google hesabınla yeniden giriş penceresi açılacak.')}</p>
		{/if}
		{#if deleteError}<p class="err" role="alert">{deleteError}</p>{/if}
		<div class="actions">
			<Button onclick={cancelDelete} disabled={deleting}>{t('Vazgeç')}</Button>
			<button type="submit" class="danger solid" disabled={deleting} aria-busy={deleting}>
				{t('Kalıcı olarak sil')}
			</button>
		</div>
	</form>
</dialog>

<style>
	.mast {
		text-align: center;
		margin: 10px 0 18px;
	}
	.mast h1 {
		font-size: var(--fs-28);
		color: var(--accent);
	}
	.mast p {
		margin: 4px 0 0;
		min-height: 1.5em;
		font-style: italic;
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.eb {
		font: 600 var(--fs-14) var(--font-body);
		color: var(--muted);
		margin: 18px 0 6px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 52px;
		border-bottom: 1px solid var(--border);
		color: var(--text);
		text-decoration: none;
		overflow-wrap: anywhere;
	}
	.ch {
		margin-left: auto;
		color: var(--muted);
	}
	.accs {
		margin-top: 22px;
		border-top: 1px solid var(--border);
	}
	dialog h2 {
		font-size: var(--fs-18);
		margin-bottom: 10px;
	}
	.meta {
		color: var(--muted);
		font-size: var(--fs-14);
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
	.tag {
		font-size: var(--fs-12);
		font-weight: 600;
		padding: 2px 9px;
		border-radius: 99px;
		background: var(--bg);
		color: var(--text);
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0 0 14px;
	}
	legend {
		font-size: var(--fs-14);
		color: var(--muted);
		margin-bottom: 6px;
	}
	.seg {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		overflow: hidden;
		background: var(--bg);
	}
	.seg label {
		position: relative;
		border-right: 1px solid var(--border);
	}
	.seg label:last-child {
		border-right: 0;
	}
	.seg input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}
	.seg span {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 44px;
		font-size: var(--fs-14);
		font-weight: 500;
		color: var(--muted);
	}
	.swatches {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		justify-items: center;
	}
	.swatches label {
		position: relative;
		width: 100%;
		min-height: 44px;
		display: grid;
		place-items: center;
	}
	.swatches input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.sw {
		width: 32px;
		max-width: 100%;
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--light);
		pointer-events: none;
	}
	:global([data-theme='dark']) .sw {
		background: var(--dark);
	}
	.sw.pal,
	:global([data-theme='dark']) .sw.pal {
		background: conic-gradient(#e5484d, #f5a524, #e9d44a, #46a758, #12a5b8, #3e63dd, #8e4ec6, #e5484d);
	}
	.swatches input:checked + .pal {
		background: var(--accent);
	}
	.swatches input:checked + .sw {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.swatches input:focus-visible + .sw {
		outline: 2px solid var(--text);
		outline-offset: 2px;
	}
	.range {
		display: block;
		font-size: var(--fs-14);
		color: var(--muted);
		margin-top: 10px;
	}
	.range input {
		appearance: none;
		display: block;
		width: 100%;
		height: 22px;
		margin: 4px 0 0;
		border-radius: 11px;
		cursor: pointer;
	}
	.range .hue {
		background: linear-gradient(90deg, #cc3333, #cccc33, #33cc33, #33cccc, #3333cc, #cc33cc, #cc3333);
	}
	.range input::-webkit-slider-thumb {
		appearance: none;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: #fff;
		border: 3px solid #222;
	}
	.range input::-moz-range-thumb {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: #fff;
		border: 3px solid #222;
	}
	.seg input:checked + span {
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 600;
	}
	.seg input:focus-visible + span {
		outline: 2px solid var(--accent);
		outline-offset: -4px;
	}
	.hint {
		color: var(--muted);
		font-size: var(--fs-14);
		margin: 8px 0 14px;
	}
	.ok {
		color: var(--st-ok);
		font-size: var(--fs-14);
		margin: 8px 0 0;
	}
	.err {
		color: var(--st-no);
		font-size: var(--fs-14);
		margin: 8px 0 0;
	}
	.danger {
		min-height: 44px;
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--st-no);
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.danger.solid {
		flex: 1;
		min-height: 48px;
		border-radius: var(--r-sm);
		background: var(--st-no);
		color: var(--on-st);
		text-decoration: none;
	}
	dialog {
		width: min(440px, calc(100vw - 32px));
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		background: var(--bg);
		color: var(--text);
		padding: 20px;
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.45);
	}
	.actions {
		display: flex;
		gap: 10px;
		margin-top: 8px;
	}
	.actions :global(.btn) {
		flex: 1;
	}
	.tourb {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		width: 100%;
		min-height: var(--tap);
		margin-bottom: 12px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: none;
		font-weight: 600;
		cursor: pointer;
	}
</style>
