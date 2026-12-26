// sxsw-live: one Room per crew, which tells the crew's phones that something changed (docver
// sxsw-web changes/live.md). It holds no session and knows no rating: who hears of a change
// asks the service. Reached only through sxsw-web's binding, which has checked who it is.
import { DurableObject } from 'cloudflare:workers';

/** So long a connection lasts; the app then checks again that the person is in the crew. */
const LASTS = 3600_000;

/** Ends a connection. Said first, because the closing itself can take seconds to arrive. */
function over(s: WebSocket) {
	try {
		s.send('{"changed":"connection"}');
		s.close(4000, 'over');
	} catch {
		// closing already
	}
}

export class Room extends DurableObject {
	constructor(ctx: DurableObjectState, env: object) {
		super(ctx, env);
		// Answered without waking the room.
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
	}

	/** A phone connects; x-person says whose it is. */
	async fetch(request: Request): Promise<Response> {
		const person = request.headers.get('x-person');
		if (request.headers.get('upgrade') !== 'websocket' || !person) return new Response(null, { status: 400 });
		const { 0: phone, 1: here } = new WebSocketPair();
		this.ctx.acceptWebSocket(here, [person]);
		here.serializeAttachment({ since: Date.now() });
		return new Response(null, { status: 101, webSocket: phone });
	}

	/** Tells every phone what to ask for again. */
	async changed(what: string): Promise<void> {
		for (const s of this.ctx.getWebSockets()) {
			try {
				const { since } = s.deserializeAttachment() as { since: number };
				if (Date.now() - since > LASTS) over(s);
				else s.send(JSON.stringify({ changed: what }));
			} catch {
				// closing already
			}
		}
	}

	/** Somebody has left the crew: their phones hear nothing more. */
	async left(person: string): Promise<void> {
		for (const s of this.ctx.getWebSockets(person)) over(s);
		await this.changed('session');
	}

	// Phones have nothing to say but ping.
	async webSocketMessage(): Promise<void> {}
	async webSocketError(): Promise<void> {}
}

export default { fetch: () => new Response(null, { status: 404 }) };
