<script lang="ts" module>
	/** Kapağı olmayan kitaba başlıktan sabit bir renk (beyaz yazıyla ≥ 4,5:1 kontrast). */
	const COLORS = ['#7A4B3A', '#2F5D50', '#7A5C24', '#3E4C6B', '#5B3F5E', '#5E5036', '#2E5A6B', '#6B3A44'];
	export function placeholderColor(title: string): string {
		let h = 0;
		for (const ch of title) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0;
		return COLORS[h % COLORS.length];
	}
</script>

<script lang="ts">
	import type { Book } from '#lib/books/model.ts';
	import { coverLabel } from './cover-label.ts';

	let {
		book,
		size = 'thumb'
	}: {
		book: Pick<Book, 'title' | 'coverThumbUrl' | 'coverFullUrl' | 'coverUrlExternal'>;
		size?: 'thumb' | 'full';
	} = $props();

	const src = $derived(
		(size === 'thumb' ? book.coverThumbUrl || book.coverFullUrl : book.coverFullUrl || book.coverThumbUrl) ||
			book.coverUrlExternal
	);
	let failed = $state('');
	const label = $derived(coverLabel(book.title, size));
</script>

{#if src && failed !== src}
	<img class="cv {size}" {src} alt="" loading="lazy" decoding="async" onerror={() => (failed = src)} />
{:else}
	<span
		class="cv ph {size}"
		style:background={placeholderColor(book.title)}
		style:font-size="{label.px}px"
		aria-hidden="true"
	>
		{label.text}
	</span>
{/if}

<style>
	.cv {
		flex: none;
		border-radius: 3px;
		object-fit: cover;
		background: var(--surface);
	}
	.thumb {
		width: 44px;
		height: 64px;
	}
	.full {
		width: 96px;
		height: 140px;
		box-shadow: 0 6px 16px rgb(0 0 0 / 0.18);
	}
	.ph {
		position: relative;
		overflow: hidden;
		display: flex;
		align-items: flex-end;
		padding: 5px 2px 5px 6px;
		color: #fff;
		font-family: var(--font-head);
		font-weight: 600;
		line-height: 1.1;
		white-space: nowrap;
	}
	.ph.full {
		padding: 9px 6px 9px 10px;
	}
	.ph::before {
		content: '';
		position: absolute;
		inset: 0 auto 0 0;
		width: 4px;
		background: rgb(0 0 0 / 0.18);
	}
</style>
