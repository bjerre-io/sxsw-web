<script lang="ts">
	// One at a time: the card, its rating bar, and moving through a list, or through what
	// the crew rated. Moving stays on this page (the next card is loaded ahead) and only changes the address.
	import { beforeNavigate, goto, refreshAll } from '$app/navigation';
	import { onMount, tick, untrack, type Snippet } from 'svelte';
	import { call } from '#lib/client.js';
	import { keep, kept } from '#lib/kept.js';
	import { research } from '#lib/research.js';
	import { Saver } from '#lib/saver.js';
	import { tabs } from '#lib/show.js';
	import { isAt, Together, type Place } from '#lib/together.svelte.js';
	import { modeOf, TRIAGES, type Artist, type Crew, type Film, type Item, type Look, type Mode, type Rating, type Speaker, type Triage } from '#lib/types.js';
	import Armadillo from '#lib/components/Armadillo.svelte';
	import Scene from '#lib/components/Scene.svelte';
	import Player from '#lib/components/Player.svelte';
	import Services from '#lib/components/Services.svelte';
	import Opinions from '#lib/components/Opinions.svelte';
	import Facts from '#lib/components/Facts.svelte';
	import NowPlaying from '#lib/components/NowPlaying.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import RatingBar from '#lib/components/RatingBar.svelte';
	import Star from '#lib/components/Star.svelte';
	import Stars from '#lib/components/Stars.svelte';

	type Card = Artist | Film | Speaker;
	interface Cards {
		/** What is gone through; id: a list that remembers the place. */
		list: { id?: number; name: string; year: number; mode: Mode; items: Item[] };
		index: number;
		card: Card;
		crew: Crew | null;
	}
	let {
		data,
		back,
		address,
		alone,
		other = (id) => `/look/${id}?mode=${list.mode}&year=${list.year}&from=${encodeURIComponent(address(index, item))}`,
		follow,
		open = $bindable(false)
	}: {
		data: Cards;
		back: { href: string; label: string };
		address: (index: number, item: Item) => string;
		/** For one card by itself: what is there instead of Previous and Next. */
		alone?: Snippet;
		/** Where the card of an act is that is not among these. */
		other?: (id: number) => string;
		/** On a follower's phone: the session, and what to say of it above the rating. */
		follow?: { together: Together; strip: Snippet };
		/** Whether the stars and the note are open. */
		open?: boolean;
	} = $props();
	const list = $derived(data.list);
	const mode = $derived(modeOf(list.mode));
	const items = $derived(list.items);
	// Known by its id: when the page's data is loaded again the list may have changed.
	let shown = $state(untrack(() => data.list.items[data.index].id));
	const index = $derived.by(() => {
		const i = items.findIndex((x) => x.id === shown);
		return i < 0 ? data.index : i;
	});
	const item = $derived(items[index]);

	// --- Cards: this one and its neighbours, loaded once each. ---
	const cards = new Map<number, Promise<Card>>();
	function fetchCard(id: number): Promise<Card> {
		let p = cards.get(id);
		if (!p) {
			p = call<Card>('GET', `/${mode.path}/${id}`);
			cards.set(id, p);
			p.catch(() => cards.delete(id)); // tried again when it is needed
			if (mode.mode === 'music') research(id); // there when the card is
		}
		return p;
	}
	let loaded: Card | null = $state.raw(null);
	const card = $derived([data.card, loaded].find((c) => c?.id === item.id) ?? null);
	let problem = $state('');
	async function show(id: number) {
		problem = '';
		try {
			const c = await fetchCard(id);
			if (item.id === id) loaded = c;
		} catch (e) {
			if (item.id === id) problem = e instanceof Error ? e.message : String(e);
		}
	}

	// --- Moving ---
	let scroller: HTMLElement | undefined = $state();
	let timer: ReturnType<typeof setTimeout> | undefined;
	beforeNavigate(() => clearTimeout(timer)); // going on by itself would call off going elsewhere
	function go(to: number) {
		clearTimeout(timer);
		if (to < 0 || to >= items.length || to === index) return;
		flushNote();
		shown = items[to].id;
		open = false;
		show(items[to].id);
		scroller?.scrollTo(0, 0);
		goto(address(to, items[to]), { shallow: true, replace: true });
		arrived();
	}
	function arrived() {
		note = items[index].rating?.note ?? '';
		if (items[index + 1]) fetchCard(items[index + 1].id).catch(() => {});
		place(items[index].id);
		if (leading) together.lead(at(items[index].id)); // the others' phones come along
		look(items[index].id);
	}

	// The list remembers the place; of quick moves only the last is sent.
	let placing: Promise<void> | null = null;
	let next: number | null = null;
	function place(id: number) {
		if (!list.id) return;
		next = id;
		placing ??= (async () => {
			while (next !== null) {
				const position: number = next;
				next = null;
				await call('PATCH', `/me/lists/${list.id}`, { position }).catch(() => {}); // the next move tries again
			}
		})().finally(() => (placing = null));
	}

	// --- The crew: who else has rated this one, and once the person has, what. ---
	let looks: Record<number, Look | null> = $state({});
	const others = $derived(data.crew && data.crew.members.length > 1 ? (looks[item.id] ?? null) : null);
	const turns = new Map<number, number>(); // one more with every change to the rating
	const turn = (id: number) => turns.get(id) ?? 0;
	async function look(id: number) {
		if (!data.crew) return;
		const asked = turn(id);
		const { crew } = await call<{ crew: Look | null }>('GET', `/me/crew/ratings/${mode.kind}/${id}`).catch(() => ({ crew: null }));
		// What was asked before a change is not true after it.
		if (turn(id) === asked) looks[id] = crew;
	}

	// --- Listening together: the one who leads takes the others along. ---
	const several = $derived(!!data.crew && data.crew.members.length > 1);
	const together: Together = untrack(() => follow?.together) ?? new Together(() => (leading ? 2000 : 15000));
	const leading: boolean = $derived(!follow && !!together.session?.you);
	const at = (id: number): Place => ({ year: list.year, mode: list.mode, id });
	let hearHere = $state(false); // a follower's phone is silent until asked, for each act
	let starting = $state(false);
	async function lead() {
		clearTimeout(timer);
		starting = true;
		error = '';
		await together.lead(at(item.id), true).catch((e) => (error = `Not started. ${e instanceof Error ? e.message : e}`));
		starting = false;
	}
	// Somebody rated it meanwhile: who, and once the person has rated it too, how.
	const rated = $derived(isAt(together.session, at(item.id)) ? together.session!.rated : null);
	let last: { id: number; rated: number } | null = null;
	$effect(() => {
		if (rated === null) return;
		const id = item.id;
		if (last?.id === id && last.rated !== rated) untrack(() => look(id));
		last = { id, rated };
	});

	// --- Rating ---
	const savers = new Map<number, Saver>();
	let error = $state('');
	let ratings: Record<number, Rating | null> = $state(untrack(() => Object.fromEntries(data.list.items.map((x) => [x.id, x.rating]))));
	const rating = $derived(ratings[item.id] ?? null);
	// Loaded again: an act may have been rated elsewhere (in Listen deeper, on another
	// device). What was changed on this page is newer.
	let known = untrack(() => data.list);
	$effect(() => {
		const fresh = data.list;
		if (fresh === known) return;
		known = fresh;
		untrack(() => {
			const untouched = note === (rating?.note ?? '');
			for (const x of fresh.items) if (!turn(x.id)) ratings[x.id] = x.rating;
			if (untouched) note = rating?.note ?? '';
			if (!card) show(item.id);
			look(item.id);
		});
	});

	function rate(r: Rating | null) {
		error = '';
		const { id, name } = item;
		let s = savers.get(id);
		if (!s) {
			const path = `/me/ratings/${mode.kind}/${id}`;
			s = new Saver(
				ratings[id] ?? null,
				async (r) => {
					if (r) looks[id] = (await call<{ crew: Look | null }>('PUT', path, r)).crew;
					else {
						await call('DELETE', path);
						looks[id] = null; // theirs is hidden again
					}
				},
				(r, why) => {
					ratings[id] = r;
					// What was typed stays: it is sent again with the next change, or when it is closed.
					if (item.id === id && !note.trim()) note = r?.note ?? '';
					error = `${name}: not saved. ${why.message}`;
				}
			);
			savers.set(id, s);
		}
		ratings[id] = r;
		turns.set(id, turn(id) + 1);
		s.set(r).then(() => {
			if (!ratings[id]) look(id);
		});
	}

	const PAUSE = 600;
	const READ = 2500; // with somebody else's rating to look at
	let advance = $state(true);
	function triage(t: Triage) {
		clearTimeout(timer);
		rate({ stars: rating?.stars ?? null, note: rating?.note ?? null, note_shared: rating?.note_shared ?? false, triage: t });
		// With the stars and the note open the person isn't done with this one.
		// Nor are the others with what plays for all.
		if (advance && !open && !leading && index < items.length - 1) timer = setTimeout(() => go(index + 1), others?.ratings.some((o) => o.rated && !o.you) ? READ : PAUSE);
	}
	function setAdvance(on: boolean) {
		advance = on;
		keep('advance', on ? '1' : '0');
	}

	// --- Stars and note, behind a tap ---
	let note = $state(untrack(() => data.list.items[data.index].rating?.note ?? ''));
	let noteBox: HTMLTextAreaElement | undefined = $state();
	let noteTimer: ReturnType<typeof setTimeout> | undefined;
	async function more(focusNote = false) {
		clearTimeout(timer);
		open = true;
		await tick();
		if (focusNote) noteBox?.focus();
	}
	const star = (stars: number | null) => rating && rate({ ...rating, stars });
	function flushNote() {
		clearTimeout(noteTimer);
		const text = note.trim() || null;
		if (rating && text !== (rating.note ?? null)) rate({ ...rating, note: text });
	}
	function typed() {
		clearTimeout(noteTimer);
		noteTimer = setTimeout(flushNote, 800);
	}
	function clear() {
		clearTimeout(noteTimer);
		note = '';
		rate(null);
	}

	// --- Keys: arrows, 1 2 3, s then 1-5, n ---
	let starKey = $state(false);
	function key(e: KeyboardEvent) {
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.key === 'Escape') {
			starKey = false;
			if (open) (flushNote(), (open = false));
			(document.activeElement as HTMLElement | null)?.blur();
			return;
		}
		if ((e.target as HTMLElement).closest('input, textarea, select')) return;
		const digit = /^[1-5]$/.test(e.key) ? Number(e.key) : 0;
		if (e.key === 'ArrowRight') go(index + 1);
		else if (e.key === 'ArrowLeft') go(index - 1);
		else if (starKey && digit) star(rating?.stars === digit ? null : digit);
		else if (digit && digit <= 3) triage(TRIAGES[digit - 1].triage);
		else if (e.key === 'n') more(true);
		else if (e.key === 's') {
			more();
			starKey = true;
			e.preventDefault();
			return;
		} else return;
		e.preventDefault();
		starKey = false;
	}

	// --- Swipe: sideways moves, up and down scrolls (touch-action: pan-y) ---
	let from: { x: number; y: number } | null = null;
	let shift = $state(0);
	function touchStart(e: TouchEvent) {
		const t = e.touches[0];
		// The video tabs scroll sideways themselves.
		const own = (e.target as HTMLElement).closest('.tabs');
		from = e.touches.length === 1 && !(own && own.scrollWidth > own.clientWidth) ? { x: t.clientX, y: t.clientY } : null;
	}
	function touchMove(e: TouchEvent) {
		if (!from) return;
		const dx = e.touches[0].clientX - from.x;
		const dy = e.touches[0].clientY - from.y;
		const end = dx > 0 ? index === 0 : index === items.length - 1;
		shift = Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5 ? (end ? dx / 5 : dx) : 0;
	}
	function touchEnd() {
		const by = shift;
		from = null;
		shift = 0;
		if (Math.abs(by) > 70) go(index + (by < 0 ? 1 : -1));
	}

	onMount(() => {
		advance = kept('advance') !== '0';
		cards.set(item.id, Promise.resolve(data.card));
		arrived();
		// The leader may have come here from elsewhere.
		const stop = several && !follow ? together.watch(() => leading && !isAt(together.session, at(item.id)) && together.lead(at(item.id))) : undefined;
		return () => {
			stop?.();
			clearTimeout(timer);
			flushNote();
			// The page that comes next may have been loaded before the last save arrived.
			const busy = [placing, ...[...savers.values()].map((s) => s.busy)].filter((p) => p !== null);
			if (busy.length) Promise.allSettled(busy).then(() => refreshAll());
		};
	});
</script>

<svelte:head><title>{item.name}</title></svelte:head>
<svelte:window onkeydown={key} onpagehide={flushNote} />

{#snippet listen()}
	<button class="chip" disabled={starting} onclick={lead}>{together.session ? 'Play this for all' : 'Listen together'}</button>
{/snippet}

<div class="card">
	<header class="row top" style:--done={(index + 1) / items.length}>
		<a class="button plain" href={back.href} aria-label={back.label}>‹</a>
		<span class="grow cut muted small">{list.name}</span>
		<Armadillo width={38} />
		{#if !follow && !alone}<span class="small count" aria-live="polite">{index + 1} / {items.length}</span>{/if}
	</header>

	<main bind:this={scroller} ontouchstart={touchStart} ontouchmove={touchMove} ontouchend={touchEnd} ontouchcancel={() => ((from = null), (shift = 0))} style:transform={shift ? `translateX(${shift}px)` : undefined}>
		{#if card}
			{#key card.id}
				{#if mode.mode === 'music'}{#if tabs((card as Artist).videos).length}{#if follow && !hearHere}<div class="elsewhere"><Scene /><p class="row"><span class="grow">It plays in the room.</span><button onclick={() => (hearHere = true)}>Play here</button></p></div>{:else}<Player act={card.id} videos={(card as Artist).videos} name={card.name} />{/if}{:else}<div class="top quiet"><Scene /></div>{/if}<Services act={card as Artist} />{/if}
				<div class="facts"><Facts mode={mode.mode} {card} {items} {go} {other} deeper={mode.mode === 'music' ? `/act/${card.id}?from=${encodeURIComponent(address(index, item))}` : null} here={address(index, item)} more={several && !follow && together.session !== undefined && !leading ? listen : undefined} /></div>
			{/key}
		{:else}
			<div class="facts">
				<h1>{item.name}</h1>
				{#if problem}
					<p class="skip">{problem}</p>
					<p><button onclick={() => show(item.id)}>Try again</button></p>
				{:else}
					<p class="muted">Loading…</p>
				{/if}
			</div>
		{/if}
	</main>

	<footer>
		{#if follow}{@render follow.strip()}{:else if several}<NowPlaying {together} here={isAt(together.session, at(item.id))} />{/if}
		{#if error}<p class="skip small" role="alert">{error}</p>{/if}
		{#if open}
			<div class="more" role="group" aria-label="Stars and note">
				{#if !rating}<p class="muted small">Choose must, maybe or skip first.</p>{/if}
				<div class="row">
					<div class="grow"><Stars {rating} give={star} /></div>
					<button onclick={clear} disabled={!rating}>Clear</button>
				</div>
				<textarea rows="2" maxlength="2000" placeholder="Note" aria-label="Note" disabled={!rating} bind:this={noteBox} bind:value={note} oninput={typed} onchange={flushNote}></textarea>
				{#if data.crew}
					<label class="row small"><input type="checkbox" disabled={!rating} checked={rating?.note_shared ?? false} onchange={(e) => rating && rate({ ...rating, note: note.trim() || null, note_shared: e.currentTarget.checked })} /> {data.crew.name} may read the note</label>
				{/if}
				{#if !alone}<label class="row small"><input type="checkbox" checked={advance} onchange={(e) => setAdvance(e.currentTarget.checked)} /> Go to the next one after rating</label>{/if}
			</div>
		{/if}
		{#if others}<Opinions look={others} />{/if}
		<RatingBar {rating} choose={triage}>
			<button class="toggle" aria-label="Stars and note" aria-expanded={open} onclick={() => (open ? (flushNote(), (open = false)) : more())}><Star full={!!rating?.stars} n={rating?.stars ?? undefined} />{#if rating?.note}<Icon name="note" />{/if}</button>
		</RatingBar>
		{#if alone}{@render alone()}{:else if !follow}<div class="moves">
			<button disabled={index === 0} onclick={() => go(index - 1)}><Icon name="left" /> Previous</button>
			{#if index < items.length - 1}<button onclick={() => go(index + 1)}>Next <Icon name="right" /></button>{:else}<a class="button" href={back.href}>Done</a>{/if}
		</div>{/if}
	</footer>
</div>

<style>
	.card { height: 100dvh; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; grid-template-columns: minmax(0, 1fr); overflow: hidden; max-width: 900px; margin: 0 auto; }
	header { padding: env(safe-area-inset-top) max(0.3rem, env(safe-area-inset-right)) 5px max(0.3rem, env(safe-area-inset-left)); gap: 0.2rem; }
	.quiet, .elsewhere { padding-top: 1.4rem; }
	.elsewhere { background: var(--night); color: #fff; }
	.elsewhere p { padding: 0.5rem 0.9rem; }
	.elsewhere button { color: var(--fg); }
	.count { padding: 0 0.6rem 0 0.4rem; font-variant-numeric: tabular-nums; white-space: nowrap; }
	main { overflow: hidden auto; overscroll-behavior: contain; touch-action: pan-y; }
	.facts { padding: 0.9rem; display: grid; gap: 0.7rem; grid-template-columns: minmax(0, 1fr); }
	footer { padding: 0.5rem max(0.6rem, env(safe-area-inset-right)) calc(0.5rem + env(safe-area-inset-bottom)) max(0.6rem, env(safe-area-inset-left)); border-top: 1px solid var(--line); background: var(--bg); display: grid; gap: 0.5rem; }
	.moves { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; }
	.toggle { min-width: 58px; }
	.more { display: grid; gap: 0.5rem; }
	textarea { width: 100%; resize: vertical; }
	input[type='checkbox'] { min-height: 0; width: 1.2rem; height: 1.2rem; }
	label { min-height: var(--tap); }
</style>
