<script lang="ts">
	// The installed app's service worker and its "new version ready" bar
	// (docver sxsw-web, changes/first-version.md). A deploy is noticed two ways: SvelteKit's version
	// check (`updated`), and a new service worker waiting. Either way the page keeps
	// running its code until I choose Reload, so nothing is swapped under an open card.
	import { onMount } from 'svelte';
	import { updated } from '$app/state';

	let waiting: ServiceWorker | null = $state(null);
	let dismissed = $state(false);
	const show = $derived(!dismissed && (waiting !== null || updated.current));

	onMount(() => {
		if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
		let reloading = false;
		navigator.serviceWorker.addEventListener('controllerchange', () => {
			if (reloading) location.reload();
		});
		reloadNow = () => {
			reloading = true;
			if (waiting) waiting.postMessage('activate');
			else location.reload();
		};
		navigator.serviceWorker
			.register('/service-worker.js')
			.then((reg) => {
				// A worker already waiting means a deploy happened while no page was open on it.
				if (reg.waiting && navigator.serviceWorker.controller) waiting = reg.waiting;
				reg.addEventListener('updatefound', () => {
					const w = reg.installing;
					w?.addEventListener('statechange', () => {
						// "installed" with a controller: an update, not the first install.
						if (w.state === 'installed' && navigator.serviceWorker.controller) waiting = w;
					});
				});
			})
			.catch(() => {
				/* no service worker: the app still works as a plain page */
			});
	});

	let reloadNow = () => location.reload();
</script>

{#if show}
	<div class="update" role="status">
		<span>New version ready</span>
		<button onclick={() => reloadNow()}>Reload</button>
		<button class="x" aria-label="Not now" title="Not now" onclick={() => (dismissed = true)}>×</button>
	</div>
{/if}

<style>
	/* At the top: the bottom is the rating bar's. */
	.update {
		position: fixed; left: 50%; top: calc(0.5rem + env(safe-area-inset-top)); transform: translateX(-50%); z-index: 10;
		display: flex; align-items: center; gap: 0.6rem; white-space: nowrap;
		padding: 0.3rem 0.3rem 0.3rem 0.9rem; border-radius: var(--radius); max-width: calc(100vw - 1rem);
		background: var(--fg); color: var(--bg); box-shadow: 0 4px 18px rgb(0 0 0 / 0.3);
	}
	button { background: var(--bg); color: var(--fg); border: 0; }
	.x { background: none; color: inherit; font-size: 1.2rem; padding: 0; }
</style>
