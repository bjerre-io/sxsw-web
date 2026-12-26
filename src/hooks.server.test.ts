import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Cookies } from '@sveltejs/kit';

const env = vi.hoisted(() => ({
	ISSUER: 'https://issuer.example/',
	PUBLIC_URL: 'https://app.example',
	OIDC_CLIENT_ID: 'app',
	OIDC_CLIENT_SECRET: 's',
	SESSION_KEY: btoa('k'.repeat(32)),
	READ_GROUP: 'sxsw',
	WRITE_GROUP: 'sxsw-write',
	TOGETHER_GROUP: 'sxsw-together'
}));
vi.mock('#lib/server/env.js', () => ({ env }));

const now = () => Math.floor(Date.now() / 1000);
const jwt = (claims: object) => `e30.${btoa(JSON.stringify(claims)).replace(/=+$/, '')}.x`;
const answer = (body: object, status = 200) => async () => Response.json(body, { status });
const settings = answer({ token_endpoint: 'https://issuer.example/token', authorization_endpoint: 'https://issuer.example/authorize' });
const offline = async () => Promise.reject(new TypeError('network'));
const renewed = (groups = ['sxsw']) => answer({ access_token: jwt({ exp: now() + 900 }), id_token: jwt({ sub: 'u1', groups }), refresh_token: 'r2' });

let hooks: typeof import('./hooks.server.js');
let login: typeof import('./routes/auth/login/+server.js');
let session: typeof import('./lib/server/session.js');
let jar: Map<string, string>;
let issuer: { settings: () => Promise<Response>; token: () => Promise<Response> };
let cookies: Cookies;

beforeEach(async () => {
	vi.resetModules(); // the issuer's settings are kept between requests
	vi.spyOn(console, 'warn').mockImplementation(() => {});
	[hooks, login, session] = await Promise.all([import('./hooks.server.js'), import('./routes/auth/login/+server.js'), import('./lib/server/session.js')]);
	jar = new Map();
	cookies = { get: (n: string) => jar.get(n), set: (n: string, v: string) => jar.set(n, v), delete: (n: string) => jar.delete(n) } as unknown as Cookies;
	issuer = { settings, token: renewed() };
	vi.stubGlobal('fetch', (u: string) => (String(u).endsWith('openid-configuration') ? issuer.settings() : issuer.token()));
});

const signedIn = (lasts: number) =>
	session.writeSession(cookies, env.SESSION_KEY, {
		user: { sub: 'u1', email: 'a@example.com', name: 'Ann', groups: ['sxsw'], canWrite: false },
		access: 'old',
		exp: now() + lasts,
		refresh: 'r1'
	});

/** What a request gets: its status, where it is sent, and the token the page would use. */
async function visit(path: string) {
	const locals: { token?: string | null } = {};
	const event = { url: new URL(path, env.PUBLIC_URL), cookies, locals } as any;
	try {
		const r = path.startsWith('/auth/login')
			? await login.GET(event)
			: await hooks.handle({ event, resolve: async () => new Response('page') });
		return { status: r.status, token: locals.token };
	} catch (e) {
		const { status, location } = e as { status: number; location?: string };
		return { status, location };
	}
}

describe('a session to renew', () => {
	test('is renewed', async () => {
		await signedIn(-5);
		const r = await visit('/l/1');
		expect(r.status).toBe(200);
		expect(r.token).toMatch(/^e30\./);
		expect((await session.readSession(cookies, env.SESSION_KEY))!.refresh).toBe('r2');
	});

	test.each([
		['no network', { settings: offline }],
		['settings that are no JSON', { settings: async () => new Response('<html>') }],
		['a broken token endpoint', { token: answer({}, 502) }],
		['too many requests', { token: answer({}, 429) }]
	])('%s: still signed in, and fine once it is over', async (_, broken) => {
		await signedIn(-5);
		Object.assign(issuer, broken);
		expect((await visit('/l/1')).status).toBe(503);
		expect((await visit('/api/v1/years')).status).toBe(503);
		expect(await visit('/join')).toEqual({ status: 200, token: null });
		expect(jar.size).toBe(1);
		Object.assign(issuer, { settings, token: renewed() });
		expect((await visit('/l/1')).status).toBe(200);
	});

	test('no network, but the token lasts a little: used', async () => {
		await signedIn(30);
		issuer.settings = offline;
		expect(await visit('/l/1')).toEqual({ status: 200, token: 'old' });
	});

	test('refused, as another call was faster, but the token lasts a little: used', async () => {
		await signedIn(30);
		issuer.token = answer({ error: 'invalid_grant' }, 400);
		expect(await visit('/api/v1/years')).toEqual({ status: 200, token: 'old' });
		expect(jar.size).toBe(1);
	});

	test('refused, as another call was faster: back to the page without signing in', async () => {
		await signedIn(-5);
		issuer.token = answer({ error: 'invalid_grant' }, 400);
		expect((await visit('/api/v1/years')).status).toBe(401);
		const r = await visit('/l/1?show=must');
		expect(r).toEqual({ status: 303, location: '/auth/login?next=%2Fl%2F1%3Fshow%3Dmust' });
		await signedIn(900); // what the faster call's answer brought
		expect(await visit(r.location!)).toEqual({ status: 303, location: '/l/1?show=must' });
	});

	test('refused for good: sign in again', async () => {
		await signedIn(-5);
		issuer.token = answer({ error: 'invalid_grant' }, 400);
		const r = await visit('/l/1');
		expect((await visit(r.location!)).location).toMatch(/^https:\/\/issuer\.example\/authorize\?/);
	});

	test('no longer in the group: signed out', async () => {
		await signedIn(-5);
		issuer.token = renewed(['other']);
		expect((await visit('/l/1')).status).toBe(303);
		expect(jar.size).toBe(0);
	});
});
