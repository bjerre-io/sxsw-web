// Calls to the sxsw service's JSON API as the signed-in user. In production through the service
// binding to api-auth (same-zone fetch to a route isn't allowed); in development to
// API_DIRECT.
import { error, type RequestEvent } from '@sveltejs/kit';
import { AWAY } from '#lib/client.js';
import { env } from '#lib/server/env.js';

export class ApiError extends Error {
	constructor(
		public status: number,
		public problem: Record<string, unknown>
	) {
		super(String(problem.error_description ?? problem.error ?? `the API answered ${status}`));
	}
}

/** Waits before asking again (ms), together longer than the service is away for a new version. */
const AGAIN = [500, 1000, 2000];

/** Not an answer of the service, which speaks JSON: the tunnel can't reach it. */
const away = (r: Response) => r.status >= 502 && !r.headers.get('content-type')?.includes('json');

/** Calls the service. A read is tried again while the service is away; a change is not, it may have been made. */
export async function apiRaw(event: RequestEvent, path: string, init: RequestInit = {}): Promise<Response> {
	const headers = new Headers(init.headers);
	if (event.locals.token) headers.set('authorization', `Bearer ${event.locals.token}`);
	if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
	const { API, API_BASE, API_DIRECT } = env;
	if (!API && !API_DIRECT) throw error(500, 'the API service binding is missing');
	const req = new Request((API_DIRECT || API_BASE).replace(/\/$/, '') + '/v1' + path, { ...init, headers });
	const send = async () => (API_DIRECT ? fetch(req) : ((await API!.fetch(req as any)) as unknown as Response));
	for (const ms of req.method === 'GET' ? AGAIN : []) {
		const r = await send();
		if (!away(r)) return r;
		await r.body?.cancel();
		await new Promise((done) => setTimeout(done, ms));
	}
	return send();
}

/** JSON call; a problem response becomes ApiError. */
export async function api<T = any>(event: RequestEvent, path: string, init: RequestInit = {}): Promise<T> {
	const r = await apiRaw(event, path, init);
	if (away(r)) throw new ApiError(503, { error_description: AWAY });
	const text = await r.text();
	let body: any = null;
	try {
		body = text ? JSON.parse(text) : null;
	} catch {
		body = { error_description: text.slice(0, 300) };
	}
	if (!r.ok) throw new ApiError(r.status, body ?? {});
	return body as T;
}

/** For load functions: an API failure becomes the page's error. */
export async function load<T = any>(event: RequestEvent, path: string): Promise<T> {
	try {
		return await api<T>(event, path);
	} catch (e) {
		if (e instanceof ApiError) throw error(e.status, e.message);
		throw e;
	}
}

/** Path segment encoding that keeps / (refs and file paths have slashes). */
export const enc = (s: string) => s.split('/').map(encodeURIComponent).join('/');
