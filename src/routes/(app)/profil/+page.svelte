<script lang="ts">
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
	import BackupCard from '#lib/ui/BackupCard.svelte';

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
	import { resolve } from '$app/paths';
	import { library } from '#lib/books/store.svelte.ts';

	const trashCount = $derived(library.books.filter((b) => b.deletedAt).length);

	const THEME_OPTIONS: { value: Theme; label: string }[] = [
		{ value: 'system', label: 'Sistem' },
		{ value: 'light', label: 'Açık' },
		{ value: 'dark', label: 'Koyu' }
	];
	const ACCENT_OPTIONS: { value: Accent; label: string }[] = [
		{ value: 'teal', label: 'Deniz' },
		{ value: 'amber', label: 'Kehribar' },
		{ value: 'forest', label: 'Orman' }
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

	function saveName(e: SubmitEvent) {
		e.preventDefault();
		nameError = nameNote = null;
		if (!name.trim()) {
			nameError = 'Adını yaz.';
			return;
		}
		// Çevrimdışıyken yazma bağlantı gelince gider; o zamana kadar "Kaydediliyor…" kalır.
		nameNote = 'Kaydediliyor…';
		nameTouched = false;
		writer()
			.then((m) => m.updateDisplayName(uid, name))
			.then(() => (nameNote = 'Kaydedildi.'))
			.catch(() => {
				nameNote = null;
				nameError = 'Kaydedilemedi. Tekrar dene.';
			});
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
				settingsError = 'Ayar bu cihazda uygulandı ama hesaba kaydedilemedi.';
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

<svelte:head><title>Profil · Kitaplığım</title></svelte:head>

<div class="stg">
	<h1 style="--k:0">Profil</h1>

	<section class="card" style="--k:1" aria-labelledby="h-hesap">
		<h2 id="h-hesap">Hesap</h2>
		<p class="meta">
			{session.user?.email}
			<span class="tag">{method === 'google' ? 'Google ile' : 'E-posta ile'}</span>
		</p>
		<form onsubmit={saveName} novalidate class="name">
			<TextField
				label="Adın"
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
			<Button type="submit">Adı kaydet</Button>
			{#if nameNote}<p class="ok" role="status">{nameNote}</p>{/if}
		</form>
	</section>

	<section class="card" style="--k:2" aria-labelledby="h-gorunum">
		<h2 id="h-gorunum">Görünüm</h2>
		<fieldset>
			<legend>Tema</legend>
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
			<legend>Vurgu rengi</legend>
			<div class="seg">
				{#each ACCENT_OPTIONS as o (o.value)}
					<label>
						<input
							type="radio"
							name="accent"
							value={o.value}
							checked={(settings.accent ?? 'teal') === o.value}
							onchange={() => change({ accent: o.value })}
						/>
						<span><i class="sw" data-accent={o.value} aria-hidden="true"></i>{o.label}</span>
					</label>
				{/each}
			</div>
		</fieldset>
		<fieldset>
			<legend>Yazı boyutu</legend>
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
	</section>

	<section class="card" style="--k:3" aria-labelledby="h-kitaplik">
		<h2 id="h-kitaplik">Kitaplık</h2>
		<a class="link" href={resolve('/(app)/raflar')}>Raflar</a>
		<a class="link" href={resolve('/(app)/cop')}>Çöp kutusu · {trashCount}</a>
	</section>

	<BackupCard {uid} k={4} />

	<section class="card" style="--k:5" aria-labelledby="h-oturum">
		<h2 id="h-oturum">Oturum</h2>
		<Button busy={checkingOut} onclick={signOutSafely}>Çıkış yap</Button>
		<p class="hint">Çıkışta bu cihazdaki kayıtlı kopya da silinir.</p>
		<button type="button" class="danger" onclick={openDelete}>Hesabımı ve tüm verilerimi sil</button>
	</section>
</div>

<ConfirmDialog
	bind:this={unsentDialog}
	title="Henüz gönderilmemiş değişiklikler var"
	body="Bu cihazda internete bağlanınca gönderilecek değişiklikler var. Şimdi çıkarsan kaybolurlar. Önce bağlantının gelmesini bekle."
	confirmLabel="Yine de çıkış yap"
	onconfirm={async () => {
		await signOutAndClear();
	}}
/>

<dialog bind:this={dialog} aria-labelledby="h-sil" onclose={() => (session.pendingDelete = false)}>
	<form onsubmit={confirmDelete} novalidate>
		<h2 id="h-sil">Hesap kalıcı olarak silinsin mi?</h2>
		<p>
			Kitapların, notların, ödünç kayıtların ve eski sürümden kalan verilerin dahil her şey silinir. Bu işlem
			geri alınamaz.
		</p>
		{#if session.pendingDelete}
			<p class="hint">Google ile kimliğin doğrulandı. Silmeyi tamamlamak için onayla.</p>
		{:else if method === 'password'}
			<PasswordField label="Onay için şifren" bind:value={password} />
		{:else}
			<p class="hint">Onay için Google hesabınla yeniden giriş penceresi açılacak.</p>
		{/if}
		{#if deleteError}<p class="err" role="alert">{deleteError}</p>{/if}
		<div class="actions">
			<Button onclick={cancelDelete} disabled={deleting}>Vazgeç</Button>
			<button type="submit" class="danger solid" disabled={deleting} aria-busy={deleting}>
				Kalıcı olarak sil
			</button>
		</div>
	</form>
</dialog>

<style>
	h1 {
		font-size: var(--fs-28);
		margin: 6px 0 16px;
	}
	.link {
		display: flex;
		align-items: center;
		min-height: var(--tap);
		color: var(--accent);
		font-weight: 600;
	}
	.card {
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		background: var(--surface);
		padding: 16px;
		margin-bottom: 14px;
	}
	.card h2,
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
	.card :global(.box) {
		background: var(--bg);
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
	.sw {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		box-shadow: 0 0 0 1px var(--bg);
	}
	.sw[data-accent='teal'] {
		background: #2f6d78;
	}
	.sw[data-accent='amber'] {
		background: #8a4a0f;
	}
	.sw[data-accent='forest'] {
		background: #2e6b45;
	}
	:global([data-theme='dark']) .sw[data-accent='teal'] {
		background: #8fd0e0;
	}
	:global([data-theme='dark']) .sw[data-accent='amber'] {
		background: #f0b866;
	}
	:global([data-theme='dark']) .sw[data-accent='forest'] {
		background: #8ed3a5;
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
</style>
