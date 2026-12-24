<script lang="ts">
	// The TVs to play on: choose one, pair one by the code it shows, forget one.
	import { goto, refreshAll } from '$app/navigation';
	import { call } from '#lib/client.js';
	import { remote } from '#lib/remote.svelte.js';
	import type { TV } from '#lib/types.js';
	import Armadillo from '#lib/components/Armadillo.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let code = $state('');
	let name = $state('Living room');
	let busy = $state(false);
	let error = $state('');
	let forgetting: number | null = $state(null);

	async function run(f: () => Promise<unknown>) {
		if (busy) return;
		busy = true;
		error = '';
		try {
			await f();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		}
		busy = false;
	}
	async function use(tv: TV) {
		remote.use(tv);
		await goto(data.from);
	}
	const pair = (e: SubmitEvent) => {
		e.preventDefault();
		run(async () => {
			const { id } = await call<{ id: number }>('POST', '/me/tvs', { code, name });
			await use({ id, name: name.trim(), mine: true });
		});
	};
	const forget = (tv: TV) =>
		run(async () => {
			await call('DELETE', `/me/tvs/${tv.id}`);
			if (remote.tv?.id === tv.id) remote.off();
			forgetting = null;
			await refreshAll();
		});
</script>

<svelte:head><title>Play on a TV</title></svelte:head>

<main class="page" aria-busy={busy}>
	<header class="row top">
		<a class="button plain" href={data.from} aria-label="Back">‹</a>
		<h1 class="grow">Play on a TV</h1>
		<Armadillo />
	</header>
	{#if error}<p class="skip" role="alert">{error}</p>{/if}

	{#if data.tvs.length}
		<ul aria-label="TVs">
			{#each data.tvs as tv (tv.id)}
				<li class="row">
					<span class="grow"><strong>{tv.name}</strong>{#if !tv.mine}<span class="muted small">{' · from your crew'}</span>{/if}</span>
					{#if forgetting === tv.id}
						<button class="skip" disabled={busy} onclick={() => forget(tv)}>Forget it</button>
						<button onclick={() => (forgetting = null)}>Keep</button>
					{:else}
						{#if tv.mine}<button onclick={() => (forgetting = tv.id)}>Forget…</button>{/if}
						<button class="primary" onclick={() => use(tv)}>Use</button>
					{/if}
				</li>
			{/each}
		</ul>
		<p class="muted small">Open YouTube on the TV before you play. This app can't start it.</p>
	{/if}

	<section aria-label="Pair a TV">
		<h2>{data.tvs.length ? 'Pair another TV' : 'Pair a TV'}</h2>
		<ol class="steps">
			<li>Open <strong>YouTube</strong> on the TV.</li>
			<li>Go to <strong>Settings</strong>, then <strong>Link with TV code</strong>.</li>
			<li>Type the code here.</li>
		</ol>
		<form onsubmit={pair}>
			<label>Code on the TV <input bind:value={code} required inputmode="numeric" autocomplete="off" maxlength="20" placeholder="123 456 789 012" /></label>
			<label>Name of the TV <input bind:value={name} required maxlength="60" autocomplete="off" /></label>
			<button class={{ primary: !data.tvs.length }} disabled={busy}>Pair</button>
		</form>
		<p class="muted small">Once is enough. Your crew can play on it too.</p>
	</section>
</main>

<style>
	section, form { display: grid; gap: 0.7rem; grid-template-columns: minmax(0, 1fr); }
	label { display: grid; gap: 0.3rem; }
	ul li { padding: 0.5rem 0; border-bottom: 1px solid var(--line); }
	.steps { list-style: decimal; padding-left: 1.3rem; }
</style>
