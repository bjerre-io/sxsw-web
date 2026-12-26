<script lang="ts">
	// One line: what the crew listens to together, with a way to follow it, or for the one
	// who leads, how many have rated it and a way to end it.
	import type { Together } from '#lib/together.svelte.js';

	let {
		together,
		here = false,
		goOn
	}: { together: Together; /** The page shows what is playing. */ here?: boolean; /** The one who leads is behind, writing: takes them to where the crew is. */ goOn?: () => void } = $props();
	const s = $derived(together.session);
	let error = $state('');
	async function end() {
		error = '';
		await together.end().catch((e) => (error = e instanceof Error ? e.message : String(e)));
	}
</script>

{#if s}
	<div class="now row small" role="status" aria-label="Now playing">
		{#if s.you && goOn}
			<span class="grow cut">Now playing: <strong>{s.item.name}</strong></span>
			<button class="primary" onclick={goOn}>Go on</button>
		{:else if s.you}
			<span class="grow">{#if here}<strong>You lead.</strong>{:else}<span class="cut">You lead: <strong>{s.item.name}</strong></span>{/if} <span class="muted">{s.rated} of {s.members} have rated</span>{#if together.here.length}<span class="cut muted">Here: {together.here.join(', ')}</span>{/if}</span>
			<button onclick={end}>End</button>
		{:else}
			<span class="grow"><span class="cut">Now playing: <strong>{s.item.name}</strong></span> <span class="muted">{s.leader} leads</span></span>
			<a class="button primary" href="/follow">Follow</a>
		{/if}
	</div>
{/if}
{#if together.lost >= 3 && s?.you}<p class="skip small" role="alert">No connection: the others don't see where you are.</p>{/if}
{#if error}<p class="skip small" role="alert">Not ended. {error}</p>{/if}

<style>
	.now { border-left: 4px solid var(--accent); padding-left: 0.6rem; }
	.now .cut { display: block; }
</style>
