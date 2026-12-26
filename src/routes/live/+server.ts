import type { RequestHandler } from './$types';
import { quietly, roomOf } from '#lib/server/live.js';

// A phone's connection to the room of its crew (docver sxsw-web changes/live.md). The person is
// signed in (hooks.server.ts); which crew is the service's to say, never the browser's.
const no = (status: number) => new Response(null, { status });

export const GET: RequestHandler = async (event) => {
	const { request, url, locals } = event;
	if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return no(426);
	// Browsers let any site open a WebSocket, with the cookies.
	if (request.headers.get('origin') !== url.origin || !locals.user) return no(403);
	const room = await quietly(() => roomOf(event));
	if (!room) return no(503);
	const headers = { upgrade: 'websocket', 'x-person': encodeURIComponent(locals.user.sub) };
	const socket = (await quietly(() => room.fetch('https://room/', { headers })))?.webSocket;
	// An answer of its own: the room's can't be given the headers that hooks.server.ts sets.
	return socket ? new Response(null, { status: 101, webSocket: socket } as ResponseInit) : no(503);
};
