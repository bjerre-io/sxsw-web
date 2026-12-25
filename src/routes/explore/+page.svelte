<script module lang="ts">
	// Where the page was left for a card, to be there again on coming back.
	let left = { address: '', y: 0 };
</script>

<script lang="ts">
	// Choosing what to go through: a mode, genres, a keyword; and a list from it.
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { untrack } from 'svelte';
	import { fields, has, listOf, query, toggle, toggleStyle } from '#lib/filter.js';
	import { MODES, modeOf, type Pick } from '#lib/types.js';
	import Activity from '#lib/components/Activity.svelte';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const c = $derived(data.choice);
	// What is chosen, from the tap on: the next chip counts with it, also when the answer
	// to the one before isn't there yet.
	let picks = $derived(c.filter.picks ?? []);
	const mode = $derived(modeOf(c.mode));

	// Genres: the big ones, then the rest behind "More", where SXSW's own words are too.
	const TOP = 8;
	const FEW = 6;
	const top = $derived(data.facets.genres.slice(0, TOP));
	const rest = $derived(data.facets.genres.slice(TOP));
	const listed = $derived(data.facets.listed ?? []);
	const styled = $derived(data.facets.genres.filter((g) => g.styles?.length && has(picks, { genre: g.genre })));
	const chosenStyles = (genre: string) => picks.find((p) => p.genre === genre)?.styles ?? [];
	const inMore = $derived(picks.some((p) => p.listed) || rest.some((g) => has(picks, { genre: g.genre })));
	let opened = $state(untrack(() => inMore)); // it doesn't close when the last choice in it is switched off

	let all = $derived(data.all);
	const shown = $derived(all ? data.items : data.items.slice(0, FEW));

	// The keyword narrows the preview while typing; the URL follows. The box is the
	// person's: an answer that comes in late doesn't write over it.
	let q = $state(untrack(() => data.choice.filter.q ?? ''));
	let timer: ReturnType<typeof setTimeout> | undefined;
	// What is typed counts at once for a genre or a list, also before the preview has it.
	const typed = $derived({ ...c, filter: { picks, q: q.trim() || undefined } });
	const own = $derived(listOf(data.lists, typed));
	const whole = $derived(all ? '&all=1' : '');
	const to = (picks: Pick[]) => `/explore?${query({ ...typed, filter: { ...typed.filter, picks } })}${whole}`;
	const CARD = '/look/[id]';
	beforeNavigate((nav) => {
		clearTimeout(timer);
		if (nav.to?.route.id === CARD) left = { address: query(c) + whole, y: scrollY };
	});
	afterNavigate((nav) => {
		if (nav.type !== 'goto') q = c.filter.q ?? '';
		if (nav.type === 'link' && nav.from?.route.id === CARD && left.address === query(c) + whole) scrollTo(0, left.y);
	});
	function search(now = false) {
		clearTimeout(timer);
		timer = setTimeout(
			() => goto(to(picks), { replace: true, reset: false }),
			now ? 0 : 250
		);
	}
	function choose(e: MouseEvent, next: Pick[]) {
		if (e.ctrlKey || e.metaKey || e.shiftKey) return; // a tab of its own
		e.preventDefault(); // the router would read the link when it already says what the next tap does
		picks = next;
		goto(to(next), { replace: true, reset: false });
	}
	// Tapped twice is one list. Back on this page it may be used again.
	let starting = false;
	const once = (e: SubmitEvent) => (starting ? e.preventDefault() : (starting = true));
</script>

<svelte:window onpageshow={() => (starting = false)} />

{#snippet chip(label: string, count: number, next: Pick[], on: boolean)}
	<a class="chip" href={to(next)} onclick={(e) => choose(e, next)} aria-current={on ? 'true' : undefined}>
		{label} <span class="n">{count}</span>
	</a>
{/snippet}
{#snippet choice(label: string, count: number, p: Pick)}{@render chip(label, count, toggle(picks, p), has(picks, p))}{/snippet}

<svelte:head><title>Explore</title></svelte:head>

<main class="page">
	<div class="row top">
		<a class="button plain" href="/" aria-label="Home">‹</a>
		<h1 class="grow">Explore</h1>
		<Activity name={c.mode} size={40} />
	</div>

	<section class="filter" aria-label="Choose what to go through">
		<div class="row">
			<nav class="tabs grow" aria-label="Mode">
				{#each MODES as m (m.mode)}
					<a href="/explore?mode={m.mode}&year={c.year}" aria-current={m.mode === c.mode ? 'true' : undefined} data-sveltekit-reset="false" data-sveltekit-replacestate>{m.label}</a>
				{/each}
			</nav>
			<select aria-label="Year" value={String(c.year)} onchange={(e) => goto(`/explore?mode=${c.mode}&year=${e.currentTarget.value}`, { replace: true, reset: false })}>
				{#each data.years as y (y)}<option value={String(y)}>{y}</option>{/each}
			</select>
		</div>

		<div class="chips" role="group" aria-label="Genre">
			{@render chip('All', data.facets.items, [], !picks.length)}
			{#each top as g (g.genre)}{@render choice(g.genre, g.count, { genre: g.genre })}{/each}
			{#if data.facets.none}{@render choice('No genre', data.facets.none, { none: true })}{/if}
		</div>
		{#each styled as g (g.genre)}
			<div class="styles" role="group" aria-label="Style of {g.genre}">
				<p class="muted small">{g.genre}</p>
				<div class="chips">
					{#each g.styles as s (s.style)}{@render chip(s.style, s.count, toggleStyle(picks, g.genre, s.style), chosenStyles(g.genre).includes(s.style))}{/each}
				</div>
			</div>
		{/each}
		{#if rest.length || listed.length}
			<details open={inMore || opened} ontoggle={(e) => (opened = e.currentTarget.open)}>
				<summary>More genres</summary>
				{#if rest.length}
					<div class="chips">{#each rest as g (g.genre)}{@render choice(g.genre, g.count, { genre: g.genre })}{/each}</div>
				{/if}
				{#if listed.length}
					<p class="muted small">In SXSW's own words</p>
					<div class="chips">{#each listed as g (g.genre)}{@render choice(g.genre, g.count, { listed: g.genre })}{/each}</div>
				{/if}
			</details>
		{/if}

		<form method="GET" action="/explore" onsubmit={(e) => (e.preventDefault(), search(true))}>
			{#each fields({ ...c, filter: { picks } }) as [name, value] (name + value)}<input type="hidden" {name} {value} />{/each}
			<input class="q" type="search" name="q" bind:value={q} oninput={() => search()} placeholder="Keyword: a place, a name, noisy…" aria-label="Keyword" autocomplete="off" enterkeyhint="search" />
		</form>
	</section>

	<section aria-label="Preview">
		{#if data.chosen}
			<p class="row chosen"><span class="grow">{data.chosen}</span><a class="button" href="/explore?mode={c.mode}&year={c.year}" onclick={() => ((picks = []), (q = ''))} data-sveltekit-reset="false" data-sveltekit-replacestate>Clear</a></p>
		{/if}
		<h2 aria-live="polite">{data.items.length} {data.items.length === 1 ? mode.one : mode.many}</h2>
		{#if data.items.length}
			<ul class="items">
				{#each shown as it (it.id)}<li><a class="row" href="/look/{it.id}?{query(c)}{whole}"><ItemRow item={it} /></a></li>{/each}
			</ul>
			{#if data.items.length > FEW}
				<button class="more" onclick={() => ((all = !all), search(true))}>{all ? 'Show fewer' : `Show all ${data.items.length}`}</button>
			{/if}
		{:else}
			<p class="muted">Nothing matches. Try another genre or a shorter keyword.</p>
		{/if}
	</section>

</main>

<!-- The filter is in the address too, so that it is still there when no list is made. -->
<form class="start" method="POST" action="?/start&{query(typed)}" onsubmit={once}>
	{#each fields(typed) as [name, value] (name + value)}<input type="hidden" {name} {value} />{/each}
	{#if form?.error}<p role="alert" class="skip small">{form.error}</p>{/if}
	{#if own}
		<button class="primary">Open your list</button>
	{:else}
		<button class="primary" disabled={!data.items.length}>Start a list of {data.items.length} {data.items.length === 1 ? mode.one : mode.many}</button>
	{/if}
</form>

<style>
	section { display: grid; gap: 0.7rem; grid-template-columns: minmax(0, 1fr); }
	.styles { display: grid; gap: 0.3rem; padding-left: 0.6rem; border-left: 3px solid var(--line); }
	details { display: grid; gap: 0.5rem; }
	details > :global(* + *) { margin-top: 0.5rem; }
	summary { min-height: var(--tap); display: flex; align-items: center; cursor: pointer; color: var(--accent); }
	.q { width: 100%; }
	.chosen span { font-weight: 600; overflow-wrap: anywhere; }
	.items a { padding: 0.45rem 0; min-height: 56px; border-bottom: 1px solid var(--line); color: inherit; text-decoration: none; }
	.more { width: 100%; }
	.start { position: fixed; inset: auto 0 0; padding: 0.6rem 0.9rem calc(0.6rem + env(safe-area-inset-bottom)); background: var(--bg); border-top: 1px solid var(--line); }
	.start button { width: 100%; max-width: 730px; margin: 0 auto; display: flex; }
</style>
