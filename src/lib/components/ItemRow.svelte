<script lang="ts">
	// One item in a preview or a list: picture, name, what it is, the person's rating.
	import { TRIAGES, type Item } from '#lib/types.js';
	import Icon from '#lib/components/Icon.svelte';
	import Star from '#lib/components/Star.svelte';

	let { item }: { item: Item } = $props();
	const TINTS = ['#ff6d90', '#ff7d70', '#ff9a4d', '#ffb733', '#ffd940']; // the shell's, light enough to read on
	const sub = $derived([item.genre, item.detail, item.country].filter((x, i, a) => x && a.indexOf(x) === i).join(' · '));
	const mark = $derived(TRIAGES.find((t) => t.triage === item.rating?.triage));
</script>

<span class={['pic', !item.thumbnail && 'none']} style:--tint={TINTS[item.id % TINTS.length]}>
	{#if item.thumbnail}<img src={item.thumbnail} alt="" loading="lazy" width="64" height="36" />{:else}<span aria-hidden="true">{[...item.name][0]}</span>{/if}
</span>
<span class="grow text">
	<span class="name">{item.name}</span>
	{#if sub}<span class="muted small cut">{sub}</span>{/if}
</span>
{#if mark}
	<span class="mark {mark.triage}" title={mark.label}>
		<Icon name={mark.triage} /><span class="sr">{mark.label}</span>{#if item.rating?.stars}<span class="small" title="{item.rating.stars} stars"><Star n={item.rating.stars} /></span>{/if}
	</span>
{/if}

<style>
	.pic { flex: none; width: 64px; height: 36px; border-radius: 6px; overflow: hidden; background: var(--bg2); color: var(--muted); display: grid; place-items: center; font-weight: 600; }
	.none { background: var(--tint); color: var(--night); font-weight: 800; }
	.pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
	.text { display: grid; }
	.name { font-weight: 600; line-height: 1.25; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
	.mark { font-weight: 700; display: inline-flex; gap: 0.25rem; align-items: center; }
</style>
