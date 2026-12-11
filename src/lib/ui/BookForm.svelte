<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import TextField from './TextField.svelte';
	import Button from './Button.svelte';
	import StatusPicker from './StatusPicker.svelte';
	import type { BookInput, BookStatus } from '#lib/books/model.ts';
	import { validateBookInput, type FieldErrors } from '#lib/books/validate.ts';
	import { dateToField, formToInput, splitAuthors } from '#lib/books/form.ts';
	import { decodeImage } from '#lib/books/image.ts';

	let {
		initial,
		shelves = [],
		added,
		submitLabel = t('Kaydet'),
		duplicateOf,
		onsubmit
	}: {
		initial?: BookInput;
		shelves?: { id: string; name: string }[];
		/** Var olan kitapta gösterilecek eklenme günü (elle verilmemişse kayıt tarihi). */
		added?: Date | null;
		submitLabel?: string;
		/** Aynı ISBN'li kitap kitaplıkta varsa onu döner (uyarı gösterilir, kayıt engellenmez). */
		duplicateOf?: (isbn: string) => { id: string; title: string } | null;
		onsubmit: (data: BookInput, coverFile: File | null) => void | Promise<void>;
	} = $props();

	// Form, açıldığı andaki değerlerle başlar (sonraki uzak değişiklikler yazılanı ezmez).
	const init = (() => initial)();
	let title = $state(init?.title ?? '');
	let authors = $state(init?.authors.join(', ') ?? '');
	let publisher = $state(init?.publisher ?? '');
	let isbn = $state(init?.isbn ?? '');
	let pageCount = $state(init?.pageCount?.toString() ?? '');
	let currentPage = $state(init?.currentPage?.toString() ?? '');
	let status = $state<BookStatus>(init?.status ?? 'unread');
	let startedAt = $state(dateToField(init?.startedAt ?? null));
	let finishedAt = $state(dateToField(init?.finishedAt ?? null));
	let shelfIds = $state<string[]>(init?.shelfIds ?? []);
	let link = $state(init?.link1000kitap ?? '');
	const addedInit = (() => added)();
	let addedAt = $state(dateToField(init?.addedAt ?? addedInit ?? new Date()));
	let errors = $state<FieldErrors>({});
	let coverFile = $state<File | null>(null);
	let coverPreview = $state('');
	let coverError = $state('');
	let online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);

	async function pickCover(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0] ?? null;
		coverError = '';
		if (coverPreview) URL.revokeObjectURL(coverPreview);
		coverPreview = '';
		coverFile = null;
		if (!file) return;
		try {
			(await decodeImage(file)).close();
		} catch {
			coverError = t('Bu fotoğraf biçimi desteklenmiyor. JPEG veya PNG dene.');
			input.value = '';
			return;
		}
		coverFile = file;
		coverPreview = URL.createObjectURL(file);
	}
	$effect(() => () => {
		if (coverPreview) URL.revokeObjectURL(coverPreview);
	});
	let busy = $state(false);

	const authorChips = $derived(splitAuthors(authors));
	const dup = $derived(duplicateOf?.(isbn) ?? null);
	const today = () => dateToField(new Date());

	function pickStatus(s: BookStatus) {
		status = s;
		if (s === 'reading' && !startedAt) startedAt = today();
		if (s === 'read' && !finishedAt) finishedAt = today();
	}

	/** Alan sırası: ilk hatalı alana odaklanmak için. */
	const ORDER: (keyof BookInput)[] = [
		'title',
		'authors',
		'publisher',
		'isbn',
		'pageCount',
		'currentPage',
		'startedAt',
		'finishedAt',
		'link1000kitap'
	];

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		const res = validateBookInput(
			formToInput(
				{
					title,
					authors,
					publisher,
					isbn,
					pageCount,
					currentPage,
					status,
					startedAt,
					finishedAt,
					shelfIds,
					link,
					// Dokunulmadıysa boş: kayıt tarihi geçerli kalır.
					addedAt:
						addedAt === dateToField(init?.addedAt ?? added ?? new Date()) && !init?.addedAt ? '' : addedAt
				},
				init
			)
		);
		if (!res.ok) {
			errors = res.errors;
			await tick();
			const first = ORDER.find((k) => errors[k]);
			document.getElementById(`f-${first}`)?.focus();
			return;
		}
		errors = {};
		busy = true;
		try {
			await onsubmit(res.data, online ? coverFile : null);
		} finally {
			busy = false;
		}
	}

	function toggleShelf(id: string) {
		shelfIds = shelfIds.includes(id) ? shelfIds.filter((x) => x !== id) : [...shelfIds, id];
	}
</script>

<svelte:window ononline={() => (online = true)} onoffline={() => (online = false)} />

<form novalidate onsubmit={submit}>
	<TextField id="f-title" label={t('Kitap adı')} bind:value={title} error={errors.title} autocomplete="off" />
	<TextField
		id="f-authors"
		label={t('Yazarlar')}
		bind:value={authors}
		error={errors.authors}
		autocomplete="off"
		placeholder={t('Birden çok yazarı virgülle ayır')}
	/>
	{#if authorChips.length > 1}
		<ul class="chips" aria-label={t('Yazarlar')}>
			{#each authorChips as a, i (i)}<li>{a}</li>{/each}
		</ul>
	{/if}
	<TextField id="f-publisher" label={t('Yayınevi')} bind:value={publisher} error={errors.publisher} />
	<div class="two">
		<TextField id="f-isbn" label={t('ISBN')} bind:value={isbn} error={errors.isbn} inputmode="numeric" />
		<TextField
			id="f-pageCount"
			label={t('Sayfa sayısı')}
			bind:value={pageCount}
			error={errors.pageCount}
			inputmode="numeric"
		/>
	</div>
	{#if dup}
		<p class="dup" role="status">
			{t('Bu kitap zaten kitaplığında:')}
			<a href={resolve('/(app)/kitap/[id]', { id: dup.id })}>{dup.title}</a>
		</p>
	{/if}

	<p class="lbl">{t('Durum')}</p>
	<StatusPicker value={status} onchange={pickStatus} />

	{#if status === 'reading'}
		<TextField
			id="f-currentPage"
			label={t('Kaldığın sayfa')}
			bind:value={currentPage}
			error={errors.currentPage}
			inputmode="numeric"
		/>
	{/if}
	{#if status !== 'unread'}
		<div class="two">
			<div class="fld">
				<label for="f-startedAt">{t('Başlama tarihi')}</label>
				<input id="f-startedAt" type="date" bind:value={startedAt} max={today()} />
			</div>
			{#if status === 'read'}
				<div class="fld">
					<label for="f-finishedAt">{t('Bitiş tarihi')}</label>
					<input
						id="f-finishedAt"
						type="date"
						bind:value={finishedAt}
						max={today()}
						aria-invalid={errors.finishedAt ? 'true' : undefined}
						aria-describedby={errors.finishedAt ? 'f-finishedAt-err' : undefined}
					/>
					{#if errors.finishedAt}<p class="err" id="f-finishedAt-err">{errors.finishedAt}</p>{/if}
				</div>
			{/if}
		</div>
	{/if}

	{#if shelves.length}
		<fieldset>
			<legend class="lbl">{t('Raflar')}</legend>
			<div class="shelves">
				{#each shelves as s (s.id)}
					<label class="shelf">
						<input type="checkbox" checked={shelfIds.includes(s.id)} onchange={() => toggleShelf(s.id)} />
						<span>{s.name}</span>
					</label>
				{/each}
			</div>
		</fieldset>
	{/if}

	<div class="fld">
		<label for="f-addedAt">{t('Eklenme tarihi')}</label>
		<input id="f-addedAt" type="date" bind:value={addedAt} max={today()} />
	</div>

	<TextField
		id="f-link1000kitap"
		label={t('1000Kitap bağlantısı')}
		bind:value={link}
		error={errors.link1000kitap}
		inputmode="url"
		placeholder={t('https://1000kitap.com/kitap/...')}
	/>

	<div class="fld">
		<label for="f-cover">{t('Kapak fotoğrafı')}</label>
		<div class="cover">
			{#if coverPreview}<img src={coverPreview} alt={t('Seçilen kapak')} />{/if}
			<input
				id="f-cover"
				type="file"
				accept="image/*"
				disabled={!online}
				onchange={pickCover}
				aria-describedby={!online || coverError ? 'f-cover-msg' : undefined}
			/>
		</div>
		{#if !online}
			<p class="hint" id="f-cover-msg">{t('Kapak eklemek için internet gerekiyor.')}</p>
		{:else if coverError}
			<p class="err" id="f-cover-msg">{coverError}</p>
		{/if}
	</div>

	<div class="submit"><Button type="submit" variant="primary" {busy}>{submitLabel}</Button></div>
</form>

<style>
	.two {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.lbl {
		font-size: var(--fs-14);
		color: var(--muted);
		margin: 0 0 6px;
		padding: 0;
	}
	.dup {
		margin: -4px 0 14px;
		padding: 10px 12px;
		border-radius: var(--r-sm);
		background: var(--warn-bg);
		color: var(--text);
		font-size: var(--fs-14);
	}
	.dup a {
		color: inherit;
		font-weight: 600;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		list-style: none;
		margin: -6px 0 14px;
		padding: 0;
	}
	.chips li {
		padding: 2px 10px;
		border-radius: 99px;
		background: var(--surface);
		border: 1px solid var(--border);
		font-size: var(--fs-14);
	}
	.fld {
		margin-bottom: 14px;
	}
	.fld label {
		display: block;
		font-size: var(--fs-14);
		color: var(--muted);
		margin-bottom: 6px;
	}
	.fld input {
		width: 100%;
		min-height: 48px;
		padding: 0 12px;
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--text);
		font: var(--fs-16) var(--font-body);
	}
	.err {
		margin: 6px 0 0;
		font-size: var(--fs-14);
		color: var(--st-no);
	}
	fieldset {
		border: 0;
		margin: 0 0 14px;
		padding: 0;
	}
	.shelves {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.shelf {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: var(--tap);
		padding: 0 14px;
		border-radius: 99px;
		border: 1px solid var(--border);
		cursor: pointer;
	}
	.shelf:has(input:checked) {
		background: var(--chip-on-bg);
		border-color: var(--chip-on-bg);
		color: var(--chip-on-fg);
	}
	.shelf input {
		accent-color: var(--accent);
	}
	.cover {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.cover img {
		width: 44px;
		height: 64px;
		object-fit: cover;
		border-radius: 3px;
	}
	.cover input {
		min-height: var(--tap);
		font: var(--fs-14) var(--font-body);
		color: var(--text);
	}
	.hint {
		margin: 6px 0 0;
		font-size: var(--fs-14);
		color: var(--muted);
	}
	/* Görünüme kaydırılan alan, alt sekme çubuğu ve yapışık Kaydet çubuğunun altında kalmasın.
	   (html'e scroll-padding verilmez: yapışık düğmenin kendisini kaydırırken sayfa yerinde durmaz.) */
	form :global(:is(input, select, textarea, button[type='button'])) {
		scroll-margin-bottom: calc(150px + env(safe-area-inset-bottom));
	}
	@media (min-width: 1024px) {
		form :global(:is(input, select, textarea, button[type='button'])) {
			scroll-margin-bottom: 80px;
		}
	}
	/* Uzun formda Kaydet hep erişilebilir: telefonda alt sekme çubuğunun hemen üstünde yapışık. */
	.submit {
		position: sticky;
		bottom: calc(72px + env(safe-area-inset-bottom));
		z-index: 5;
		margin-top: 20px;
		padding: 10px 0;
		background: var(--bg);
	}
	@media (min-width: 1024px) {
		.submit {
			bottom: 0;
		}
	}
</style>
