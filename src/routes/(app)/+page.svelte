<script lang="ts">
	import Masthead from '#lib/ui/Masthead.svelte';
	import { session } from '#lib/auth/session.svelte.ts';
	import { profile } from '#lib/data/profile-store.svelte.ts';
</script>

<svelte:head><title>Kitaplığım</title></svelte:head>

<div class="stg">
	<div style="--k:0">
		<Masthead name={profile.data?.displayName ?? session.user?.displayName} count={0} />
	</div>
	<section class="empty" style="--k:1" aria-labelledby="empty-h">
		<h2 id="empty-h">Kitaplığın şimdilik boş</h2>
		<p>Kitap ekleme çok yakında burada olacak.</p>
	</section>
</div>

<style>
	.empty {
		margin-top: 32px;
		padding: 24px;
		border: 1px dashed var(--border);
		border-radius: var(--r-lg);
		text-align: center;
	}
	.empty h2 {
		font-size: var(--fs-22);
		margin-bottom: 6px;
	}
	.empty p {
		color: var(--muted);
		margin: 0;
	}
</style>
