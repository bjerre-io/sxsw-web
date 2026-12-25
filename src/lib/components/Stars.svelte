<script lang="ts">
	// One to five stars. Tapping the ones given takes them away; they need a rating first.
	import type { Rating } from '#lib/types.js';
	import Star from '#lib/components/Star.svelte';

	let { rating, give }: { rating: Rating | null; give: (stars: number | null) => void } = $props();
</script>

<div class="stars" role="group" aria-label="Stars" title={rating ? undefined : 'Choose must, maybe or skip first'}>
	{#each [1, 2, 3, 4, 5] as n (n)}
		<button class="plain" aria-label="{n} {n === 1 ? 'star' : 'stars'}" aria-pressed={rating?.stars === n} disabled={!rating} onclick={() => give(rating?.stars === n ? null : n)}><Star full={n <= (rating?.stars ?? 0)} /></button>
	{/each}
</div>

<style>
	.stars { display: flex; }
	button { font-size: 1.6rem; color: var(--star); }
</style>
