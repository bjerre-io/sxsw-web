import { redirect } from '@sveltejs/kit';
import { env } from '#lib/server/env.js';
import { finish, NotAllowed } from '#lib/server/oidc.js';
import { unseal, writeSession } from '#lib/server/session.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const secure = url.protocol === 'https:';
	const raw = cookies.get('sxsw_oidc');
	cookies.delete('sxsw_oidc', { path: '/auth', secure });
	const flow = raw ? await unseal<{ state: string; nonce: string; verifier: string; next: string }>(raw, env.SESSION_KEY) : null;
	if (url.searchParams.get('error')) {
		console.warn('sign-in', url.searchParams.get('error'));
		throw redirect(303, '/auth/failed');
	}
	const code = url.searchParams.get('code');
	if (!flow || !code || url.searchParams.get('state') !== flow.state) {
		throw redirect(303, '/auth/login'); // expired or replayed: start again
	}
	try {
		const s = await finish(env, code, flow.verifier, flow.nonce);
		await writeSession(cookies, env.SESSION_KEY, s, secure);
	} catch (e) {
		if (e instanceof NotAllowed) throw redirect(303, '/auth/failed?why=group');
		console.error('sign-in', e);
		throw redirect(303, '/auth/failed');
	}
	throw redirect(303, flow.next || '/');
};
