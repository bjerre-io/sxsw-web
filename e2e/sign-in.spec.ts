// T-1 of docver sxsw-web qa/test-plan: nothing opens without signing in as a member.
import { expect, signIn, test } from './helpers.js';

test('signed out: every page goes to sign-in and back to where it was', async ({ page, request }) => {
	await signIn(page, 'Ann Example', '/?year=2027&mode=films');
	await expect(page).toHaveURL('/?year=2027&mode=films');
	await expect(page.getByRole('heading', { name: 'SXSW' })).toBeVisible();

	const api = await request.get('/api/v1/me/lists', { maxRedirects: 0 });
	expect(api.status()).toBe(401);
	const list = await request.get('/l/1', { maxRedirects: 0 });
	expect(list.status()).toBe(303);
	expect(list.headers().location).toBe('/auth/login?next=%2Fl%2F1');
});

test('outside the group: not allowed, and no session', async ({ page }) => {
	await signIn(page, 'Olga Example');
	await expect(page.getByRole('heading', { name: 'Not allowed' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Sign in again' })).toBeVisible();
	expect((await page.context().cookies()).filter((c) => c.name.startsWith('sxsw_session'))).toEqual([]);
});

test('sign-in never leads to another site', async ({ page }) => {
	for (const next of ['//evil.example', 'https://evil.example', '/\\evil.example']) {
		await page.context().clearCookies();
		await signIn(page, 'Ben Example', '/auth/login?next=' + encodeURIComponent(next));
		await expect(page).toHaveURL('/');
	}
});

test('tokens that run out are renewed, side by side too', async ({ page }) => {
	await signIn(page, 'Kim Example');
	await page.reload();
	await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
	const codes = await page.evaluate(() =>
		Promise.all(['/me/lists', '/years', '/me/ratings', '/me/lists'].map((p) => fetch('/api/v1' + p).then((r) => r.status)))
	);
	expect(codes).toEqual([200, 200, 200, 200]);
});

test('signing out ends the session', async ({ page }) => {
	await signIn(page);
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page.getByText('signed out')).toBeVisible();
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Development sign-in' })).toBeVisible();
});

test('headers: only this app and YouTube, and a referrer for the player', async ({ page }) => {
	await signIn(page);
	const h = (await page.reload())!.headers();
	expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
	expect(h['x-frame-options']).toBe('DENY');
	expect(h['cache-control']).toBe('private, no-store');
	const csp = Object.fromEntries(h['content-security-policy'].split(';').map((d) => {
		const [name, ...rest] = d.trim().split(' ');
		return [name, rest.join(' ')];
	}));
	expect(csp['frame-src']).toBe('https://www.youtube-nocookie.com');
	expect(csp['img-src']).toBe("'self' data: https://i.ytimg.com");
	expect(csp['script-src']).toMatch(/^'self' 'nonce-[^']+'$/);
	expect(csp['default-src']).toBe("'self'");

	// A write from another site is refused, even with the cookie.
	const r = await page.request.put('/api/v1/me/ratings/artist/1', { data: { triage: 'must' }, headers: { origin: 'https://evil.example' } });
	expect(r.status()).toBe(403);
});
