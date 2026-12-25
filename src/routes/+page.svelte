<script lang="ts">
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { fields, pick, query } from '#lib/filter.js';
	import { MODES, modeOf, type Filter } from '#lib/types.js';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import NowPlaying from '#lib/components/NowPlaying.svelte';
	import { Together } from '#lib/together.svelte.js';
	import Scene from '#lib/components/Scene.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const together = new Together(() => 15000);
	onMount(() => (data.crew && data.crew.members.length > 1 ? together.watch() : undefined));
	const c = $derived(data.choice);
	const f = $derived(c.filter);
	const mode = $derived(modeOf(c.mode));
	const last = $derived(data.lists.find((l) => l.count > l.rated)); // nothing to go on with in one that is all rated

	// Genres: the big ones, then the rest behind "More", where SXSW's own words are too.
	const TOP = 8;
	const FEW = 6;
	const top = $derived(data.facets.genres.slice(0, TOP));
	const rest = $derived(data.facets.genres.slice(TOP));
	const listed = $derived(data.facets.listed ?? []);
	const styles = $derived((!f.listed && data.facets.genres.find((g) => g.genre === f.genre)?.styles) || []);
	const inMore = $derived(!!f.listed || rest.some((g) => g.genre === f.genre));

	let all = $state(false);
	const shown = $derived(all ? data.items : data.items.slice(0, FEW));

	// The keyword narrows the preview while typing; the URL follows. The box is the
	// person's: an answer that comes in late doesn't write over it.
	let q = $state(untrack(() => data.choice.filter.q ?? ''));
	let timer: ReturnType<typeof setTimeout> | undefined;
	// What is typed counts at once for a genre or a list, also before the preview has it.
	const typed = $derived({ ...c, filter: { ...f, q: q.trim() || undefined } });
	beforeNavigate(() => clearTimeout(timer));
	afterNavigate((nav) => {
		if (nav.type !== 'goto') q = c.filter.q ?? '';
	});
	function search(now = false) {
		clearTimeout(timer);
		timer = setTimeout(
			() => {
				const { q: _, ...genre } = c.filter;
				const text = q.trim();
				goto('/?' + query({ ...c, filter: text ? { ...genre, q: text } : genre }), { replace: true, reset: false });
			},
			now ? 0 : 250
		);
	}
	// Tapped twice is one list. Back on this page it may be used again.
	let starting = false;
	const once = (e: SubmitEvent) => (starting ? e.preventDefault() : (starting = true));
	const same = (a: Filter, b: Filter) => a.genre === b.genre && !a.listed === !b.listed && !a.none === !b.none;
</script>

<svelte:window onpageshow={() => (starting = false)} />

{#snippet chip(label: string, count: number, to: Filter, on: boolean)}
	<a class="chip" href={pick(typed, to)} aria-current={on ? 'true' : undefined} data-sveltekit-reset="false" data-sveltekit-replacestate>
		{label} <span class="n">{count}</span>
	</a>
{/snippet}

<main class="page">
	<header class="top">
		<div class="row">
			<h1 class="grow">SXSW</h1>
			<form method="POST" action="/auth/logout"><button class="plain small muted" title="Signed in as {data.user?.name}">Sign out</button></form>
		</div>
		<Scene alone />
	</header>

	<NowPlaying {together} />

	<nav class="row together" aria-label="Together">
		{#if data.crew}
			<a class="button grow" href="/together?mode={c.mode}&year={c.year}">Together</a>
			<a class="button" href="/crew">{data.crew.name}</a>
		{:else}
			<a class="button grow" href="/crew">Rate together with someone</a>
		{/if}
	</nav>

	{#if data.facets.showcases}
		<a class="button" href="/showcases?year={c.year}">Showcases, by what you rated</a>
	{/if}

	{#if last}
		<a class="continue row" href="/l/{last.id}/{last.index ?? 1}">
			<span class="grow">
				<strong>Continue</strong>
				<span class="cut">{last.name}</span>
			</span>
			<span class="small">{last.index ?? 1} of {last.count} ›</span>
		</a>
	{/if}

	<section class="filter" aria-label="Choose what to go through">
		<div class="row">
			<nav class="tabs grow" aria-label="Mode">
				{#each MODES as m (m.mode)}
					<a href="/?mode={m.mode}&year={c.year}" aria-current={m.mode === c.mode ? 'true' : undefined} data-sveltekit-reset="false" data-sveltekit-replacestate>{m.label}</a>
				{/each}
			</nav>
			<select aria-label="Year" value={String(c.year)} onchange={(e) => goto(`/?mode=${c.mode}&year=${e.currentTarget.value}`, { replace: true, reset: false })}>
				{#each data.years as y (y)}<option value={String(y)}>{y}</option>{/each}
			</select>
		</div>

		<div class="chips" role="group" aria-label="Genre">
			{@render chip('All', data.facets.items, {}, same(f, {}))}
			{#each top as g (g.genre)}{@render chip(g.genre, g.count, { genre: g.genre }, same(f, { genre: g.genre }))}{/each}
			{#if data.facets.none}{@render chip('No genre', data.facets.none, { none: true }, !!f.none)}{/if}
		</div>
		{#if styles.length}
			<div class="chips styles" role="group" aria-label="Style of {f.genre}">
				{#each styles as s (s.style)}
					{@render chip(s.style, s.count, f.style === s.style ? { genre: f.genre } : { genre: f.genre, style: s.style }, f.style === s.style)}
				{/each}
			</div>
		{/if}
		{#if rest.length || listed.length}
			<details open={inMore}>
				<summary>More genres</summary>
				{#if rest.length}
					<div class="chips">{#each rest as g (g.genre)}{@render chip(g.genre, g.count, { genre: g.genre }, same(f, { genre: g.genre }))}{/each}</div>
				{/if}
				{#if listed.length}
					<p class="muted small">In SXSW's own words</p>
					<div class="chips">{#each listed as g (g.genre)}{@render chip(g.genre, g.count, { genre: g.genre, listed: true }, same(f, { genre: g.genre, listed: true }))}{/each}</div>
				{/if}
			</details>
		{/if}

		<form method="GET" action="/" onsubmit={(e) => (e.preventDefault(), search(true))}>
			{#each fields({ ...c, filter: { ...f, q: undefined } }) as [name, value] (name)}<input type="hidden" {name} {value} />{/each}
			<input class="q" type="search" name="q" bind:value={q} oninput={() => search()} placeholder="Keyword: a place, a name, noisy…" aria-label="Keyword" autocomplete="off" enterkeyhint="search" />
		</form>
	</section>

	<section aria-label="Preview">
		<h2 aria-live="polite">{data.items.length} {data.items.length === 1 ? mode.one : mode.many}</h2>
		{#if data.items.length}
			<ul class="items">
				{#each shown as it (it.id)}<li class="row"><ItemRow item={it} /></li>{/each}
			</ul>
			{#if data.items.length > FEW}
				<button class="more" onclick={() => (all = !all)}>{all ? 'Show fewer' : `Show all ${data.items.length}`}</button>
			{/if}
		{:else}
			<p class="muted">Nothing matches. Try another genre or a shorter keyword.</p>
		{/if}
	</section>

	{#if data.lists.length}
		<section aria-label="Your lists">
			<h2>Your lists</h2>
			<ul class="lists">
				{#each data.lists as l (l.id)}
					<li>
						<a class="row" href="/l/{l.id}">
							<span class="grow"><span class="name">{l.name}</span>{#if l.shared}<span class="muted small">{l.mine ? ' · shared' : ` · from ${l.by}`}</span>{/if}</span>
							<span class="muted small">{l.rated} of {l.count} rated</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<p class="by muted small"><img src="/icons/otter.svg" alt="" width="28" height="28" /> bjerre.io</p>
</main>

<!-- The filter is in the address too, so that it is still there when no list is made. -->
<form class="start" method="POST" action="?/start&{query(typed)}" onsubmit={once}>
	{#each fields(typed) as [name, value] (name)}<input type="hidden" {name} {value} />{/each}
	{#if form?.error}<p role="alert" class="skip small">{form.error}</p>{/if}
	<button class="primary" disabled={!data.items.length}>Start a list of {data.items.length} {data.items.length === 1 ? mode.one : mode.many}</button>
</form>

<style>
	.top { padding-bottom: 5px; }
	.top h1 { font-size: 2.1rem; font-weight: 900; letter-spacing: 0.02em; }
	.by { display: flex; align-items: center; justify-content: center; gap: 0.5rem; }
	.continue { padding: 0.7rem 0.9rem; border-radius: var(--radius); background: var(--bg2); border: 1px solid var(--line); color: inherit; text-decoration: none; }
	.continue strong { color: var(--accent); display: block; }
	.continue .grow { display: grid; }
	.together .button { overflow-wrap: anywhere; }
	section { display: grid; gap: 0.7rem; grid-template-columns: minmax(0, 1fr); }
	.styles { padding-left: 0.6rem; border-left: 3px solid var(--line); }
	details { display: grid; gap: 0.5rem; }
	details > :global(* + *) { margin-top: 0.5rem; }
	summary { min-height: var(--tap); display: flex; align-items: center; cursor: pointer; color: var(--accent); }
	.q { width: 100%; }
	.items li { padding: 0.45rem 0; border-bottom: 1px solid var(--line); }
	.more { width: 100%; }
	.lists a { min-height: var(--tap); padding: 0.4rem 0; border-bottom: 1px solid var(--line); color: inherit; text-decoration: none; }
	.lists .name { font-weight: 600; }
	.start { position: fixed; inset: auto 0 0; padding: 0.6rem 0.9rem calc(0.6rem + env(safe-area-inset-bottom)); background: var(--bg); border-top: 1px solid var(--line); }
	.start button { width: 100%; max-width: 730px; margin: 0 auto; display: flex; }
</style>
