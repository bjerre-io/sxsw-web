<script lang="ts">
	// What the others in the crew gave an item. Until the person has rated it themselves
	// the server only tells who has, so that nobody is influenced.
	import { TRIAGES, type Look, type Triage } from '#lib/types.js';
	import Star from '#lib/components/Star.svelte';

	let { look }: { look: Look } = $props();
	const others = $derived(look.ratings.filter((o) => !o.you));
	const label = (t: Triage) => TRIAGES.find((x) => x.triage === t)!.label;
</script>

<ul class="small" aria-label="The others">
	{#each others as o, i (i)}
		<li>
			<strong>{o.name}</strong>
			{#if o.triage}
				<span class={['given', o.triage]}>{label(o.triage)}{#if o.stars}{' '}<Star n={o.stars} />{/if}</span>
				{#if o.note}<span class="muted">“{o.note}”</span>{/if}
			{:else if o.rated}
				<span class="muted">has rated it. Rate it to see how.</span>
			{:else}
				<span class="muted">hasn't rated it yet</span>
			{/if}
		</li>
	{/each}
	{#if look.decision}
		<li>
			<strong>Settled</strong> <span class={['given', look.decision.triage]}>{label(look.decision.triage)}</span>
			<span class="muted">{look.decision.by ? `by ${look.decision.by}` : ''}{look.decision.note ? ` “${look.decision.note}”` : ''}{look.decision.changed ? ' · rating changed since' : ''}</span>
		</li>
	{/if}
</ul>

<style>
	ul { display: flex; flex-wrap: wrap; gap: 0.1rem 0.9rem; max-height: 5.5rem; overflow-y: auto; }
	li { overflow-wrap: anywhere; }
	.given { font-weight: 700; }
</style>
