<script lang="ts">
	import Cards from '#lib/components/Cards.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Cards {data} back={{ href: `/l/${data.list.id}`, label: 'Back to the list' }} address={(i) => `/l/${data.list.id}/${i + 1}`} />
