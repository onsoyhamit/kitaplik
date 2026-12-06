<script lang="ts">
	import { countUp, typewriter } from './motion.ts';
	import { libraryTitle } from './possessive.ts';

	let { name, count }: { name: string | null | undefined; count: number } = $props();
	const title = $derived(libraryTitle(name));
</script>

<header class="mast">
	<div class="hmast">
		<p class="eb" aria-label={title} use:typewriter={title}></p>
		<h1 class="ttl">Kitaplığım</h1>
	</div>
	<p class="tot">Toplam <b use:countUp={count}>{count}</b> kitap</p>
</header>

<style>
	.mast {
		text-align: center;
		margin: 10px 0 16px;
	}
	.hmast {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 8px;
		flex-wrap: wrap;
	}
	.eb {
		margin: 0;
		font-size: var(--fs-14);
		font-style: italic;
		color: var(--muted);
		min-height: 1.3em;
	}
	.ttl {
		font-size: var(--fs-28);
		line-height: 1.12;
		color: var(--accent);
	}
	.tot {
		margin: 4px 0 0;
		font-style: italic;
		color: var(--muted);
		font-size: var(--fs-14);
	}
	.tot b {
		color: var(--text);
		font-style: normal;
		font-variant-numeric: tabular-nums;
	}
	@media (min-width: 1024px) {
		.mast {
			text-align: left;
		}
		.hmast {
			justify-content: flex-start;
		}
	}
</style>
