import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

// Where signing out may lead: a form's redirect counts as its target (form-action).
const issuer = new URL(process.env.DEV_ISSUER ?? 'https://auth.bjerre.io').origin;

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			// Test runs side by side would want the same port for a debugger.
			adapter: adapter(process.env.SXSW_DEV === '1' ? { inspectorPort: false } : {}),
			// Registered by the root layout, in production builds only.
			serviceWorker: { register: false },
			// Scripts of this app only (SvelteKit adds nonces for its own inline one). The
			// only outside things are YouTube's privacy-enhanced player and thumbnails.
			csp: {
				mode: 'nonce',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'https://i.ytimg.com'],
					'frame-src': ['https://www.youtube-nocookie.com'],
					'connect-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self', issuer as 'https://auth.bjerre.io'],
					'frame-ancestors': ['none']
				}
			}
		})
	],
	test: { include: ['src/**/*.test.ts'], environment: 'node' }
});
