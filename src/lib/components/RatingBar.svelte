<script lang="ts">
	// Must, maybe, skip; and beside them what a page adds.
	import type { Snippet } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { TRIAGES, type Rating, type Triage } from '#lib/types.js';

	let { rating, choose, children }: { rating: Rating | null; choose: (t: Triage) => void; children?: Snippet } = $props();
</script>

<div class="bar" role="group" aria-label="Rating">
	{#each TRIAGES as t (t.triage)}
		<button class={['rate', t.triage]} aria-pressed={rating?.triage === t.triage} onclick={() => choose(t.triage)}><Icon name={t.triage} /> {t.label}</button>
	{/each}
	{@render children?.()}
</div>

<style>
	.bar { display: flex; gap: 0.4rem; }
	.bar :global(button) { min-height: 54px; font-weight: 600; }
	.rate { flex: 1 1 0; color: var(--c); }
	.rate.must { --c: var(--must); }
	.rate.maybe { --c: var(--maybe); }
	.rate.skip { --c: var(--skip); }
	.rate[aria-pressed='true'] { background: var(--c); border-color: var(--c); color: var(--bg); }
</style>
