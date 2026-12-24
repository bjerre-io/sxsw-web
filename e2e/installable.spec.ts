// T-16 of docver sxsw-web qa/test-plan: installed, offline, and a new version.
import { api, expect, newList, open, signIn, test } from './helpers.js';

test.use({ serviceWorkers: 'allow' });

test('manifest, icons and head tags', async ({ page, request }) => {
	const man = await (await request.get('/manifest.webmanifest')).json();
	expect(man).toMatchObject({ name: 'SXSW', start_url: '/', scope: '/', display: 'standalone' });
	expect(man.icons.map((i: any) => `${i.sizes}/${i.purpose}`)).toEqual(expect.arrayContaining(['192x192/any', '512x512/any', '512x512/maskable']));
	for (const src of [...man.icons.map((i: any) => i.src), '/icons/apple-touch-icon.png']) {
		const r = await request.get(src);
		expect(r.ok(), src).toBeTruthy();
		expect(r.headers()['content-type'], src).toMatch(/^image\//);
	}
	await signIn(page);
	await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
	await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
	await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
});

test('offline: the offline page and nothing old; back online it works again', async ({ page, context }) => {
	const id = await newList(page, { year: 2027, mode: 'music', filter: {} });
	const { items } = await api(page, 'GET', `/me/lists/${id}`);
	await api(page, 'PUT', `/me/ratings/artist/${items[0].id}`, { triage: 'must' });
	await page.evaluate(() => navigator.serviceWorker.ready);
	await open(page, `/l/${id}`);
	await expect(page.getByRole('link', { name: 'Must 1' })).toBeVisible();

	// The shell only: nothing of the person's, no page, no API answer.
	const cached = await page.evaluate(async () => {
		const out: string[] = [];
		for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(new URL(r.url).pathname);
		return out;
	});
	expect(cached).toContain('/offline');
	expect(cached.filter((p) => !/^\/(_app\/immutable\/|icons\/|offline$|manifest\.webmanifest$)/.test(p))).toEqual([]);

	await context.setOffline(true);
	for (const path of ['/', `/l/${id}`, `/l/${id}/1`]) {
		await page.goto(path);
		await expect(page.getByRole('heading', { name: "You're offline" })).toBeVisible();
		await expect(page.getByText('Amber Transit')).toHaveCount(0);
	}
	await context.setOffline(false);
	await page.goto('/');
	await expect(page.getByRole('link', { name: /^Continue/ })).toBeVisible();
});

test('offline in an open card: the rating goes back with an error', async ({ page, context }) => {
	const id = await newList(page, { year: 2027, mode: 'music', filter: {} });
	await open(page, `/l/${id}/1`);
	await context.setOffline(true);
	const must = page.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Must' });
	await must.click();
	await expect(page.getByRole('alert')).toContainText('not saved. No connection');
	await page.keyboard.press('ArrowLeft');
	await expect(must).toHaveAttribute('aria-pressed', 'false');
});

test('a new version waits for the person', async ({ page }) => {
	await signIn(page);
	await page.evaluate(() => navigator.serviceWorker.ready);
	await open(page, '/');
	expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
	await expect(page.getByText('New version ready')).toBeHidden();

	// A deploy: another script for the same scope is an update to the browser, as a
	// changed file is (which Playwright can't serve to it).
	await page.evaluate(() => ((window as any).old = true));
	await page.evaluate(() => navigator.serviceWorker.register('/service-worker.js?next').then(() => {}));
	await expect(page.getByText('New version ready')).toBeVisible();
	expect(await page.evaluate(() => (window as any).old)).toBe(true); // still the old code

	await page.getByRole('button', { name: 'Reload' }).click();
	await expect.poll(() => page.evaluate(() => (window as any).old).catch(() => true)).toBeUndefined();
	await expect(page.getByText('New version ready')).toBeHidden();
	await expect(page.getByRole('heading', { name: 'SXSW' })).toBeVisible();
});
