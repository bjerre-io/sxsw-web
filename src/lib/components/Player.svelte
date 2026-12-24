<script lang="ts">
	// An act's videos in YouTube's privacy-enhanced player. The first one plays when the
	// card opens, without sound: browsers allow no more until the person taps.
	import { tabs } from '#lib/show.js';
	import type { Video } from '#lib/types.js';

	let { videos, name }: { videos: Video[] | null; name: string } = $props();
	const all = $derived(tabs(videos));
	let chosen: string | null = $state(null);
	const now = $derived(all.find((t) => t.id === chosen) ?? all[0]);
	let sound = $state(false);
	let frame: HTMLIFrameElement | undefined = $state();

	const PLAYER = 'https://www.youtube-nocookie.com';
	const src = (id: string) => `${PLAYER}/embed/${id}?autoplay=1&mute=1&playsinline=1&rel=0&enablejsapi=1`;

	function command(func: string) {
		frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), PLAYER);
	}
	function toggleSound() {
		sound = !sound;
		command(sound ? 'unMute' : 'mute');
	}
	function choose(id: string) {
		chosen = id;
		sound = false; // the new player starts without
	}
</script>

{#if now}
	<div class="player">
		<div class="frame">
			{#key now.id}
				<iframe bind:this={frame} src={src(now.id)} title="{name}: {now.title ?? now.label}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>
			{/key}
		</div>
		<div class="row bar">
			<div class="tabs" role="group" aria-label="Videos">
				{#each all as t (t.id)}
					<button class="chip" aria-pressed={t.id === now.id} title={t.title} onclick={() => choose(t.id)}>{t.label}</button>
				{/each}
			</div>
			<button class="plain sound" aria-pressed={sound} aria-label="Sound" title={sound ? 'Sound off' : 'Sound on'} onclick={toggleSound}>{sound ? '🔊' : '🔇'}</button>
		</div>
	</div>
{/if}

<style>
	/* Never so tall that the facts disappear: on a wide window the width follows. */
	.frame { aspect-ratio: 16 / 9; width: min(100%, 50dvh * 16 / 9); margin: 0 auto; background: #000; }
	iframe { width: 100%; height: 100%; border: 0; display: block; }
	.bar { padding: 0.4rem 0.9rem 0; }
	.tabs { flex: 1; min-width: 0; display: flex; gap: 0.4rem; overflow-x: auto; scrollbar-width: none; }
	.tabs button { flex: none; }
	.sound { flex: none; font-size: 1.2rem; }
</style>
