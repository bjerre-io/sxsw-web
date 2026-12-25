import type { RequestHandler } from './$types';
import { apiRaw, enc } from '#lib/server/api.js';

// The browser's way to the sxsw service (cards, ratings, list changes): same-origin
// requests only, forwarded with the session's token. The service decides what is allowed.
const FORWARD = ['content-type'];
const BACK = ['content-type'];

const proxy: RequestHandler = async (event) => {
	const { request, url, params } = event;
	const site = request.headers.get('sec-fetch-site');
	const origin = request.headers.get('origin');
	if ((site && site !== 'same-origin') || (request.method !== 'GET' && origin !== url.origin)) {
		return Response.json({ error: 'forbidden', error_description: 'cross-site request' }, { status: 403 });
	}
	// A segment of dots (an encoded slash can hide it) would lead out of /v1.
	if (!params.path.startsWith('v1/') || params.path.split('/').some((s) => s === '.' || s === '..')) return Response.json({ error: 'not_found', error_description: 'no such route' }, { status: 404 });
	const headers = new Headers();
	for (const h of FORWARD) {
		const v = request.headers.get(h);
		if (v) headers.set(h, v);
	}
	const init: RequestInit = { method: request.method, headers };
	if (request.method !== 'GET' && request.method !== 'HEAD') init.body = await request.arrayBuffer();
	const r = await apiRaw(event, '/' + enc(params.path.slice(3)) + url.search, init);
	const out = new Headers({ 'cache-control': 'private, no-store' });
	for (const h of BACK) {
		const v = r.headers.get(h);
		if (v) out.set(h, v);
	}
	return new Response(r.body, { status: r.status, headers: out });
};

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
export const PATCH = proxy;
