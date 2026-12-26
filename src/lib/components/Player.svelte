<script lang="ts">
	// An act's videos in YouTube's privacy-enhanced player. The first one plays when the
	// card opens. It starts silent, because a browser may refuse to start one with sound,
	// and turns the sound on once it plays. Where that isn't allowed the browser pauses
	// it: then it goes on silent, until the person taps.
	// YouTube sometimes stops a video about a minute in: the player goes black and back to
	// "not started", without an error. Then the card says so and offers a way on.
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, untrack, type Snippet } from 'svelte';
	import { keep, kept } from '#lib/kept.js';
	import { remote } from '#lib/remote.svelte.js';
	import Icon from '#lib/components/Icon.svelte';
	import { tabs } from '#lib/show.js';
	import type { Video } from '#lib/types.js';

	// deep: every clip there is, one after the other; the page around it lists them.
	// follower: the crew's session plays on the TV and somebody else leads. Then here is
	// whether this act plays on this phone all the same, and to() changes that.
	// behind: the crew has gone on from this act. The TV plays theirs, and is not sent this one.
	let {
		videos,
		act,
		name,
		deep = false,
		chosen = $bindable(null),
		follower,
		behind = false,
		over,
		extra
	}: { videos: Video[] | null; act: number; name: string; deep?: boolean; chosen?: string | null; follower?: { here: boolean; to: (here: boolean) => void }; behind?: boolean; /** The clip is over, or won't go on; false: it plays (again). */ over?: (is: boolean) => void; /** More for the row of play settings. */ extra?: Snippet } = $props();
	const tv = $derived(follower?.here ? null : remote.tv);
	const all = $derived(tabs(videos, deep));
	const now = $derived(all.find((t) => t.id === chosen) ?? all[0]);
	let frame: HTMLIFrameElement | undefined = $state();

	const PLAYER = 'https://www.youtube-nocookie.com';
	let again = $state({ id: '', at: 0, times: 0 }); // played again from where it stopped
	const from = $derived(again.id === now?.id ? again.at : 0);
	const src = (id: string) =>
		`${PLAYER}/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0&enablejsapi=1${from ? `&start=${from}` : ''}`;

	let want = true; // the person's choice, kept on this device
	let muted = $state(true); // what the player does
	let refused = $state(false);
	let began = false;
	let asked = 0; // when the sound was last turned on
	let hello: ReturnType<typeof setInterval> | undefined;
	let at = $state(0); // how far it has played, in whole seconds
	let stopped = $state(false);
	let barred: string[] = $state([]);
	let stopping: ReturnType<typeof setTimeout> | undefined;

	function send(message: object) {
		frame?.contentWindow?.postMessage(JSON.stringify(message), PLAYER);
	}
	const command = (func: string) => send({ event: 'command', func, args: [] });

	function unmute() {
		asked = Date.now();
		refused = false;
		muted = false;
		command('unMute');
	}
	function toggleSound() {
		want = muted;
		keep('sound', want ? '1' : '0');
		if (want) {
			unmute();
			command('playVideo');
		} else {
			muted = true;
			command('mute');
		}
	}

	let ended = false;
	function ends(is: boolean) {
		if (is === ended) return;
		ended = is;
		over?.(is);
	}

	function pick(id: string) {
		ends(false);
		chosen = id;
		if (tv) remote.choose(act, id);
	}
	/** On to the next clip; the last one stays. */
	function playOn() {
		const next = all[all.indexOf(now) + 1];
		if (deep && next) pick(next.id);
	}
	/** YouTube won't play this one here: the next, on a card too. */
	function wontPlay() {
		barred = [...barred, now.id];
		const next = all.slice(all.indexOf(now) + 1).find((t) => !barred.includes(t.id));
		if (next) chosen = next.id;
		else ends(true);
	}
	let goingOn: ReturnType<typeof setTimeout> | undefined;
	function stops() {
		stopped = true;
		ends(true);
		if (deep) goingOn = setTimeout(playOn, 6000); // time to choose otherwise
	}

	function playAgain() {
		ends(false);
		clearTimeout(goingOn);
		again = { id: now.id, at, times: again.times + 1 };
		stopped = false;
	}

	// --- On a TV instead: this page is its remote, and silent. ---
	const FLICK = 500; // somebody going through quickly doesn't send every act to the TV
	// The crew has the remote too, and this act is on or on its way: the TV says which clip.
	const told = $derived(remote.shared && remote.act === act);
	const theirs = $derived(remote.now?.state === 'ad' || !!videos?.some((v) => v.video_id === remote.now?.video_id));
	// Asked for, or about to be: only after the answer can something else be on.
	const coming = $derived(
		remote.waiting || (told ? remote.expecting && !theirs : !remote.now || (!!now && remote.now.video_id !== now.id && !remote.wants(now.id)))
	);
	const elsewhere = $derived(!coming && (told ? !theirs : remote.now?.video_id !== now?.id));
	$effect(() => {
		const id = now?.id;
		if (!tv || !id || told || behind || remote.wants(id)) return;
		const t = setTimeout(() => remote.play(act, id), FLICK);
		return () => clearTimeout(t);
	});
	$effect(() => {
		const on = remote.now?.video_id;
		if (tv && told && !remote.waiting && on && all.some((t) => t.id === on)) chosen = on;
	});
	$effect(() => {
		if (tv && deep && remote.now?.state === 'ended' && remote.now.video_id === now?.id) playOn();
	});
	$effect(() => {
		const state = remote.now?.state;
		if (!tv || (state !== 'ended' && state !== 'playing')) return;
		const is = state === 'ended' && remote.now?.video_id === now?.id;
		untrack(() => ends(is));
	});
	// The address as it is now: going from card to card changes it without the page's knowledge.
	const toTVs = () => goto(`/tv?from=${encodeURIComponent(location.pathname + location.search)}`);
	let finding = $state(false);
	async function toTV() {
		finding = true;
		const tv = await remote.find().catch(() => null);
		finding = false;
		if (tv) remote.use(tv);
		else toTVs();
	}
	const SAYS = { playing: 'Playing', paused: 'Paused', ad: 'An ad first', loading: 'Starting', ended: 'Ended' };

	/** A new player: it reports its state once it has been greeted. */
	function loaded() {
		clearInterval(hello);
		clearTimeout(stopping);
		clearTimeout(goingOn);
		stopping = undefined;
		stopped = false;
		at = from;
		muted = true;
		refused = began = false;
		asked = 0;
		let left = 20;
		const greet = () => (left-- > 0 ? send({ event: 'listening', id: 1, channel: 'widget' }) : clearInterval(hello));
		hello = setInterval(greet, 250);
		greet();
	}
	// Not onload=: the server writes that into the page as a script, which the CSP refuses.
	const greets = (el: HTMLIFrameElement) => {
		el.addEventListener('load', loaded);
		return () => el.removeEventListener('load', loaded);
	};
	const UNSTARTED = -1;
	const ENDED = 0;
	const PLAYING = 1;
	const PAUSED = 2;
	function heard(e: MessageEvent) {
		if (e.origin !== PLAYER || !frame || e.source !== frame.contentWindow) return;
		clearInterval(hello);
		let info: { playerState?: number; muted?: boolean; currentTime?: number } | null = null;
		try {
			const message = JSON.parse(e.data);
			if (message.event === 'onError') return wontPlay();
			info = message.info;
		} catch {
			return;
		}
		if (!info || typeof info !== 'object') return;
		if (info.currentTime && info.currentTime >= 1) at = Math.floor(info.currentTime); // 0 once stopped
		if (info.playerState !== undefined) {
			if (info.playerState !== UNSTARTED) {
				clearTimeout(stopping);
				stopping = undefined;
				clearTimeout(goingOn);
				stopped = false;
			} else if (began) stopping ??= setTimeout(stops, 1500); // not a passing state
		}
		if (info.playerState === ENDED && began) {
			ends(true);
			return playOn();
		}
		if (info.playerState === PLAYING) ends(false);
		const justAsked = Date.now() - asked < 1500;
		if (info.playerState === PLAYING && !began) {
			began = true;
			if (want) unmute();
		} else if (info.playerState === PAUSED && justAsked) {
			asked = 0;
			refused = muted = true;
			command('mute');
			command('playVideo');
		} else if (typeof info.muted === 'boolean' && !justAsked) {
			muted = info.muted; // changed with the player's own button
			if (!muted) refused = false;
		}
	}
	onMount(() => {
		want = kept('sound') !== '0';
		loaded(); // the frame of the first page may have loaded before this ran
		return () => {
			clearInterval(hello);
			clearTimeout(stopping);
			clearTimeout(goingOn);
		};
	});
</script>

<svelte:window onmessage={heard} />

{#if now}
	<div class="player">
		{#if tv}
			<div class="tv" role="group" aria-label="On the TV">
				<p class="row"><Icon name="tv" /><strong class="grow cut">{tv.name}</strong>
					<span class="small" role="status">{#if behind}The crew has gone on{:else if remote.error}{:else if coming}Waiting for the TV…{:else if elsewhere}{remote.now ? 'Something else is on' : 'The TV reports nothing'}{:else if remote.now}{SAYS[remote.now.state]}{/if}</span></p>
				{#if remote.error && !behind}<p class="small" role="alert">{remote.error}</p>{/if}
				<div class="row wrap">
					{#if (remote.error || elsewhere) && !behind}
						<button class="primary" onclick={() => remote.play(act, now.id)}>{remote.error ? 'Try again' : 'Play this'}</button>
					{:else}
						<button disabled={behind ? !remote.now : coming || remote.now?.state === 'ended'} onclick={() => remote.toggle()}>{remote.now?.state === 'paused' ? 'Resume' : 'Pause'}</button>
					{/if}
					<button onclick={() => (follower ? follower.to(true) : remote.off())}>Play here</button>
					{#if remote.error && !behind}<a class="button" href="https://www.youtube.com/watch?v={now.id}" target="_blank" rel="noopener">Open in YouTube</a>{/if}
					{#if !follower}<button class="plain more" onclick={toTVs}>TVs</button>{/if}
				</div>
			</div>
		{:else}
		<div class="stay"><div class="frame">
			{#key `${now.id} ${again.times}`}
				<iframe bind:this={frame} {@attach greets} src={src(now.id)} title="{name}: {now.title ?? now.label}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>
			{/key}
		</div></div>
		{/if}
		<div class="row bar">
			<div class="tabs" role="group" aria-label="Videos">
				{#if !deep}
					{#each all as t (t.id)}
						<button class="chip" aria-pressed={t.id === now.id} disabled={!!tv && behind} title={t.title} onclick={() => pick(t.id)}>{t.label}</button>
					{/each}
				{/if}
			</div>
			{#if !tv}
			{#if page.data.user?.listens}<button class="sound" aria-label="Play on a TV" title="Play on a TV" disabled={finding} onclick={() => (follower ? follower.to(false) : toTV())}><Icon name="tv" /></button>{/if}
			<button class="sound" aria-pressed={!muted} aria-label="Sound {muted ? 'off' : 'on'}" title="Sound {muted ? 'off' : 'on'}" onclick={toggleSound}><Icon name={muted ? 'muted' : 'sound'} /></button>
			{/if}
			{@render extra?.()}
		</div>
		{#if barred.includes(now.id) && !tv}
			<div class="row stopped" role="status">
				<span>YouTube doesn't play this one here.</span>
				<a class="chip" href="https://www.youtube.com/watch?v={now.id}" target="_blank" rel="noopener">Open in YouTube</a>
			</div>
		{:else if stopped && !tv}
			<div class="row stopped" role="status">
				<span>YouTube stopped this video.</span>
				<a class="chip" href="https://www.youtube.com/watch?v={now.id}{at ? `&t=${at}s` : ''}" target="_blank" rel="noopener">Open in YouTube</a>
				<button class="chip" onclick={playAgain}>Play again</button>
			</div>
		{/if}
		{#if refused && !stopped && !tv}<p class="muted small hint">This browser starts videos without sound. Tap the video to hear it.</p>{/if}
	</div>
{/if}

<style>
	/* The video stays while the page's text goes by under it; what is below it scrolls away. */
	.player { display: contents; }
	.stay { position: sticky; top: var(--stay, 0px); z-index: 2; background: var(--bg); }
	@media (max-height: 500px) { .stay { position: static; } } /* a phone on its side: it would cover all */
	/* Never so tall that the facts disappear: on a wide window the width follows. */
	.frame { aspect-ratio: 16 / 9; width: min(100%, 50dvh * 16 / 9); margin: 0 auto; background: #000; }
	iframe { width: 100%; height: 100%; border: 0; display: block; }
	.tv { background: var(--night); color: #fff; padding: 0.9rem; display: grid; gap: 0.6rem; }
	.tv button:not(.primary), .tv a { color: var(--fg); }
	.tv button.more:not(.primary) { color: #fff; padding: 0 0.5rem; margin-left: auto; }
	.wrap { flex-wrap: wrap; }
	.tv [role='alert']::first-letter { text-transform: uppercase; }
	.bar { padding: 0.4rem 0.9rem 0; }
	.tabs { flex: 1; min-width: 0; display: flex; gap: 0.4rem; overflow-x: auto; scrollbar-width: none; }
	.tabs button { flex: none; }
	.sound { flex: none; font-size: 0.9rem; padding: 0.2rem 0.7rem; white-space: nowrap; }
	.stopped { padding: 0.4rem 0.9rem 0; gap: 0.5rem; flex-wrap: wrap; }
	.stopped span { flex: 1 1 auto; }
	.stopped a, .stopped button { flex: none; }
	.hint { padding: 0.3rem 0.9rem 0; }
</style>
