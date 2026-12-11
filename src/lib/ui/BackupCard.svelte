<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	// Profil > Yedek: JSON yedek indir/geri yükle, CSV indir/ekle. Modüller tıklanınca yüklenir.
	import Button from './Button.svelte';
	import ConfirmDialog from './ConfirmDialog.svelte';
	import type { BackupData } from '#lib/data/backup.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import { shelves } from '#lib/books/shelves.svelte.ts';
	import { notes } from '#lib/notes/store.svelte.ts';
	import { loans } from '#lib/loans/store.svelte.ts';

	let { uid, k = 0 }: { uid: string; k?: number } = $props();

	let online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);
	let note = $state<string | null>(null);
	let error = $state<string | null>(null);
	let busy = $state(false);
	let pending = $state<BackupData | null>(null);
	let pendingSkipped = $state(0);
	let confirm = $state<ConfirmDialog>();
	let jsonInput = $state<HTMLInputElement>();
	// Kayıtlar yüklenmeden indirilen yedek eksik olur; CSV'deki yinelenen kitaplar da tanınmaz.
	const ready = $derived(library.loaded && shelves.loaded && notes.loaded && loans.loaded);
	let csvInput = $state<HTMLInputElement>();

	const mods = () => Promise.all([import('#lib/data/backup.ts'), import('#lib/data/backup-io.ts')]);
	const stamp = () => new Date().toISOString().slice(0, 10);
	const total = (d: BackupData) =>
		d.books.length + d.shelves.length + d.notes.length + d.loans.length + d.people.length;

	function reset() {
		note = error = null;
	}

	async function downloadJson() {
		reset();
		const [b, io] = await mods();
		io.download(
			`kitapligim-yedek-${stamp()}.json`,
			JSON.stringify(b.makeBackup(io.collectBackup())),
			'application/json'
		);
	}

	async function downloadCsv() {
		reset();
		const [b, io] = await mods();
		const data = io.collectBackup();
		const books = data.books.filter((x) => !x.deletedAt);
		io.download(
			`kitapligim-kitaplar-${stamp()}.csv`,
			b.booksToCsv(books, data.shelves),
			'text/csv;charset=utf-8'
		);
	}

	async function pickJson(e: Event) {
		reset();
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		const [b] = await mods();
		const r = b.parseBackup(await file.text(), uid);
		if (!r.ok) {
			error = r.error;
			return;
		}
		pending = r.data;
		pendingSkipped = r.skipped;
		confirm?.open();
	}

	async function restore() {
		if (!pending) return;
		busy = true;
		try {
			const [, io] = await mods();
			const n = await io.restoreBackup(uid, pending);
			note =
				t('{n} kayıt geri yüklendi.', { n }) +
				(pendingSkipped ? ' ' + t('{n} kayıt okunamadığı için atlandı.', { n: pendingSkipped }) : '');
		} catch {
			error = t('Geri yükleme tamamlanamadı. Bağlantını kontrol edip tekrar dene.');
		} finally {
			busy = false;
			pending = null;
		}
	}

	async function pickCsv(e: Event) {
		reset();
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		const [b, io] = await mods();
		try {
			const parsed = b.parseBooksCsv(await file.text());
			const r = io.importBooks(uid, parsed.books);
			const parts = [`${r.added} kitap eklendi.`];
			if (r.duplicates) parts.push(t('{n} kitap zaten kitaplıkta olduğu için atlandı.', { n: r.duplicates }));
			if (parsed.skipped) parts.push(t('{n} satır okunamadı.', { n: parsed.skipped }));
			note = parts.join(' ');
		} catch (err) {
			error = err instanceof Error ? err.message : t('Bu dosya okunamadı.');
		}
	}
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<section class="card" style="--k:{k}" aria-labelledby="h-yedek">
	<h2 id="h-yedek">{t('Yedek')}</h2>
	<div class="grid">
		<Button onclick={downloadJson} disabled={!ready}>{t('Yedeği indir (JSON)')}</Button>
		<Button onclick={downloadCsv} disabled={!ready}>{t('Kitap listesini indir (CSV)')}</Button>
		<Button onclick={() => jsonInput?.click()} disabled={!online || busy} {busy}>
			{t('Yedekten geri yükle')}
		</Button>
		<Button onclick={() => csvInput?.click()} disabled={!ready}>{t("CSV'den kitap ekle")}</Button>
	</div>
	<input
		bind:this={jsonInput}
		class="file"
		type="file"
		accept="application/json,.json"
		aria-label={t('Yedek dosyası')}
		tabindex="-1"
		onchange={pickJson}
	/>
	<input
		bind:this={csvInput}
		class="file"
		type="file"
		accept="text/csv,.csv,.txt"
		aria-label={t('CSV dosyası')}
		tabindex="-1"
		onchange={pickCsv}
	/>
	{#if !ready}<p class="hint">{t('Kayıtlar yükleniyor…')}</p>{/if}
	{#if !online}<p class="hint">{t('Yedekten geri yüklemek için internet gerekiyor.')}</p>{/if}
	<p class="hint">
		{t('Yedek; kitapları, rafları, notları ve ödünç kayıtlarını içerir. Fotoğraf dosyaları girmez.')}
	</p>
	{#if note}<p class="ok" role="status">{note}</p>{/if}
	{#if error}<p class="err" role="alert">{error}</p>{/if}
</section>

<ConfirmDialog
	bind:this={confirm}
	title={t('Yedek geri yüklensin mi?')}
	body={pending
		? t(
				'Yedekteki {n} kayıt kitaplığına yazılacak. Aynı kayıtlar yedektekiyle değişir; hiçbir şey silinmez.',
				{ n: total(pending) }
			)
		: ''}
	confirmLabel={t('Geri yükle')}
	onconfirm={restore}
/>

<style>
	.card {
		border: 1px solid var(--border);
		border-radius: var(--r-lg);
		background: var(--surface);
		padding: 16px;
		margin-bottom: 14px;
	}
	h2 {
		font-size: var(--fs-18);
		margin-bottom: 10px;
	}
	.grid {
		display: grid;
		gap: 10px;
	}
	.file {
		display: none;
	}
	.hint {
		color: var(--muted);
		font-size: var(--fs-14);
		margin: 8px 0 0;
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
</style>
