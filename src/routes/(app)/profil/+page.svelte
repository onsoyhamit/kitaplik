<script lang="ts">
	import Soon from '#lib/ui/Soon.svelte';
	import Button from '#lib/ui/Button.svelte';
	import { signOutAndClear } from '#lib/auth/session.svelte.ts';
</script>

<svelte:head><title>Profil · Kitaplığım</title></svelte:head>
<Soon title="Profil">
	<Button onclick={() => signOutAndClear()}>Çıkış yap</Button>
</Soon>
