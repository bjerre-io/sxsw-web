<script lang="ts">
	import Cards from '#lib/components/Cards.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Cards {data} back={{ href: `/showcases/${data.showcase}${data.from}`, label: 'Back to the showcase' }} address={(_, item) => `/showcases/${data.showcase}/${item.id}${data.from}`} />
