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

/** A JSON call to /api/v1<path>; anything but success throws an ApiError. */
export async function call<T = void>(
	method: string,
	path: string,
	body?: unknown,
	fetcher: typeof fetch = fetch,
	retryAfter = 700
): Promise<T> {
	for (let attempt = 0; ; attempt++) {
		let r: Response;
		try {
			r = await fetcher('/api/v1' + path, {
				method,
				...(method === 'GET' ? {} : { keepalive: true }), // a save outlives the page
				...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
			});
		} catch {
			throw new ApiError(0, 'No connection');
		}
		// The session may just have been renewed by a call next to this one.
		if (r.status === 401 && attempt === 0) {
			await wait(retryAfter);
			continue;
		}
		const text = await r.text();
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
