<script lang="ts">
	import { STATUS_LABEL, type BookStatus } from '#lib/books/model.ts';
	let { status, label = true }: { status: BookStatus; label?: boolean } = $props();
</script>

<span class="st">
	<span class="dot {status}" aria-hidden="true"></span>{#if label}{STATUS_LABEL[status]}{/if}
</span>

<style>
	.st {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		flex: none;
		background: var(--st-no);
	}
	.dot.reading {
		background: var(--st-wip);
	}
	.dot.read {
		background: var(--st-ok);
	}
</style>
