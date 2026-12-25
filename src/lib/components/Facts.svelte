<script lang="ts">
	// What is known about an act, a film or a speaker. Anything missing is left out:
	// about half the acts have no figures, no style and no video.
	import { day, join, num, STREAMS } from '#lib/show.js';
	import type { Snippet } from 'svelte';
	import Press from '#lib/components/Press.svelte';
	import type { Artist, Film, Item, Mode, Speaker } from '#lib/types.js';

	let {
		mode,
		card,
		year,
		items,
		go,
		deeper,
		here,
		more
	}: { mode: Mode; card: Artist | Film | Speaker; year: number; items: Item[]; go: (index: number) => void; deeper: string | null; here: string; more?: Snippet } = $props();

	const artist = $derived(mode === 'music' ? (card as Artist) : null);
	const film = $derived(mode === 'films' ? (card as Film) : null);
	const speaker = $derived(mode === 'speakers' ? (card as Speaker) : null);

	const dated = (d: { title: string; date: string | null } | null) => d && (d.date ? `${d.title} (${day(d.date)})` : d.title);

	const bills = $derived(artist?.bills ?? []);
	const rows = $derived.by(() => {
		const out: [string, string | null | undefined | false][] = [];
		if (artist) {
			const { lastfm, deezer } = artist.listening ?? {};
			out.push(
				['Showcase', !bills.length && join(artist.showcase?.date && day(artist.showcase.date), artist.showcase?.venue)],
				['Last.fm', lastfm && join(lastfm.listeners != null ? `${num(lastfm.listeners)} listeners` : null, lastfm.plays != null ? `${num(lastfm.plays)} plays` : null)],
				['Deezer', deezer?.fans != null ? `${num(deezer.fans)} fans` : null],
				['Sound', artist.sound?.line],
				['Latest', dated(artist.latest_release)],
				['Upcoming', dated(artist.upcoming_release)]
			);
		} else if (film) {
			out.push(
				['Directed by', film.directors],
				['Section', film.genre],
				['Premiere', film.premiere_status],
				['In cinemas', film.theater_release_date && day(film.theater_release_date)],
				...Object.entries(film.streaming ?? {}).map(([k, v]): [string, string] => [STREAMS[k] ?? k, v])
			);
		} else if (speaker) {
			const s = speaker.session;
			out.push(
				['Role', speaker.role],
				['Track', speaker.event],
				['Session', s && join(s.title, s.type)],
				['When', s && join(s.date && day(s.date), s.venue)],
				['Latest work', speaker.latest_work],
				['Upcoming work', dated(speaker.upcoming_work)]
			);
		}
		return out.filter((r): r is [string, string] => !!r[1]);
	});

	const tags = $derived(
		[...new Set(Object.values(artist?.tags ?? {}).flat().sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0)).map((t) => t.tag.toLowerCase()))].slice(0, 8)
	);
	const line = $derived(
		artist
			? join(artist.style ? join(artist.style.style ?? artist.style.genre) : artist.genre, artist.hometown, artist.country)
			: join(film?.genre ?? speaker?.role)
	);
	const similar = $derived(
		(artist?.similar_in_lineup ?? []).map((s) => {
			const i = items.findIndex((it) => it.id === s.artist_id);
			return { ...s, index: i };
		})
	);
</script>

<h1>{card.name}</h1>
{#if line}<p class="muted">{line}</p>{/if}
{#if deeper || more}<div class="chips">{#if deeper}<a class="chip" href={deeper}>Listen deeper ›</a>{/if}{@render more?.()}</div>{/if}

{#if tags.length}
	<ul class="tags" aria-label="Tags">{#each tags as t (t)}<li>{t}</li>{/each}</ul>
{/if}

{#if artist}<Press act={artist.id} />{/if}

{#if rows.length}
	<dl>
		{#each rows as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}
	</dl>
{:else if !similar.length && !tags.length && !bills.length}
	<p class="muted small">Nothing more is known yet.</p>
{/if}

{#if bills.length}
	<h2>Playing</h2>
	<ul class="bills" aria-label="Playing">
		{#each bills as b (b.id)}
			<li>
				<a href="/showcases/{b.id}?from={encodeURIComponent(here)}">
					<strong>{b.name}</strong>
					<span class="small">{join(b.date && day(b.date), b.set_time ?? b.start_time, b.venue)}</span>
					{#if b.others.length}<span class="muted small">with {b.others.join(', ')}</span>{/if}
				</a>
			</li>
		{/each}
	</ul>
{/if}

{#if similar.length}
	<h2>Similar in the lineup</h2>
	<div class="chips">
		{#each similar as s (s.artist_id)}
			{#if s.index >= 0}
				<button class="chip" onclick={() => go(s.index)}>{s.name}</button>
			{:else}
				<a class="chip" href="/?mode=music&year={year}&q={encodeURIComponent(s.name)}">{s.name}</a>
			{/if}
		{/each}
	</div>
{/if}

<style>
	h1 { overflow-wrap: anywhere; }
	.tags { display: flex; flex-wrap: wrap; gap: 0.3rem; }
	.tags li { background: var(--bg2); border-radius: 6px; padding: 0.1rem 0.5rem; font-size: 0.85rem; }
	.bills { display: grid; gap: 0.4rem; }
	.bills a { display: grid; gap: 0.1rem; padding: 0.5rem 0.8rem; border: 1px solid var(--line); border-left: 4px solid #ff7a1a; border-radius: var(--radius); background: var(--bg2); color: inherit; text-decoration: none; }
	dl { margin: 0; display: grid; gap: 0.35rem; }
	dl div { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); gap: 0.6rem; }
	dt { color: var(--muted); font-size: 0.9rem; }
	dd { margin: 0; }
</style>
