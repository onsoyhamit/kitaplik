<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { Book } from '#lib/books/model.ts';
	import Cover from './Cover.svelte';
	import StatusDot from './StatusDot.svelte';

	let { book, i = 0, lentTo }: { book: Book; i?: number; lentTo?: string } = $props();
	const href = $derived(resolve('/(app)/kitap/[id]', { id: book.id }));
</script>

<li class="bk" class:anim={i < 12} style:--i={i} data-book-row>
	<a
		href={resolve('/(app)/kitap/[id]', { id: book.id })}
		aria-current={page.url.pathname === href ? 'page' : undefined}
	>
		<Cover {book} />
		<div class="bt">
			<h3 class="t">{book.title}</h3>
			{#if book.authors.length}<p class="a">{book.authors.join(', ')}</p>{/if}
			<p class="s">
				<StatusDot status={book.status} />{#if book.status === 'reading' && book.currentPage}&nbsp;· s. {book.currentPage}{/if}
			</p>
			{#if lentTo}<p class="ln">Ödünçte · {lentTo}</p>{/if}
		</div>
	</a>
</li>

<style>
	.ln {
		margin: 2px 0 0;
		font-size: var(--fs-12);
		color: var(--muted);
	}
	.bk {
		list-style: none;
		border-bottom: 1px solid var(--border);
		content-visibility: auto;
		contain-intrinsic-size: auto 89px;
	}
	.bk:last-child {
		border-bottom: 0;
	}
	.anim {
		animation: rowIn 0.5s var(--e) both;
		animation-delay: calc(var(--i, 0) * 55ms + 150ms);
	}
	a {
		display: flex;
		gap: 14px;
		align-items: center;
		padding: 12px 0;
		color: inherit;
		text-decoration: none;
		min-height: var(--tap);
	}
	a[aria-current='page'] {
		margin: 0 -10px;
		padding: 12px 10px;
		border-radius: var(--r-sm);
		background: var(--surface);
		box-shadow: inset 3px 0 0 var(--accent);
	}
	a:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.bt {
		flex: 1;
		min-width: 0;
	}
	.t {
		margin: 0;
		font: 600 var(--fs-16) / 1.3 var(--font-body);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.a {
		margin: 0;
		font-size: var(--fs-14);
		color: var(--muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.s {
		margin: 3px 0 0;
		font-size: var(--fs-12);
		font-weight: 500;
		color: var(--muted);
		display: flex;
		align-items: center;
	}
</style>
