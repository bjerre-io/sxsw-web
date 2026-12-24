<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main class="page">
	<div class="row">
		<h1 class="grow">SXSW</h1>
		<form method="POST" action="/auth/logout"><button title="Signed in as {data.user?.name}">Sign out</button></form>
	</div>
</main>
