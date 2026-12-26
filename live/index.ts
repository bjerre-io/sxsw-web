// sxsw-live: one Room per crew, which tells the crew's phones that something changed (docver
// sxsw-web changes/live.md). It holds no session and knows no rating: who hears of a change
// asks the service. It also says who of the crew is here. Reached only through sxsw-web's binding, which has checked who it is.
import { DurableObject } from 'cloudflare:workers';

/** So long a connection lasts; the app then checks again that the person is in the crew. */
const LASTS = 3600_000;
/** A phone pings every 25 seconds. */
const SILENT = 60_000;

/** What is attached to a connection. */
interface Phone {
	since: number;
	person: string;
	name: string;
}

function say(s: WebSocket, what: object) {
	try {
		s.send(JSON.stringify(what));
	} catch {
		// closing already
	}
}

/** Ends a connection. Said first, because the closing itself can take seconds to arrive. */
function over(s: WebSocket) {
	try {
		say(s, { changed: 'connection' });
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

	/** A phone connects; x-person says whose it is, x-name what the crew calls them. */
	async fetch(request: Request): Promise<Response> {
		const person = request.headers.get('x-person');
		if (request.headers.get('upgrade') !== 'websocket' || !person) return new Response(null, { status: 400 });
		const { 0: phone, 1: here } = new WebSocketPair();
		this.ctx.acceptWebSocket(here, [person]);
		here.serializeAttachment({ since: Date.now(), person, name: decodeURIComponent(request.headers.get('x-name') ?? '') } satisfies Phone);
		this.#who(here);
		return new Response(null, { status: 101, webSocket: phone });
	}

	/** Tells every phone what to ask for again. */
	async changed(what: string): Promise<void> {
		for (const [s, { since }] of this.#phones()) {
			if (Date.now() - since > LASTS) over(s);
			else say(s, { changed: what });
		}
		this.#who();
	}

	/** Somebody has left the crew: their phones hear nothing more. */
	async left(person: string): Promise<void> {
		for (const s of this.ctx.getWebSockets(person)) over(s);
		await this.changed('session');
	}

	async webSocketClose(): Promise<void> {
		this.#who();
	}
	async webSocketError(): Promise<void> {
		this.#who();
	}

	#phones(): [WebSocket, Phone][] {
		return this.ctx
			.getWebSockets()
			.filter((s) => s.readyState === WebSocket.OPEN)
			.map((s) => [s, s.deserializeAttachment() as Phone]);
	}

	#told: string | undefined; // the last list; not known after sleeping
	/** Tells every phone who is here when that is new, and the one that has just come in any case. */
	#who(come?: WebSocket) {
		const phones = this.#phones();
		const people = new Map<string, string>();
		for (const [s, { since, person, name }] of phones) {
			// One that is out of reach isn't closed at once, but its pings stop.
			const seen = this.ctx.getWebSocketAutoResponseTimestamp(s)?.getTime() ?? since;
			if (name && Date.now() - seen < SILENT) people.set(person, name);
		}
		const here = [...people.values()].sort((a, b) => a.localeCompare(b));
		const list = JSON.stringify(here);
		for (const [s] of phones) if (list !== this.#told || s === come) say(s, { here });
		this.#told = list;
	}

	// Phones have nothing to say but ping.
	async webSocketMessage(): Promise<void> {}
}

export default { fetch: () => new Response(null, { status: 404 }) };
