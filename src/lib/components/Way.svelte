<script lang="ts">
	// A way out in a page's band: back, home or close. The first of a page's band says where
	// it leads: the armadillo when that is the home page.
	import Armadillo from '#lib/components/Armadillo.svelte';
	import Icon from '#lib/components/Icon.svelte';

	let { href = '/', label, close = false }: { href?: string; label?: string; close?: boolean } = $props();
	const home = $derived(href === '/' && !close);
</script>

<!-- What was closed isn't opened again by the browser's back. -->
<a class="button" {href} aria-label={label ?? (home ? 'Home' : 'Back')} title={label ?? (home ? 'Home' : 'Back')} data-sveltekit-replacestate={close || undefined}>{#if close}<Icon name="skip" />{:else if home}<Armadillo width={36} />{:else}<svg class="back" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.5 5L13 12l5.5 7" stroke="#ff2e63" /><path d="M14 5L8.5 12l5.5 7" stroke="#ffd000" /><path d="M9.5 5L4 12l5.5 7" stroke="#fff" /></svg>{/if}{#if !close}<span>{home ? (label ?? 'Home') : 'Back'}</span>{/if}</a>

<style>
	a { flex: none; padding: 0; font-size: 1.25rem; color: var(--fg); border-color: var(--muted); }
	span { display: none; }
	/* On a computer, with the word. A phone on its side is as wide, but low. */
	@media (min-width: 700px) and (min-height: 500px) {
		a:has(span) { padding: 0 0.9rem 0 0.7rem; }
		span { display: inline; font-size: 1rem; font-weight: 600; white-space: nowrap; }
	}
	a { --under: var(--bg2); }
	a:active { --under: var(--action); }
	a > :global(svg) { --behind: var(--under); } /* the gaps in the armadillo's shell */
	.back { width: 1.6rem; height: 1.6rem; fill: none; stroke-width: 2.3; stroke-linecap: round; stroke-linejoin: round; }
	a:active { background: var(--action); border-color: var(--action); color: var(--on-action); }
</style>
