declare module 'cloudflare:workers' {
	export const env: unknown;
	/** Goes on with it after the answer. */
	export function waitUntil(work: Promise<unknown>): void;
}
