import { redirect } from '@sveltejs/kit';
import { env } from '#lib/server/env.js';
import type { Handle } from '@sveltejs/kit/hooks';
import { readSession, writeSession, clearSession } from '#lib/server/session.js';
import { NotAllowed, refresh } from '#lib/server/oidc.js';

// Only sign-in itself works without signing in.
const open = (p: string) => p.startsWith('/auth/');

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
				s = null;
				// A card's calls run side by side: another one may just have refreshed and
				// used this refresh token up. So an API call leaves the cookie alone (the
				// browser tries again, #lib/client.ts), and only a page load signs out.
				if (!path.startsWith('/api/')) clearSession(event.cookies, secure);
			}
		}
		if (!s) {
			if (path.startsWith('/api/')) {
				return Response.json({ error: 'invalid_token', error_description: 'Sign in again' }, { status: 401 });
			}
			throw redirect(303, '/auth/login?next=' + encodeURIComponent(path + event.url.search));
		}
		event.locals.user = s.user;
		event.locals.token = s.access;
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
