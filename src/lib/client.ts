// Calls from the page to the sxsw service, through this app (routes/api).

export class ApiError extends Error {
	constructor(
		/** 0: no answer at all. */
		public status: number,
		message: string
	) {
		super(message);
	}
}

/** What to say when the service gives no answer: the tunnel in front of it does, not in JSON. */
export const AWAY = "The tracker can't be reached right now. Try again in a moment.";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A JSON call to /api/v1<path>; anything but success throws an ApiError. No answer within
 * the timeout (ms) is no connection. A change has none unless given: it may have been made. */
export async function call<T = void>(
	method: string,
	path: string,
	body?: unknown,
	{ timeout = method === 'GET' ? 15_000 : 0, fetcher = fetch, retryAfter = 700 }: { timeout?: number; fetcher?: typeof fetch; retryAfter?: number } = {}
): Promise<T> {
	for (let attempt = 0; ; attempt++) {
		let r: Response;
		let text: string;
		try {
			r = await fetcher('/api/v1' + path, {
				method,
				...(method === 'GET' ? {} : { keepalive: true }), // a save outlives the page
				...(timeout ? { signal: AbortSignal.timeout(timeout) } : {}),
				...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
			});
			text = await r.text();
		} catch {
			throw new ApiError(0, 'No connection');
		}
		// The session may just have been renewed by a call next to this one.
		if (r.status === 401 && attempt === 0) {
			await wait(retryAfter);
			continue;
		}
		let data: any = null;
		try {
			data = text ? JSON.parse(text) : null;
		} catch {
			/* not JSON: an error page */
		}
		if (!r.ok) throw new ApiError(r.status, data?.error_description ?? (r.status >= 502 ? AWAY : `The server answered ${r.status}`));
		return data as T;
	}
}
