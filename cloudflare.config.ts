// sxsw-web on Cloudflare Workers (SvelteKit with @sveltejs/adapter-cloudflare).
// Secrets, set from files in /dev/shm: OIDC_CLIENT_SECRET, SESSION_KEY (base64 of 32 bytes).
// API is a service binding to api-auth: a plain fetch() to a Worker route in the same
// zone is refused (error 1042).
import { bindings, defineConfig } from "cf/config";

// Local development and the end-to-end tests: sign-in and API of sxsw-mcp's dev server
// (README, Development). Never set for a deploy; `npm run deploy` refuses it.
const dev = process.env.SXSW_DEV === "1";

export default defineConfig({
	worker: {
		name: "sxsw-web",
		compatibilityDate: "2026-12-01",
		compatibilityFlags: [
			"nodejs_als",
		],
		workersDev: false,
		previewUrls: false,
		observability: {
			enabled: true,
		},
		domains: [
			"sxsw.bjerre.io",
		],
		env: {
			ISSUER: bindings.text(dev ? process.env.DEV_ISSUER! : "https://auth.bjerre.io/auth/v1/"),
			OIDC_CLIENT_ID: bindings.text("sxsw-web"),
			API_BASE: bindings.text("https://api.bjerre.io/sxsw/api"),
			PUBLIC_URL: bindings.text(dev ? process.env.DEV_PUBLIC_URL! : "https://sxsw.bjerre.io"),
			READ_GROUP: bindings.text("sxsw"),
			WRITE_GROUP: bindings.text("sxsw-write"),
			TOGETHER_GROUP: bindings.text("sxsw-together"),
			OIDC_CLIENT_SECRET: bindings.secret(),
			SESSION_KEY: bindings.secret(),
			...(dev
				? { API_DIRECT: bindings.text(process.env.DEV_API!) }
				: { API: bindings.worker({ worker: "api-auth" }) }),
			// live/: deployed first, by `npm run deploy:live`.
			ROOM: bindings.durableObject({ worker: "sxsw-live", exportName: "Room" }),
			ASSETS: bindings.assets(),
		},
	},
});
