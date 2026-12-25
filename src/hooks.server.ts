import { error, redirect } from '@sveltejs/kit';
import { env } from '#lib/server/env.js';
import type { Handle } from '@sveltejs/kit/hooks';
import { readSession, writeSession, clearSession } from '#lib/server/session.js';
import { NotAllowed, Refused, refresh } from '#lib/server/oidc.js';

// Only sign-in itself works without signing in.
const open = (p: string) => p.startsWith('/auth/');
// A join link opens signed out too, to keep its token (after the #, which no server
// sees) in the browser while the person signs in.
const either = (p: string) => p === '/join';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.token = null;
	const path = event.url.pathname;
	const secure = event.url.protocol === 'https:';

	if (!open(path)) {
		let s = await readSession(event.cookies, env.SESSION_KEY);
		if (s && s.exp - 60 < Date.now() / 1000) {
			try {
				s = await refresh(env, s);
				await writeSession(event.cookies, env.SESSION_KEY, s, secure);
			} catch (e) {
				if (!(e instanceof NotAllowed)) console.warn('refresh', e instanceof Error ? e.message : e);
				if (e instanceof NotAllowed) {
					clearSession(event.cookies, secure);
					s = null;
				} else if (s.exp > Date.now() / 1000) {
					// The access token still lasts for this request, whoever was faster to renew it
					// and whether or not the issuer can be reached.
				} else if (e instanceof Refused) {
					// Not signed out for good: a call next to this one may just have refreshed
					// and used this refresh token up. The cookie stays, since clearing it could
					// clear the new one: an API call is tried again (#lib/client.ts), and a page
					// goes by way of /auth/login, which sends back whoever has a session by then.
					s = null;
				} else if (either(path)) {
					s = null;
				} else {
					// The issuer can't be reached: that says nothing about the session.
					const message = "Sign-in can't be reached just now. Try again in a moment.";
					if (path.startsWith('/api/')) return Response.json({ error: 'unavailable', error_description: message }, { status: 503 });
					throw error(503, message);
				}
			}
		}
		if (!s && !either(path)) {
			if (path.startsWith('/api/')) {
				return Response.json({ error: 'invalid_token', error_description: 'Sign in again' }, { status: 401 });
			}
			throw redirect(303, '/auth/login?next=' + encodeURIComponent(path + event.url.search));
		}
		event.locals.user = s?.user ?? null;
		event.locals.token = s?.access ?? null;
	}

	const res = await resolve(event);
	res.headers.set('x-content-type-options', 'nosniff');
	// YouTube's player refuses to play without a referrer (docver sxsw-web,
	// changes/first-version.md), so not same-origin; the path stays private.
	res.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	res.headers.set('x-frame-options', 'DENY');
	// Pages carry the person's lists and ratings.
	if (!res.headers.has('cache-control')) res.headers.set('cache-control', 'private, no-store');
	return res;
};
