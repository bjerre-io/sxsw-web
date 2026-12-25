import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AWAY } from '#lib/client.js';
import { apiRaw, load } from './api.js';

const env = vi.hoisted(() => ({ API_BASE: 'https://api.example/x/', API: { fetch: vi.fn() } }));
vi.mock('#lib/server/env.js', () => ({ env }));

const event = { locals: { token: 't' } } as any;
/** What the tunnel says while the service restarts. */
const tunnel = () => new Response('error code: 502', { status: 502, headers: { 'content-type': 'text/plain' } });
const answers = (...rs: Response[]) => env.API.fetch.mockReset().mockImplementation(async () => rs.shift()!);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** The outcome of a call, with the waits passed over. */
async function outcome<T>(p: Promise<T>) {
	const settled = p.then((ok) => ({ ok }), (failed) => ({ failed }));
	await vi.runAllTimersAsync();
	return settled;
}

test('a read waits for a service that restarts', async () => {
	answers(tunnel(), tunnel(), Response.json({ years: [2027] }));
	expect(await outcome(load(event, '/years'))).toEqual({ ok: { years: [2027] } });
	expect(env.API.fetch).toHaveBeenCalledTimes(3);
	const sent = env.API.fetch.mock.calls[2][0] as Request;
	expect([sent.url, sent.headers.get('authorization')]).toEqual(['https://api.example/x/v1/years', 'Bearer t']);
});

test("a service that stays away is told in the app's words", async () => {
	answers(tunnel(), tunnel(), tunnel(), tunnel());
	expect(await outcome(load(event, '/years'))).toMatchObject({ failed: { status: 503, body: { message: AWAY } } });
	expect(env.API.fetch).toHaveBeenCalledTimes(4);
});

test('a change is sent once, and an error of the service itself is no reason to ask again', async () => {
	answers(tunnel());
	expect(await outcome(apiRaw(event, '/me/lists', { method: 'POST', body: '{}' }))).toMatchObject({ ok: { status: 502 } });
	answers(Response.json({ error_description: 'the TV does not answer' }, { status: 502 }));
	expect(await outcome(load(event, '/me/tvs'))).toMatchObject({ failed: { status: 502, body: { message: 'the TV does not answer' } } });
	expect(env.API.fetch).toHaveBeenCalledTimes(1);
});
