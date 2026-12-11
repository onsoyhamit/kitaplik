<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	// 1.x "Veriler" araçları: eksik kapakları ve ISBN'leri katalogdan toplu bulma.
	import Button from './Button.svelte';
	import { library } from '#lib/books/store.svelte.ts';
	import { isMissing, fillMissing, type FillKind } from '#lib/catalog/fill.ts';

	let { uid }: { uid: string } = $props();

	let running = $state<FillKind | null>(null);
	let stop = false;
	let note = $state('');
	const noCover = $derived(library.books.filter((b) => isMissing(b, 'cover')).length);
	const noIsbn = $derived(library.books.filter((b) => isMissing(b, 'isbn')).length);

	// Sayfadan çıkılırsa tarama da durur.
	$effect(() => () => {
		stop = true;
	});

	async function run(kind: FillKind) {
		running = kind;
		stop = false;
		note = t('Aranıyor…');
		const what = kind === 'isbn' ? 'ISBN' : 'kapak';
		try {
			const [{ searchCatalog }, { updateBook }] = await Promise.all([
				import('#lib/catalog/lookup.ts'),
				import('#lib/books/write.ts')
			]);
			const r = await fillMissing([...library.books], kind, {
				search: searchCatalog,
				save: async (id, patch) => {
					// Beklenmez: çevrimdışıyken yazma kuyruğa girer.
					updateBook(uid, id, patch).catch((e) => console.warn('Kitap güncellenemedi.', e));
				},
				stopped: () => stop,
				progress: (p) => (note = `${p.done} / ${p.total} kontrol edildi · ${p.found} ${what} bulundu`),
				pause: () => new Promise((res) => setTimeout(res, 700))
			});
			note = `${stop ? t('Arama durduruldu. ') : ''}${r.done} kitap kontrol edildi · ${r.found} ${what} bulundu.${
				kind === 'isbn' && r.found
					? t(' Bulunan ISBN senin baskınla eşleşmeyebilir; barkodla karşılaştır.')
					: ''
			}`;
		} catch (e) {
			console.warn('Toplu arama yapılamadı.', e);
			note = t('Arama yapılamadı. Bağlantını kontrol edip tekrar dene.');
		} finally {
			running = null;
		}
	}
</script>

<div class="tools">
	<Button onclick={() => run('cover')} disabled={!!running || !noCover}>
		{t('Eksik kapakları bul ({n})', { n: noCover })}
	</Button>
	<Button onclick={() => run('isbn')} disabled={!!running || !noIsbn}>
		{t("Eksik ISBN'leri bul ({n})", { n: noIsbn })}
	</Button>
	{#if running}<Button onclick={() => (stop = true)}>{t('Aramayı durdur')}</Button>{/if}
	{#if note}<p role="status">{note}</p>{/if}
</div>

<style>
	.tools {
		display: grid;
		gap: 8px;
		margin-bottom: 14px;
	}
	p {
		margin: 0;
		font-size: var(--fs-14);
		color: var(--muted);
	}
</style>
