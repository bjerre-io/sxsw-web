<script lang="ts">
	// A star, drawn: as a character it is missing where no font has it. With n, that many
	// stars in short: "4" and a star.
	let { full = true, n }: { full?: boolean; n?: number | string } = $props();
</script>

{#if n !== undefined}{n}{/if}<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill={full ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 2.8l2.85 5.9 6.45.9-4.7 4.5 1.15 6.45L12 17.45l-5.75 3.1L7.4 14.1 2.7 9.6l6.45-.9z" /></svg>{#if n !== undefined}<span class="sr">{' stars'}</span>{/if}

<style>
	svg { flex: none; vertical-align: -0.12em; }
</style>
