<script lang="ts" module>
	import { t } from '#lib/i18n/index.ts';
	export interface NoteFormData {
		text: string;
		page: number | null;
		/** Kalan (kaldırılmamış) mevcut fotoğraflar. */
		keep: { path: string; url: string }[];
		files: File[];
	}
</script>

<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import Button from './Button.svelte';
	import { NOTE_LIMITS, noteInputError } from '#lib/notes/logic.ts';
	import { decodeImage } from '#lib/books/image.ts';

	let {
		pageCount = null,
		initial,
		onsubmit,
		ondelete
	}: {
		pageCount?: number | null;
		initial?: { text: string; page: number | null; photoPaths: string[]; photoUrls: string[] };
		onsubmit: (data: NoteFormData) => void | Promise<void>;
		ondelete?: () => void;
	} = $props();

	const init = (() => initial)();
	let text = $state(init?.text ?? '');
	let pageStr = $state(init?.page?.toString() ?? '');
	let keep = $state((init?.photoPaths ?? []).map((path, i) => ({ path, url: init?.photoUrls[i] ?? '' })));
	let files = $state<{ file: File; url: string }[]>([]);
	let errors = $state<{ text?: string; page?: string }>({});
	let photoError = $state('');
	let busy = $state(false);
	let online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);
	let offlineError = $state('');
	$effect(() => {
		if (online || !files.length) offlineError = '';
	});
	const room = $derived(NOTE_LIMITS.photos - keep.length - files.length);

	async function pick(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const picked = [...(input.files ?? [])];
		input.value = '';
		photoError = '';
		for (const file of picked) {
			if (NOTE_LIMITS.photos - keep.length - files.length <= 0) {
				photoError = t('Bir nota en çok 6 fotoğraf eklenebilir.');
				break;
			}
			try {
				(await decodeImage(file)).close();
			} catch {
				photoError = t('Bu fotoğraf biçimi desteklenmiyor. JPEG veya PNG dene.');
				continue;
			}
			files = [...files, { file, url: URL.createObjectURL(file) }];
		}
	}

	function dropNew(i: number) {
		URL.revokeObjectURL(files[i].url);
		files = files.filter((_, j) => j !== i);
	}

	onDestroy(() => files.forEach((f) => URL.revokeObjectURL(f.url)));

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		const raw = pageStr.trim();
		const page = raw === '' ? null : Number(raw);
		errors = noteInputError(
			text,
			page !== null && Number.isNaN(page) ? -1 : page,
			pageCount,
			keep.length + files.length
		);
		if (errors.text || errors.page) {
			await tick();
			document.getElementById(errors.text ? 'n-text' : 'n-page')?.focus();
			return;
		}
		if (!online && files.length) {
			offlineError = t(
				'İnternet yok: seçtiğin fotoğraflar yüklenemez. Fotoğrafları kaldır ya da bağlantıyı bekle.'
			);
			return;
		}
		busy = true;
		try {
			await onsubmit({ text: text.trim(), page, keep, files: files.map((f) => f.file) });
		} finally {
			busy = false;
		}
	}
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<form novalidate onsubmit={submit}>
	<div class="fld">
		<label for="n-text">{t('Not')}</label>
		<textarea
			id="n-text"
			rows="6"
			bind:value={text}
			maxlength={NOTE_LIMITS.text + 1}
			aria-invalid={errors.text ? 'true' : undefined}
			aria-describedby={errors.text ? 'n-text-err' : undefined}></textarea>
		{#if errors.text}<p class="err" id="n-text-err">{errors.text}</p>{/if}
	</div>

	<div class="fld">
		<label for="n-page">{t('Sayfa')}</label>
		<input
			id="n-page"
			class="pg"
			inputmode="numeric"
			bind:value={pageStr}
			aria-invalid={errors.page ? 'true' : undefined}
			aria-describedby={errors.page ? 'n-page-err' : undefined}
		/>
		{#if errors.page}<p class="err" id="n-page-err">{errors.page}</p>{/if}
	</div>

	<div class="fld">
		<label for="n-photo">{t('Fotoğraf ekle')}</label>
		{#if keep.length || files.length}
			<ul class="thumbs" aria-label={t('Fotoğraflar')}>
				{#each keep as p, i (p.path)}
					<li>
						<img src={p.url} alt={t('Fotoğraf {i}', { i: i + 1 })} />
						<button type="button" class="x" onclick={() => (keep = keep.filter((k) => k !== p))}>
							{t('Kaldır')}<span class="sr"> {t('fotoğraf {i}', { i: i + 1 })}</span>
						</button>
					</li>
				{/each}
				{#each files as f, i (f.url)}
					<li>
						<img src={f.url} alt={t('Eklenecek fotoğraf {i}', { i: i + 1 })} />
						<button type="button" class="x" onclick={() => dropNew(i)}>
							{t('Kaldır')}<span class="sr"> {t('eklenecek fotoğraf {i}', { i: i + 1 })}</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
		<input
			id="n-photo"
			type="file"
			accept="image/*"
			multiple
			disabled={!online || room <= 0}
			onchange={pick}
			aria-describedby={!online || photoError ? 'n-photo-msg' : undefined}
		/>
		{#if !online}
			<p class="hint" id="n-photo-msg">{t('Fotoğraf eklemek için internet gerekiyor.')}</p>
		{:else if photoError}
			<p class="err" id="n-photo-msg">{photoError}</p>
		{/if}
	</div>

	{#if offlineError}<p class="err" role="alert">{offlineError}</p>{/if}
	<div class="row">
		<Button type="submit" variant="primary" {busy}>{t('Kaydet')}</Button>
		{#if ondelete}<button type="button" class="danger" onclick={ondelete}>{t('Notu sil')}</button>{/if}
	</div>
</form>

<style>
	.fld {
		margin-bottom: 14px;
	}
	label {
		display: block;
		font-size: var(--fs-14);
		color: var(--muted);
		margin-bottom: 6px;
	}
	textarea,
	.pg {
		width: 100%;
		box-sizing: border-box;
		padding: 10px 12px;
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--text);
		font: var(--fs-16) / 1.5 var(--font-body);
	}
	textarea {
		resize: vertical;
		min-height: 140px;
	}
	.pg {
		width: 120px;
		min-height: 48px;
	}
	[aria-invalid='true'] {
		border-color: var(--st-no);
	}
	input[type='file'] {
		min-height: var(--tap);
		font: var(--fs-14) var(--font-body);
		color: var(--text);
	}
	.thumbs {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		list-style: none;
		margin: 0 0 8px;
		padding: 0;
	}
	.thumbs li {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
	}
	.thumbs img {
		width: 72px;
		height: 72px;
		object-fit: cover;
		border-radius: var(--r-sm);
	}
	.x {
		min-height: var(--tap);
		padding: 0 8px;
		border: 0;
		background: none;
		color: var(--warn);
		font: 600 var(--fs-12) var(--font-body);
		cursor: pointer;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.err {
		margin: 6px 0 0;
		font-size: var(--fs-14);
		color: var(--st-no);
	}
	.hint {
		margin: 6px 0 0;
		font-size: var(--fs-14);
		color: var(--muted);
	}
	.row {
		display: flex;
		gap: 12px;
		align-items: center;
		flex-wrap: wrap;
		margin-top: 20px;
	}
	.row :global(.btn) {
		flex: 1 1 160px;
	}
	.danger {
		min-height: var(--tap);
		padding: 0 16px;
		border: 1px solid var(--border);
		border-radius: var(--r-sm);
		background: none;
		color: var(--warn);
		font: 600 var(--fs-14) var(--font-body);
		cursor: pointer;
	}
</style>
