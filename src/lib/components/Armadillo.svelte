<script lang="ts">
	// The armadillo with headphones, as in the app's icon; the gaps in its shell have the
	// colour behind it (--behind).
	let { width = 44, ...at }: { width?: number; x?: number; y?: number } = $props();
</script>

<svg {...at} viewBox="18 148 482 228" {width} height={(width * 228) / 482} aria-hidden="true"><svg x="0" y="0" width="512" height="372" viewBox="0 0 512 372"><circle cx="198" cy="372" r="186" fill="var(--behind)"/><circle cx="198" cy="372" r="176" fill="#ff2e63"/><circle cx="229" cy="372" r="177" fill="var(--behind)"/><circle cx="229" cy="372" r="167" fill="#ff4d3d"/><circle cx="260" cy="372" r="168" fill="var(--behind)"/><circle cx="260" cy="372" r="158" fill="#ff7a1a"/><circle cx="291" cy="372" r="159" fill="var(--behind)"/><circle cx="291" cy="372" r="149" fill="#ffa800"/><circle cx="322" cy="372" r="150" fill="var(--behind)"/><circle cx="322" cy="372" r="140" fill="#ffd000"/></svg><path d="M352 262C340 214 350 180 372 160C392 186 398 220 388 262Z" fill="var(--behind)" stroke="var(--behind)" stroke-width="20"/><path d="M338 372V262C362 236 394 238 414 262L494 356V372Z" fill="var(--behind)" stroke="var(--behind)" stroke-width="20"/><path d="M352 262C340 214 350 180 372 160C392 186 398 220 388 262Z" fill="#fff"/><path d="M338 372V262C362 236 394 238 414 262L494 356V372Z" fill="#fff"/><path d="M352 318C346 262 352 232 386 226" fill="none" stroke="var(--behind)" stroke-width="38"/><path d="M352 318C346 262 352 234 392 226" fill="none" stroke="#ff2e63" stroke-width="18"/><circle cx="354" cy="316" r="52" fill="var(--behind)"/><circle cx="354" cy="316" r="41" fill="#ff2e63"/><circle cx="354" cy="316" r="13" fill="var(--behind)"/><path d="M418 304h26" stroke="var(--behind)" stroke-width="15"/></svg>

<style>
	svg { --behind: var(--night); flex: none; }
</style>
