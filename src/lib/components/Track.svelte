<script lang="ts">
	// Where an average is between skip (0) and must (2).
	import { words } from '#lib/show.js';

	let { value }: { value: number } = $props();
</script>

<span class="track" role="img" aria-label="Average: {words(value)}"><span style:left="{value * 50}%"></span></span>

<style>
	.track { position: relative; flex: none; width: 110px; height: 6px; margin: 0 6px; border-radius: 3px; background: linear-gradient(to right, var(--skip), var(--maybe), var(--must)); }
	.track span { position: absolute; top: -4px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--fg); border: 2px solid var(--bg); }
</style>
