// T-4, T-5 and T-11 of docver sxsw-web qa/test-plan: a list's preview.
import type { Page } from '@playwright/test';
import { announce, api, expect, newList, noYouTube, open, signIn, test } from './helpers.js';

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

test('new matches are offered, and added at the end', async ({ page }) => {
	await newList(page, { year: 2025, mode: 'music', filter: { genre: 'dream pop', listed: true } });
	const before = await names(page);
	await announce('Rosy Static ' + Date.now());
	await page.reload({ waitUntil: 'networkidle' });
	await expect(page.getByText('1 new match')).toBeVisible();
	expect(await names(page)).toEqual(before);
	// Undo after adding: the one taken out comes back to its place, the new one stays.
	await page.getByRole('button', { name: `Actions for ${before[0]}` }).click();
	await page.getByRole('button', { name: 'Remove' }).click();
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	await expect(page.getByText('1 new match')).toBeHidden();
	await page.getByRole('button', { name: 'Undo' }).click();
	await saved(page);
	await expect(page.getByRole('alert')).toBeHidden();
	await page.reload({ waitUntil: 'networkidle' });
	const after = await names(page);
	expect(after.slice(0, -1)).toEqual(before);
	expect(after.at(-1)).toContain('Rosy Static');
});

test("another person's list is not there", async ({ page }) => {
	const id = await newList(page);
	await page.context().clearCookies();
	await signIn(page, 'Ben', `/l/${id}`);
	await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible();
});
