import { redirect } from '@sveltejs/kit';
import { env } from '#lib/server/env.js';
import { authorizeURL } from '#lib/server/oidc.js';
import { random, readSession, seal } from '#lib/server/session.js';
import type { RequestHandler } from './$types';

// Starts sign-in. state, nonce, the PKCE verifier and where to go back to are kept in
// a short-lived encrypted cookie on /auth.
export const GET: RequestHandler = async ({ url, cookies }) => {
	let next = url.searchParams.get('next') ?? '/';
	if (!/^\/(?![/\\])/.test(next)) next = '/'; // this app's own pages only
	// A page that lost the race to renew the session (hooks.server.ts): it is there now.
	const s = await readSession(cookies, env.SESSION_KEY);
	if (s && s.exp - 60 > Date.now() / 1000) throw redirect(303, next);
	const flow = { state: random(), nonce: random(), verifier: random(48), next };
	cookies.set('sxsw_oidc', await seal(flow, env.SESSION_KEY, 600), {
		path: '/auth',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		maxAge: 600
	});
	throw redirect(303, await authorizeURL(env, flow.state, flow.nonce, flow.verifier), { external: [new URL(env.ISSUER).origin] });
};
