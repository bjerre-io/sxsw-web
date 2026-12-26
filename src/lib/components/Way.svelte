<script lang="ts">
	// A way out in a page's band: back, home or close. The first of a page's band says where
	// it leads: a house when that is the home page.
	import Icon from '#lib/components/Icon.svelte';

	let { href = '/', label, close = false }: { href?: string; label?: string; close?: boolean } = $props();
	const home = $derived(href === '/' && !close);
</script>

<!-- What was closed isn't opened again by the browser's back. -->
<a class="button" {href} aria-label={label ?? (home ? 'Home' : 'Back')} title={label ?? (home ? 'Home' : 'Back')} data-sveltekit-replacestate={close || undefined}><Icon name={close ? 'skip' : home ? 'home' : 'back'} /></a>

<style>
	a { flex: none; padding: 0; font-size: 1.25rem; color: var(--fg); border-color: var(--muted); }
	a:active { background: var(--action); border-color: var(--action); color: var(--on-action); }
</style>
