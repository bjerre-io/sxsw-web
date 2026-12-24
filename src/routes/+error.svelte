<script lang="ts">
	import { page } from '$app/state';
</script>

<main class="page">
	<h1>{page.status === 404 ? 'Not found' : page.status === 403 ? 'Not allowed' : 'Something went wrong'}</h1>
	<p>{page.error?.message}</p>
	<p>
		{#if page.url.pathname === '/auth/failed'}
			<a class="button" href="/auth/login" data-sveltekit-reload>Sign in again</a>
		{:else}
			<a class="button" href="/">Home</a>
		{/if}
	</p>
</main>
