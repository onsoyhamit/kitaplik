<script lang="ts">
	import { resolve } from '$app/paths';
	import Icon from '#lib/ui/Icon.svelte';
	import TextField from '#lib/ui/TextField.svelte';
	import Button from '#lib/ui/Button.svelte';
	import ConfirmDialog from '#lib/ui/ConfirmDialog.svelte';
	import { showToast } from '#lib/ui/toast.svelte.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { library } from '#lib/books/store.svelte.ts';
	import {
		createShelf,
		deleteShelf,
		moveShelf,
		renameShelf,
		shelves,
		type Shelf
	} from '#lib/books/shelves.svelte.ts';
	import { shelfNameError } from '#lib/books/shelves-logic.ts';

	const uid = $derived(session.user?.uid ?? '');
	const counts = $derived.by(() => {
		const c: Record<string, number> = {};
		for (const b of library.books) if (!b.deletedAt) for (const s of b.shelfIds) c[s] = (c[s] ?? 0) + 1;
		return c;
	});

	let newName = $state('');
	let newError = $state<string | null>(null);
	let editing = $state<string | null>(null);
	let editName = $state('');
	let editError = $state<string | null>(null);
	let target = $state<Shelf | null>(null);
	let confirm = $state<ReturnType<typeof ConfirmDialog>>();

	const failed = (e: unknown) => {
		console.warn('Raf işlemi yapılamadı.', e);
		showToast({ message: 'İşlem yapılamadı. Bağlantını kontrol edip tekrar dene.' });
	};

	function add(e: SubmitEvent) {
		e.preventDefault();
		newError = shelfNameError(newName) ?? null;
		if (newError) return document.getElementById('f-new')?.focus();
		createShelf(uid, newName).catch(failed);
		newName = '';
	}

	function startEdit(s: Shelf) {
		editing = s.id;
		editName = s.name;
		editError = null;
	}

	function saveEdit(e: SubmitEvent, s: Shelf) {
		e.preventDefault();
		editError = shelfNameError(editName) ?? null;
		if (editError) return;
		if (editName.trim() !== s.name) renameShelf(uid, s.id, editName).catch(failed);
		editing = null;
	}

	function askDelete(s: Shelf) {
		target = s;
		confirm?.open();
	}

	function doDelete() {
		if (target) deleteShelf(uid, target.id, library.books).catch(failed);
	}
</script>

<svelte:head><title>Raflar · Kitaplığım</title></svelte:head>

<div class="dh">
	<a class="ib" href={resolve('/(app)/profil')} aria-label="Geri"><Icon name="back" /></a>
</div>
<h1>Raflar</h1>
<p class="muted">Kitaplarını raflara ayır; listede rafa göre süzebilirsin.</p>

<form class="add" onsubmit={add} novalidate>
	<TextField
		id="f-new"
		label="Yeni raf"
		bind:value={newName}
		error={newError}
		maxlength={60}
		autocomplete="off"
	/>
	<Button type="submit" variant="primary">Raf ekle</Button>
</form>

{#if shelves.loaded && shelves.list.length === 0}
	<p class="none">Henüz raf yok.</p>
{:else}
	<ul class="list">
		{#each shelves.list as s, i (s.id)}
			<li class="row">
				{#if editing === s.id}
					<form class="edit" onsubmit={(e) => saveEdit(e, s)} novalidate>
						<TextField label="Rafın yeni adı" bind:value={editName} error={editError} autocomplete="off" />
						<div class="eacts">
							<Button onclick={() => (editing = null)}>Vazgeç</Button>
							<Button type="submit" variant="primary">Kaydet</Button>
						</div>
					</form>
				{:else}
					<div class="bt">
						<p class="t">{s.name}</p>
						<p class="d">{counts[s.id] ?? 0} kitap</p>
					</div>
					<div class="acts">
						<button
							type="button"
							class="ic"
							aria-label="{s.name} rafını yukarı taşı"
							disabled={i === 0}
							onclick={() => moveShelf(uid, shelves.list, s.id, -1).catch(failed)}
						>
							↑
						</button>
						<button
							type="button"
							class="ic"
							aria-label="{s.name} rafını aşağı taşı"
							disabled={i === shelves.list.length - 1}
							onclick={() => moveShelf(uid, shelves.list, s.id, 1).catch(failed)}
						>
							↓
						</button>
						<button
							type="button"
							class="ic"
							aria-label="{s.name} rafının adını değiştir"
							onclick={() => startEdit(s)}
						>
							<Icon name="edit" size={20} />
						</button>
						<button
							type="button"
							class="ic warn"
							aria-label="{s.name} rafını sil"
							onclick={() => askDelete(s)}
						>
							<Icon name="trash" size={20} />
						</button>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<ConfirmDialog
	bind:this={confirm}
	title="“{target?.name ?? ''}” rafı silinsin mi?"
	body="Raftaki kitaplar silinmez, yalnız bu raftan çıkarılır."
	confirmLabel="Rafı sil"
	onconfirm={doDelete}
/>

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
	.muted {
		color: var(--muted);
		margin: 0 0 16px;
	}
	.add {
		margin-bottom: 12px;
	}
	.none {
		text-align: center;
		color: var(--muted);
		margin-top: 24px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 0;
		border-bottom: 1px solid var(--border);
	}
	.bt {
		flex: 1;
		min-width: 0;
	}
	.t {
		margin: 0;
		font-weight: 600;
	}
	.d {
		margin: 2px 0 0;
		font-size: var(--fs-12);
		color: var(--muted);
	}
	.acts {
		display: flex;
		gap: 2px;
	}
	.ic {
		width: var(--tap);
		height: var(--tap);
		border: 0;
		border-radius: var(--r-sm);
		background: none;
		color: var(--text);
		font-size: var(--fs-18);
		display: grid;
		place-content: center;
		cursor: pointer;
	}
	.ic:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.ic.warn {
		color: var(--warn);
	}
	.edit {
		flex: 1;
	}
	.eacts {
		display: flex;
		gap: 10px;
	}
</style>
