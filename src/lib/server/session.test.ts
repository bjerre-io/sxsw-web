import { describe, expect, test } from 'vitest';
import type { Cookies } from '@sveltejs/kit';
import { clearSession, readSession, seal, unseal, writeSession, type Session } from './session.js';

const key = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
const other = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));

function jar() {
	const m = new Map<string, string>();
	const opts: Record<string, unknown>[] = [];
	const cookies = {
		get: (n: string) => m.get(n),
		set: (n: string, v: string, o: Record<string, unknown>) => (m.set(n, v), opts.push(o)),
		delete: (n: string) => m.delete(n)
	} as unknown as Cookies;
	return { m, opts, cookies };
}

const session = (size: number): Session => ({
	user: { sub: 'u1', email: 'a@example.com', name: 'Ann Example', groups: ['sxsw'], canWrite: false },
	access: 'a'.repeat(size),
	exp: 1,
	refresh: 'r'
});

describe('session cookie', () => {
	test('comes back whole, over several cookies, and is HttpOnly', async () => {
		const { m, opts, cookies } = jar();
		await writeSession(cookies, key, session(6000));
		expect(m.size).toBeGreaterThan(1);
		expect([...m.values()].every((v) => v.length <= 3800)).toBe(true);
		expect(opts.every((o) => o.httpOnly && o.secure && o.sameSite === 'lax')).toBe(true);
		expect(await readSession(cookies, key)).toEqual(session(6000));
		await writeSession(cookies, key, session(10)); // shorter: no old piece left over
		expect(m.size).toBe(1);
		expect(await readSession(cookies, key)).toEqual(session(10));
		clearSession(cookies);
		expect(await readSession(cookies, key)).toBeNull();
	});

	test('another key, a changed cookie or an old one is no session', async () => {
		const { m, cookies } = jar();
		await writeSession(cookies, key, session(10));
		expect(await readSession(cookies, other)).toBeNull();
		const v = m.get('sxsw_session.0')!;
		m.set('sxsw_session.0', v.slice(0, -2) + (v.endsWith('AA') ? 'BB' : 'AA'));
		expect(await readSession(cookies, key)).toBeNull();
		expect(await unseal(await seal({ a: 1 }, key, -10), key)).toBeNull();
	});
});
