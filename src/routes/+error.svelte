<script lang="ts">
	import { page } from '$app/state';
	import Scene from '#lib/components/Scene.svelte';
</script>

<main class="page">
	<header class="top"><h1>{page.status === 404 ? 'Not found' : page.status === 403 ? 'Not allowed' : 'Something went wrong'}</h1><Scene /></header>
	<p>{page.status === 404 ? "This isn't here any more, or it isn't shared with you." : page.error?.message}</p>
	<p>
		{#if page.url.pathname === '/auth/failed'}
			<a class="button" href="/auth/login" data-sveltekit-reload>Sign in again</a>
		{:else}
			{#if page.status >= 500}<a class="button" href={page.url.href} data-sveltekit-reload>Try again</a>{/if}
			<a class="button" href="/">Home</a>
		{/if}
	</p>
</main>

<style>
	.top { padding-bottom: 5px; }
	h1 { padding-top: 0.6rem; }
</style>
