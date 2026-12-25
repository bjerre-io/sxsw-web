import { expect, test, vi } from 'vitest';
import { ApiError, AWAY, call } from './client.js';

const answers = (...rs: (Response | Error)[]) =>
	vi.fn(async () => {
		const r = rs.shift()!;
		if (r instanceof Error) throw r;
		return r;
	});

test('sends JSON and reads JSON; 204 gives null', async () => {
	const f = answers(Response.json({ id: 7 }), new Response(null, { status: 204 }));
	expect(await call('POST', '/me/lists', { year: 2027 }, f)).toEqual({ id: 7 });
	expect(f).toHaveBeenCalledWith('/api/v1/me/lists', {
		method: 'POST',
		keepalive: true,
		headers: { 'content-type': 'application/json' },
		body: '{"year":2027}'
	});
	expect(await call('DELETE', '/x', undefined, f)).toBeNull();
});

test('a 401 is tried once more, a second one is an error', async () => {
	const no = () => Response.json({ error_description: 'Sign in again' }, { status: 401 });
	expect(await call('GET', '/x', undefined, answers(no(), Response.json(1)), 0)).toBe(1);
	const f = answers(no(), no(), Response.json(1));
	await expect(call('GET', '/x', undefined, f, 0)).rejects.toMatchObject({ status: 401, message: 'Sign in again' });
	expect(f).toHaveBeenCalledTimes(2);
});

test('no connection, and answers that are no JSON', async () => {
	await expect(call('GET', '/x', undefined, answers(new TypeError('failed')))).rejects.toEqual(new ApiError(0, 'No connection'));
	await expect(call('GET', '/x', undefined, answers(new Response('<h1>', { status: 502 })))).rejects.toMatchObject({ status: 502, message: AWAY });
});
