<script lang="ts">
	// An act's videos in YouTube's privacy-enhanced player. The first one plays when the
	// card opens. It starts silent, because a browser may refuse to start one with sound,
	// and turns the sound on once it plays. Where that isn't allowed the browser pauses
	// it: then it goes on silent, until the person taps.
	// YouTube sometimes stops a video about a minute in: the player goes black and back to
	// "not started", without an error. Then the card says so and offers a way on.
	import { onMount } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { tabs } from '#lib/show.js';
	import type { Video } from '#lib/types.js';

	// deep: every clip there is, one after the other; the page around it lists them.
	let { videos, name, deep = false, chosen = $bindable(null) }: { videos: Video[] | null; name: string; deep?: boolean; chosen?: string | null } = $props();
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
		try {
			localStorage.setItem('sound', want ? '1' : '0');
		} catch {
			/* private mode: for this card only */
		}
		if (want) {
			unmute();
			command('playVideo');
		} else {
			muted = true;
			command('mute');
		}
	}

	/** On to the next clip; the last one stays. */
	function playOn() {
		const next = all[all.indexOf(now) + 1];
		if (deep && next) chosen = next.id;
	}
	let goingOn: ReturnType<typeof setTimeout> | undefined;
	function stops() {
		stopped = true;
		if (deep) goingOn = setTimeout(playOn, 6000); // time to choose otherwise
	}

	function playAgain() {
		clearTimeout(goingOn);
		again = { id: now.id, at, times: again.times + 1 };
		stopped = false;
	}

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
			if (message.event === 'onError') return playOn(); // YouTube won't play this one here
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
		if (info.playerState === ENDED && began) return playOn();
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
		try {
			want = localStorage.getItem('sound') !== '0';
		} catch {
			/* private mode */
		}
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
		<div class="frame">
			{#key `${now.id} ${again.times}`}
				<iframe bind:this={frame} onload={loaded} src={src(now.id)} title="{name}: {now.title ?? now.label}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>
			{/key}
		</div>
		<div class="row bar">
			<div class="tabs" role="group" aria-label="Videos">
				{#if !deep}
					{#each all as t (t.id)}
						<button class="chip" aria-pressed={t.id === now.id} title={t.title} onclick={() => (chosen = t.id)}>{t.label}</button>
					{/each}
				{/if}
			</div>
			<button class="sound" aria-pressed={!muted} onclick={toggleSound}><Icon name={muted ? 'muted' : 'sound'} /> Sound {muted ? 'off' : 'on'}</button>
		</div>
		{#if stopped}
			<div class="row stopped" role="status">
				<span>YouTube stopped this video.</span>
				<a class="chip" href="https://www.youtube.com/watch?v={now.id}{at ? `&t=${at}s` : ''}" target="_blank" rel="noopener">Open in YouTube</a>
				<button class="chip" onclick={playAgain}>Play again</button>
			</div>
		{/if}
		{#if refused && !stopped}<p class="muted small hint">This browser starts videos without sound. Tap the video to hear it.</p>{/if}
	</div>
{/if}

<style>
	/* Never so tall that the facts disappear: on a wide window the width follows. */
	.frame { aspect-ratio: 16 / 9; width: min(100%, 50dvh * 16 / 9); margin: 0 auto; background: #000; }
	iframe { width: 100%; height: 100%; border: 0; display: block; }
	.bar { padding: 0.4rem 0.9rem 0; }
	.tabs { flex: 1; min-width: 0; display: flex; gap: 0.4rem; overflow-x: auto; scrollbar-width: none; }
	.tabs button { flex: none; }
	.sound { flex: none; font-size: 0.9rem; padding: 0.2rem 0.7rem; white-space: nowrap; }
	.stopped { padding: 0.4rem 0.9rem 0; gap: 0.5rem; flex-wrap: wrap; }
	.stopped span { flex: 1 1 auto; }
	.stopped a, .stopped button { flex: none; }
	.hint { padding: 0.3rem 0.9rem 0; }
</style>
