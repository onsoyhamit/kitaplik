<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { preloadDetail } from '#lib/ui/preload-detail.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount, tick } from 'svelte';
	import Button from '#lib/ui/Button.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import TextField from '#lib/ui/TextField.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { bookById, library } from '#lib/books/store.svelte.ts';
	import { dateToField, fieldToDate } from '#lib/books/form.ts';
	import { loans } from '#lib/loans/store.svelte.ts';
	import {
		activeLoanFor,
		findPerson,
		LOAN_LIMITS,
		personNameError,
		suggestPeople
	} from '#lib/loans/logic.ts';

	onMount(() => {
		void import('firebase/firestore').catch(() => {});
		// Kaydedince açılacak sayfanın kodu şimdi insin: bağlantı koparsa da açılabilsin.
		preloadDetail();
	});

	const id = $derived(page.params.id ?? '');
	const book = $derived.by(() => {
		const b = bookById(id);
		return b && !b.deletedAt ? b : undefined;
	});
	const active = $derived(activeLoanFor(loans.list, id));
	const activeName = $derived(active ? (loans.people.find((p) => p.id === active.personId)?.name ?? '') : '');

	let direction = $state<'out' | 'in'>(page.url.searchParams.get('tur') === 'al' ? 'in' : 'out');
	const borrowing = $derived(direction === 'in');
	const heading = $derived(borrowing ? t('Ödünç al') : t('Ödünç ver'));
	let name = $state('');
	let lentAt = $state(dateToField(new Date()));
	let dueAt = $state('');
	let note = $state('');
	let errors = $state<{ name?: string; lentAt?: string; dueAt?: string; note?: string }>({});
	let busy = $state(false);

	const exact = $derived(findPerson(loans.people, name));
	const suggestions = $derived(
		suggestPeople(loans.people, loans.list, name).filter((p) => p.id !== exact?.id)
	);

	async function pickPerson(n: string) {
		name = n;
		errors = { ...errors, name: undefined };
		await tick();
		document.getElementById('l-due')?.focus();
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		const uid = session.user?.uid;
		if (!uid) return;
		const lent = fieldToDate(lentAt);
		const due = fieldToDate(dueAt);
		const next: typeof errors = {};
		const ne = personNameError(name, direction);
		if (ne) next.name = ne;
		if (!lent) next.lentAt = borrowing ? t('Aldığın günü seç.') : t('Verdiğin günü seç.');
		else if (lent.getTime() > Date.now())
			next.lentAt = borrowing
				? t('Aldığın gün ileri bir tarih olamaz.')
				: t('Verdiğin gün ileri bir tarih olamaz.');
		if (dueAt.trim() && !due) next.dueAt = t('Tarih geçerli görünmüyor.');
		else if (due && lent && due < lent)
			next.dueAt = borrowing
				? t('İade tarihi aldığın günden önce olamaz.')
				: t('İade tarihi verdiğin günden önce olamaz.');
		if (note.length > LOAN_LIMITS.note) next.note = t('Not en fazla 500 karakter olabilir.');
		errors = next;
		const first = Object.keys(next)[0];
		if (first) {
			await tick();
			document
				.getElementById(`l-${first === 'lentAt' ? 'lent' : first === 'dueAt' ? 'due' : first}`)
				?.focus();
			return;
		}
		busy = true;
		try {
			const store = await import('#lib/loans/store.svelte.ts');
			// Beklenmez: çevrimdışıyken yazma kuyruğa girer, ödünç yerelde hemen görünür.
			store.lendBook(uid, { bookId: id, name, lentAt: lent!, dueAt: due, note, direction }).catch((err) => {
				console.warn('Ödünç kaydedilemedi.', err);
				showToast({ message: t('Ödünç kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
			});
			await goto(resolve('/(app)/kitap/[id]', { id }), { replaceState: true });
		} finally {
			busy = false;
		}
	}

	function giveBack() {
		const uid = session.user?.uid;
		const l = active;
		if (!uid || !l) return;
		import('#lib/loans/store.svelte.ts')
			.then((m) => m.returnLoan(uid, l.id, new Date()))
			.catch((err) => {
				console.warn('İade kaydedilemedi.', err);
				showToast({ message: t('Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.') });
			});
	}
</script>

<svelte:head><title>{heading} · {book?.title ?? t('Kitap')} · Kitaplığım</title></svelte:head>

<div class="dh">
	<a class="ib" href={resolve('/(app)/kitap/[id]', { id })} aria-label={t('Vazgeç')}><Icon name="back" /></a>
</div>

{#if book}
	<h1>{heading}</h1>
	<p class="bk">{book.title}</p>
	{#if active}
		<p class="busy">
			{t('Bu kitap şu an ödünçte:')}
			{activeName}{active.direction === 'in' ? t(t(' (aldın)')) : ''}
		</p>
		<p class="muted">{t('Yeni kayıttan önce bu ödüncü kapat.')}</p>
		<Button onclick={giveBack}>{active.direction === 'in' ? t('Geri verdim') : t('Geri geldi')}</Button>
	{:else if loans.loaded}
		<form novalidate onsubmit={save}>
			<div class="dir" role="group" aria-label={t('Ödünç türü')}>
				<button type="button" aria-pressed={!borrowing} onclick={() => (direction = 'out')}>
					{t('Veriyorum')}
				</button>
				<button type="button" aria-pressed={borrowing} onclick={() => (direction = 'in')}>
					{t('Alıyorum')}
				</button>
			</div>
			<TextField
				id="l-name"
				label={borrowing ? t('Kimden') : t('Kime')}
				bind:value={name}
				error={errors.name}
				autocomplete="off"
				maxlength={LOAN_LIMITS.name + 1}
			/>
			{#if suggestions.length}
				<div class="sug" role="group" aria-label={t('Önceki kişiler')}>
					{#each suggestions as p (p.id)}
						<button type="button" class="chip" onclick={() => pickPerson(p.name)}>{p.name}</button>
					{/each}
				</div>
			{/if}
			<div class="two">
				<div class="fld">
					<label for="l-lent">{borrowing ? t('Aldığın gün') : t('Verdiğin gün')}</label>
					<input
						id="l-lent"
						type="date"
						bind:value={lentAt}
						max={dateToField(new Date())}
						aria-invalid={errors.lentAt ? 'true' : undefined}
						aria-describedby={errors.lentAt ? 'l-lent-err' : undefined}
					/>
					{#if errors.lentAt}<p class="err" id="l-lent-err">{errors.lentAt}</p>{/if}
				</div>
				<div class="fld">
					<label for="l-due">{t('İade tarihi (isteğe bağlı)')}</label>
					<input
						id="l-due"
						type="date"
						bind:value={dueAt}
						min={lentAt}
						aria-invalid={errors.dueAt ? 'true' : undefined}
						aria-describedby={errors.dueAt ? 'l-due-err' : undefined}
					/>
					{#if errors.dueAt}<p class="err" id="l-due-err">{errors.dueAt}</p>{/if}
				</div>
			</div>
			<TextField id="l-note" label={t('Not (isteğe bağlı)')} bind:value={note} error={errors.note} />
			<div class="submit"><Button type="submit" variant="primary" {busy}>{t('Kaydet')}</Button></div>
		</form>
	{/if}
{:else if library.loaded}
	<section class="nf">
		<h1>{t('Bu kitap bulunamadı')}</h1>
		<a href={resolve('/(app)/kutuphane')}>{t('Kitaplara dön')}</a>
	</section>
{/if}

<style>
	.dh {
		margin-bottom: 6px;
	}
	.ib {
		width: var(--tap);
		height: var(--tap);
		border-radius: var(--r-sm);
		display: grid;
		place-content: center;
		color: var(--text);
	}
	h1 {
		font-size: var(--fs-28);
		margin: 0 0 4px;
	}
	.bk,
	.muted {
		color: var(--muted);
		margin: 0 0 16px;
	}
	.busy {
		font-weight: 600;
		margin: 0 0 4px;
	}
	.dir {
		display: grid;
		grid-template-columns: 1fr 1fr;
		margin-bottom: 14px;
	}
	.dir button {
		min-height: var(--tap);
		border: 1px solid var(--border);
		background: none;
		color: var(--muted);
		font: 600 var(--fs-14) var(--font-body);
		cursor: pointer;
	}
	.dir button[aria-pressed='true'] {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--on-accent);
	}
	.sug {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: -4px 0 14px;
	}
	.chip {
		min-height: var(--tap);
		padding: 0 14px;
		border-radius: 99px;
		border: 1px solid var(--border);
		background: none;
		color: var(--text);
		font: var(--fs-14) var(--font-body);
		cursor: pointer;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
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
		box-sizing: border-box;
		min-height: 48px;
		padding: 0 12px;
		border-radius: var(--r-sm);
		border: 1px solid var(--border);
		background: var(--surface);
		color: var(--text);
		font: var(--fs-16) var(--font-body);
	}
	[aria-invalid='true'] {
		border-color: var(--st-no);
	}
	.err {
		margin: 6px 0 0;
		font-size: var(--fs-14);
		color: var(--st-no);
	}
	.submit {
		margin-top: 20px;
	}
	.nf a {
		display: inline-flex;
		align-items: center;
		min-height: var(--tap);
		color: var(--accent);
		font-weight: 600;
	}
</style>
