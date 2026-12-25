<script lang="ts">
	// One card by itself, from the filter page or named on another card. Going through many
	// is what a list is for; one can be started here.
	import { page } from '$app/state';
	import Cards from '#lib/components/Cards.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	// Without the name of the action that failed.
	const search = $derived(page.url.search.replace(/^\?\/start&?/, '?'));
	let starting = false; // tapped twice is one list
	const once = (e: SubmitEvent) => (starting ? e.preventDefault() : (starting = true));
</script>

<svelte:window onpageshow={() => (starting = false)} />

{#key data.card.id}
	<Cards {data} back={{ href: data.back, label: 'Back' }} address={(_, item) => `/look/${item.id}${search}`} other={(id) => `/look/${id}${search}`}>
		{#snippet alone()}
			{#if form?.error}<p class="skip small" role="alert">{form.error}</p>{/if}
			{#if data.count}
				<form method="POST" action="?/start&{search.slice(1)}" onsubmit={once}>
					<button>{data.own ? 'Open your list here' : `Start a list of ${data.count} from here`}</button>
				</form>
			{:else}
				<a class="button" href={data.back}>Back</a>
			{/if}
		{/snippet}
	</Cards>
{/key}

<style>
	form { display: grid; }
</style>
