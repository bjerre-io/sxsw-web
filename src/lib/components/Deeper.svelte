<script lang="ts">
	// Listening deeper into one act: all its clips one after the other, its own pages
	// elsewhere, and the acts close to it. Rating here doesn't move on.
	import { goto, refreshAll } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import { call } from '#lib/client.js';
	import { rated } from '#lib/rating.js';
	import { remote } from '#lib/remote.svelte.js';
	import { Saver } from '#lib/saver.js';
	import { length, tabs } from '#lib/show.js';
	import type { Artist, Item, Look, Rating } from '#lib/types.js';
	import ItemRow from '#lib/components/ItemRow.svelte';
	import Opinions from '#lib/components/Opinions.svelte';
	import Press from '#lib/components/Press.svelte';
	import Player from '#lib/components/Player.svelte';
	import RatingBar from '#lib/components/RatingBar.svelte';
	import Services from '#lib/components/Services.svelte';
	import Stars from '#lib/components/Stars.svelte';
	import Way from '#lib/components/Way.svelte';

	interface Deep {
		card: Artist;
		rating: Rating | null;
		look: Look | null;
		listeners: Item[];
		sound: Item[];
		canWrite: boolean;
		from: string;
	}
	let { data }: { data: Deep } = $props();
	const act = $derived(data.card);
	const clips = $derived(tabs(act.videos, true));
	let chosen: string | null = $state(null);
	const now = $derived(clips.find((c) => c.id === chosen) ?? clips[0]);
	const near = $derived(
		[
			{ title: 'Listeners also like', items: data.listeners },
			{ title: 'Sounds close to it', items: data.sound }
		].filter((g) => g.items.length)
	);

	// --- Rating ---
	let rating: Rating | null = $state(untrack(() => data.rating));
	let look: Look | null = $state(untrack(() => data.look));
	let problem = $state('');
	const path = untrack(() => `/me/ratings/artist/${data.card.id}`);
	const saver = new Saver(
		untrack(() => data.rating),
		async (r) => {
			if (r) {
				const answer = await call<{ crew: Look | null }>('PUT', path, r);
				if (data.look) look = answer.crew;
			} else {
				await call('DELETE', path);
				if (data.look) look = (await call<{ crew: Look | null }>('GET', `/me/crew/ratings/artist/${act.id}`)).crew;
			}
		},
		(r, why) => {
			rating = r;
			problem = `Not saved. ${why.message}`;
		}
	);
	function rate(change: Partial<Rating>) {
		problem = '';
		const r = rated(rating, change);
		rating = r;
		saver.set(r);
	}
	onMount(() => () => {
		// The page that comes next may have been loaded before the save arrived.
		saver.busy?.finally(() => refreshAll());
	});

	// --- A clip that isn't theirs ---
	let asking = $state(false);
	let dropping = $state(false);
	async function drop() {
		const gone = now;
		dropping = true;
		problem = '';
		try {
			await call('DELETE', `/artists/${act.id}/videos/${gone.id}`);
			const i = clips.indexOf(gone);
			chosen = (clips[i + 1] ?? clips[i - 1])?.id ?? null;
			await refreshAll();
		} catch (e) {
			problem = `Not dropped. ${e instanceof Error ? e.message : e}`;
		}
		asking = dropping = false;
	}
	function pick(id: string) {
		chosen = id;
		asking = false;
		remote.choose(act.id, id);
	}
	function key(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
		if (asking) asking = false;
		else goto(data.from, { replace: true });
	}
</script>

<svelte:window onkeydown={key} />
<svelte:head><title>{act.name}: listen deeper</title></svelte:head>

<main class="page">
	<header class="row top">
		{#if data.from !== '/'}<Way />{/if}
		<h1 class="grow cut">{act.name}</h1>
		<Way href={data.from} label="Close" close />
	</header>

	{#if now}
		<!-- Outside the section: it stays in sight down the whole page. -->
		<Player act={act.id} videos={act.videos} name={act.name} deep bind:chosen />
		<section aria-label="Clips">
			<Services {act} />
			<ol class="clips">
				{#each clips as c (c.id)}
					<li>
						<button class="clip" aria-current={c.id === now.id} onclick={() => pick(c.id)}>
							<span class="muted small kind">{c.label}</span>
							<span class="grow cut">{c.title ?? c.label}</span>
							{#if c.seconds}<span class="muted small">{length(c.seconds)}</span>{/if}
						</button>
					</li>
				{/each}
			</ol>
			{#if data.canWrite}
				{#if asking}
					<div class="row ask" role="group" aria-label="Drop this clip">
						<span class="grow small">Drop “{now.title ?? now.label}” for good, for everyone?</span>
						<button onclick={drop} disabled={dropping}>Drop it</button>
						<button onclick={() => (asking = false)}>Keep</button>
					</div>
				{:else}
					<button class="plain small wrong" onclick={() => (asking = true)}>This clip isn't {act.name}</button>
				{/if}
			{/if}
		</section>
	{:else}
		<p class="muted">No clips of {act.name} yet.</p>
		<Services {act} />
	{/if}

	<Press act={act.id} full />

	{#each near as g (g.title)}
		<section>
			<h2>{g.title}</h2>
			<ul>
				{#each g.items as it (it.id)}<li><a class="row near" href="/act/{it.id}?from={encodeURIComponent(data.from)}"><ItemRow item={it} /></a></li>{/each}
			</ul>
		</section>
	{/each}
</main>

<footer>
	<div class="inner">
		{#if problem}<p class="skip small" role="alert">{problem}</p>{/if}
		{#if look}<Opinions {look} />{/if}
		<!-- Above the bar, as on the card: the lowest row can end up under an installed app's navigation bar. -->
		<div class="stars"><Stars {rating} give={(stars) => rate({ stars })} /></div>
		<RatingBar {rating} choose={(triage) => rate({ triage })} />
	</div>
</footer>

<style>
	/* The way out stays, and the video under it. */
	main.page { --band: calc(var(--tap) + 0.7rem + 5px + env(safe-area-inset-top)); --stay: var(--band); }
	header { position: sticky; top: 0; z-index: 3; height: var(--band); }
	main.page { --margin: 0.9rem; padding-bottom: calc(12rem + env(safe-area-inset-bottom)); }
	h2 { margin-bottom: 0.4rem; }
	.clips { margin-top: 0.5rem; }
	.clip { width: 100%; justify-content: flex-start; text-align: left; background: none; border-color: transparent; padding: 0.3rem 0.5rem; gap: 0.6rem; }
	.clip[aria-current='true'] { background: var(--bg2); border-color: var(--accent); }
	.kind { flex: none; width: 4.8rem; }
	.wrong { color: var(--muted); padding: 0 0.5rem; }
	.ask { flex-wrap: wrap; padding: 0.3rem 0.5rem; }
	.near { color: inherit; text-decoration: none; min-height: var(--tap); padding: 0.2rem 0; }
	footer { position: fixed; inset: auto 0 0; border-top: 1px solid var(--line); background: var(--bg); padding: 0.5rem max(0.6rem, env(safe-area-inset-right)) calc(0.5rem + env(safe-area-inset-bottom)) max(0.6rem, env(safe-area-inset-left)); }
	.inner { max-width: 760px; margin: 0 auto; display: grid; gap: 0.3rem; }
	.stars { display: flex; justify-content: center; }
</style>
