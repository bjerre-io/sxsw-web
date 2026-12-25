// T-4, T-5 and T-11 of docver sxsw-web qa/test-plan: a list's preview.
import type { Page } from '@playwright/test';
import { announce, api, crew, expect, newList, noYouTube, open, other, signIn, test } from './helpers.js';

const names = (page: Page) => page.getByRole('list', { name: 'Items' }).locator('.name').allTextContents();

const saved = (page: Page) => expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false');

/** Drags an item's handle with a finger to just above another item. */
async function dragAbove(page: Page, item: string, above: string) {
	const from = (await page.getByRole('button', { name: `Move ${item}` }).boundingBox())!;
	const to = (await page.getByRole('listitem').filter({ hasText: above }).boundingBox())!;
	const cdp = await page.context().newCDPSession(page);
	const x = from.x + from.width / 2;
	let y = from.y + from.height / 2;
	const send = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
		cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
	await send('touchStart');
	const steps = 8;
	const dy = (to.y + 6 - y) / steps;
	for (let i = 0; i < steps; i++) {
		y += dy;
		await send('touchMove');
	}
	await send('touchEnd');
}

test('drag, move to top, remove and undo; all of it lasts', async ({ page }) => {
	await newList(page);
	expect(await names(page)).toEqual(['Amber Transit', 'Broken Lanterns', 'Cobalt Choir']);

	await dragAbove(page, 'Cobalt Choir', 'Broken Lanterns');
	await expect.poll(() => names(page)).toEqual(['Amber Transit', 'Cobalt Choir', 'Broken Lanterns']);
	await saved(page);
	await page.reload({ waitUntil: 'networkidle' });
	expect(await names(page)).toEqual(['Amber Transit', 'Cobalt Choir', 'Broken Lanterns']);

	await page.getByRole('button', { name: 'Actions for Broken Lanterns' }).click();
	await page.getByRole('button', { name: 'Move to top' }).click();
	expect(await names(page)).toEqual(['Broken Lanterns', 'Amber Transit', 'Cobalt Choir']);
	await page.getByRole('button', { name: 'Actions for Amber Transit' }).click();
	await page.getByRole('button', { name: 'Remove' }).click();
	expect(await names(page)).toEqual(['Broken Lanterns', 'Cobalt Choir']);
	await saved(page);
	await page.reload({ waitUntil: 'networkidle' });
	expect(await names(page)).toEqual(['Broken Lanterns', 'Cobalt Choir']);
	await expect(page.getByText(/new match/)).toBeHidden(); // taken out by hand: not offered again

	await page.getByRole('button', { name: 'Actions for Cobalt Choir' }).click();
	await page.getByRole('button', { name: 'Remove' }).click();
	await page.getByRole('button', { name: 'Undo' }).click();
	expect(await names(page)).toEqual(['Broken Lanterns', 'Cobalt Choir']);
	await saved(page);
	await page.reload({ waitUntil: 'networkidle' });
	expect(await names(page)).toEqual(['Broken Lanterns', 'Cobalt Choir']);
	await expect(page.getByRole('alert')).toBeHidden();
});

test('the arrow keys on a handle move an item too, and the mouse', async ({ page }) => {
	await newList(page);
	await page.getByRole('button', { name: 'Move Amber Transit' }).press('ArrowDown');
	expect(await names(page)).toEqual(['Broken Lanterns', 'Amber Transit', 'Cobalt Choir']);
	const from = (await page.getByRole('button', { name: 'Move Broken Lanterns' }).boundingBox())!;
	const last = (await page.getByRole('listitem').filter({ hasText: 'Cobalt Choir' }).boundingBox())!;
	await page.mouse.move(from.x + 10, from.y + 10);
	await page.mouse.down();
	await page.mouse.move(from.x + 10, last.y + last.height + 5, { steps: 5 });
	await page.mouse.up();
	expect(await names(page)).toEqual(['Amber Transit', 'Cobalt Choir', 'Broken Lanterns']);
});

test('a change that is not saved goes back, with an error', async ({ page }) => {
	await newList(page);
	await page.route('**/api/v1/me/lists/*', (r) => (r.request().method() === 'PATCH' ? r.abort() : r.continue()));
	await page.getByRole('button', { name: 'Move Amber Transit' }).press('ArrowDown');
	await expect(page.getByRole('alert')).toContainText('Not saved: No connection');
	expect(await names(page)).toEqual(['Amber Transit', 'Broken Lanterns', 'Cobalt Choir']);
});

test('rename', async ({ page }) => {
	await newList(page);
	await page.getByRole('button', { name: 'Rename' }).click();
	await page.getByRole('textbox', { name: 'Name' }).fill('Friday night');
	await page.getByRole('button', { name: 'Save' }).click();
	await saved(page);
	await open(page, '/');
	await expect(page.getByRole('region', { name: 'Your lists' })).toContainText('Friday night');
});

test('delete a list, after asking; its ratings stay', async ({ page }) => {
	const id = await newList(page);
	const { items } = await api(page, 'GET', `/me/lists/${id}`);
	await api(page, 'PUT', `/me/ratings/artist/${items[0].id}`, { triage: 'must' });
	await page.getByRole('button', { name: 'Rename, share or delete' }).click();
	await page.getByRole('button', { name: 'Delete list…' }).click();
	await page.getByRole('button', { name: 'Keep' }).click();
	expect((await api(page, 'GET', '/me/lists')).lists).toHaveLength(1);

	await page.getByRole('button', { name: 'Delete list…' }).click();
	await page.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('region', { name: 'Your lists' })).toBeHidden();
	await expect(page.getByRole('link', { name: /^Continue/ })).toBeHidden();
	expect((await api(page, 'GET', '/me/ratings')).ratings).toHaveLength(1);
	await open(page, `/l/${id}`);
	await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
});

test('filter by rating; a new list has unrated first', async ({ page }) => {
	const id = await newList(page);
	const { items } = await api(page, 'GET', `/me/lists/${id}`);
	await api(page, 'PUT', `/me/ratings/artist/${items[0].id}`, { triage: 'must', stars: 4 });
	await api(page, 'PUT', `/me/ratings/artist/${items[1].id}`, { triage: 'skip' });
	await page.reload({ waitUntil: 'networkidle' });
	for (const [chip, want] of [
		['Must 1', ['Amber Transit']],
		['Maybe 0', []],
		['Skip 1', ['Broken Lanterns']],
		['Unrated 1', ['Cobalt Choir']],
		['All 3', ['Amber Transit', 'Broken Lanterns', 'Cobalt Choir']]
	] as const) {
		await page.getByRole('link', { name: chip }).click();
		await expect.poll(() => names(page)).toEqual(want);
	}
	const next = await api(page, 'POST', '/me/lists', { year: 2027, mode: 'music', filter: { genre: 'Rock' } });
	await open(page, `/l/${next.id}`);
	expect((await names(page))[0]).toBe('Cobalt Choir');
});

test('two lists, each at its own place, on another device too', async ({ page, browser }) => {
	const a = await newList(page, { year: 2027, mode: 'music', filter: {} });
	const b = await newList(page, { year: 2027, mode: 'films', filter: {} });
	const { items } = await api(page, 'GET', `/me/lists/${a}`);
	await api(page, 'PATCH', `/me/lists/${a}`, { position: items[4].id });

	const other = await browser.newContext({ baseURL: process.env.BASE_URL });
	await noYouTube(other);
	const phone = await other.newPage();
	await signIn(phone);
	await expect(phone.getByRole('region', { name: 'Your lists' }).getByRole('listitem')).toHaveCount(2);
	await expect(phone.getByRole('link', { name: /^Continue/ })).toHaveAttribute('href', `/l/${a}/5`);
	await open(phone, `/l/${a}`);
	await expect(phone.getByRole('link', { name: 'Continue at 5 of 14' })).toBeVisible();
	await open(phone, `/l/${b}`);
	await expect(phone.getByRole('link', { name: 'Go through 2 films' })).toBeVisible();
	await other.close();
});

test('what fits a list comes in by itself, at the end', async ({ page, browser }) => {
	const now = Date.now();
	const genre = `cumbia ${now}`;
	const act = (name: string) => `${name} ${now}`;
	for (const name of ['Azul', 'Brisa', 'Cielo']) await announce(act(name), genre);
	const id = await newList(page, { year: 2025, mode: 'music', filter: { picks: [{ listed: genre }] } });
	const { items } = await api(page, 'GET', `/me/lists/${id}`);
	await api(page, 'PATCH', `/me/lists/${id}`, { order: [items[2].id, items[0].id, items[1].id] });
	await page.reload({ waitUntil: 'networkidle' });
	expect(await names(page)).toEqual(['Cielo', 'Azul', 'Brisa'].map(act));
	await page.getByRole('button', { name: `Actions for ${act('Azul')}` }).click();
	await page.getByRole('button', { name: 'Remove' }).click();
	await saved(page);

	// The page is open while an act is announced: re-arranging it goes on as before.
	await announce(act('Dia'), genre);
	await announce(act('Other'), 'polka');
	await dragAbove(page, act('Brisa'), act('Cielo'));
	await saved(page);
	await expect(page.getByRole('alert')).toBeHidden();
	await page.reload({ waitUntil: 'networkidle' });
	expect(await names(page)).toEqual([act('Brisa'), act('Cielo'), act('Dia') + ' New']);

	// All rated, then one more: there is something to go on with.
	const by = await api(page, 'GET', `/me/lists/${id}`);
	for (const x of by.items) await api(page, 'PUT', `/me/ratings/artist/${x.id}`, { triage: 'maybe' });
	await open(page, '/');
	const lists = page.getByRole('region', { name: 'Your lists' });
	await expect(lists).toContainText('3 of 3 rated');
	await expect(page.getByRole('link', { name: /^Continue/ })).toBeHidden();
	await announce(act('Eco'), genre);
	await page.reload({ waitUntil: 'networkidle' });
	await expect(lists).toContainText('1 new');
	await expect(lists).toContainText('3 of 4 rated');
	await expect(page.getByRole('link', { name: /^Continue/ })).toBeVisible();

	// Shared, and opened by both at once: one more is in it once, and new for each.
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	await api(page, 'PATCH', `/me/lists/${id}`, { shared: true });
	await announce(act('Fuego'), genre);
	await Promise.all([open(page, `/l/${id}`), open(ben, `/l/${id}`)]);
	expect(await names(page)).toEqual([act('Brisa'), act('Cielo'), act('Dia'), act('Eco') + ' New', act('Fuego') + ' New']);
	expect(await names(ben)).toEqual([act('Brisa'), act('Cielo'), ...['Dia', 'Eco', 'Fuego'].map((x) => act(x) + ' New')]);
	await ben.context().close();
});

test("another person's list is not there", async ({ page }) => {
	const id = await newList(page);
	await page.context().clearCookies();
	await signIn(page, 'Ben', `/l/${id}`);
	await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
});
