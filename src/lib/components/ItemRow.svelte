<script lang="ts">
	// One item in a preview or a list: picture, name, what it is, the person's rating.
	import { TRIAGES, type Item } from '#lib/types.js';
	import Icon from '#lib/components/Icon.svelte';
	import Star from '#lib/components/Star.svelte';

	let { item }: { item: Item } = $props();
	const TINTS = ['#ff6d90', '#ff7d70', '#ff9a4d', '#ffb733', '#ffd940']; // the shell's, light enough to read on
	const sub = $derived([item.genre, item.detail, item.country].filter((x, i, a) => x && a.indexOf(x) === i).join(' · '));
	// A picture that doesn't come (the video is gone, or no connection) is as none at all.
	let failed: string | null = $state(null);
	const pic = $derived(item.thumbnail === failed ? null : item.thumbnail);
	// Not onerror=: the server writes that into the page as a script, which the CSP refuses.
	const watch = (img: HTMLImageElement) => {
		const lost = () => (failed = img.getAttribute('src'));
		if (img.complete && img.src && !img.naturalWidth) lost(); // before this ran
		img.addEventListener('error', lost);
		return () => img.removeEventListener('error', lost);
	};
	const mark = $derived(TRIAGES.find((t) => t.triage === item.rating?.triage));
</script>

<span class={['pic', !pic && 'none']} style:--tint={TINTS[item.id % TINTS.length]}>
	{#if pic}<img src={pic} {@attach watch} alt="" loading="lazy" width="64" height="36" />{:else}<span aria-hidden="true">{[...item.name][0]}</span>{/if}
</span>
<span class="grow text">
	<span class="name">{item.name}{#if item.new}{' '}<span class="new">New</span>{/if}</span>
	{#if sub}<span class="muted small cut">{sub}</span>{/if}
</span>
{#if mark || item.rating?.stars}
	<span class={['mark', mark?.triage ?? 'muted']} title={mark?.label}>
		{#if mark}<Icon name={mark.triage} /><span class="sr">{mark.label}</span>{/if}{#if item.rating?.stars}<span class="small" title="{item.rating.stars} stars"><Star n={item.rating.stars} /></span>{/if}
	</span>
{/if}

<style>
	.pic { flex: none; width: 64px; height: 36px; border-radius: 6px; overflow: hidden; background: var(--bg2); color: var(--muted); display: grid; place-items: center; font-weight: 600; }
	.none { background: var(--tint); color: var(--night); font-weight: 800; }
	.pic img { width: 100%; height: 100%; object-fit: cover; display: block; }
	.text { display: grid; }
	.name { font-weight: 600; line-height: 1.25; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
	.new { padding: 0 0.4rem; border-radius: 999px; background: var(--action); color: var(--on-action); font-size: 0.75rem; font-weight: 700; vertical-align: 0.1em; }
	.mark { font-weight: 700; display: inline-flex; gap: 0.25rem; align-items: center; }
</style>
