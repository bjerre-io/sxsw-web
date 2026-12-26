// Listen together (docver sxsw-web changes/listen-together.md, R-26 to R-28).
import type { Page } from '@playwright/test';
import { api, crew, expect, newList, open, other, signIn, test } from './helpers.js';

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const line = (page: Page) => page.getByRole('status', { name: 'Now playing' });
const strip = (page: Page) => page.getByRole('status', { name: 'Listen together' });
const rate = (page: Page, name: string) => page.getByRole('group', { name: 'Rating' }).getByRole('button', { name }).click();

// Phones that ask each other's news every few seconds, for several steps.
test.describe.configure({ timeout: 60_000 });
// As without a connection to the crew's room (live.spec.ts is about it): this has to do alone.
test.use({ live: false });

test('a follower comes along, silent, and nobody is influenced', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	const list = await newList(page);
	await open(page, `/l/${list}/1`);
	const first = (await title(page).textContent())!;
	await button(page, 'Listen together').click();
	await expect(line(page)).toContainText('You lead. 0 of 2 have rated');

	await open(ben, '/');
	await expect(line(ben)).toContainText(`Now playing: ${first} Ann leads`);
	await line(ben).getByRole('link', { name: 'Follow' }).click();
	await expect(title(ben)).toHaveText(first);
	await expect(strip(ben)).toContainText('Following Ann');
	await expect(ben.locator('iframe')).toHaveCount(0);
	await expect(button(ben, 'Next')).toHaveCount(0);
	expect(await ben.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	// Ann rates: she stays, Ben hears that she has, and what only after rating himself.
	await rate(page, 'Must');
	await expect(strip(ben)).toContainText('1 of 2 have rated');
	await expect(ben.getByRole('list', { name: 'The others' })).toContainText('Ann has rated it. Rate it to see how.');
	await expect(page.locator('.count')).toHaveText(/^1 /);
	await rate(ben, 'Skip');
	await expect(ben.getByRole('list', { name: 'The others' })).toContainText('Ann Must');
	await expect(line(page)).toContainText('2 of 2 have rated');
	await expect(page.getByRole('list', { name: 'The others' })).toContainText('Ben Skip');
	await expect(page.locator('.count')).toHaveText(/^1 /);

	await button(page, 'Next').click();
	const second = (await title(page).textContent())!;
	expect(second).not.toBe(first);
	await expect(title(ben)).toHaveText(second);
	await expect(ben.locator('iframe')).toHaveCount(0);
	await button(ben, 'Play here').click();
	await expect(ben.locator('iframe')).toHaveCount(1);
	await button(page, 'Previous').click();
	await expect(title(ben)).toHaveText(first);
	await expect(ben.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Skip' })).toHaveAttribute('aria-pressed', 'true');
	await expect(ben.locator('iframe')).toHaveCount(0);

	await button(page, 'End').click();
	await expect(line(page)).toHaveCount(0);
	await expect(strip(ben)).toContainText('It has ended');
	await expect(title(ben)).toHaveText(first);
	await ben.context().close();
});

test('it waits for somebody who writes, and the note stays with its act', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	const list = await newList(page);
	await open(page, `/l/${list}/1`);
	const { items } = await api(page, 'GET', `/me/lists/${list}`);
	await button(page, 'Listen together').click();
	await expect(line(page)).toBeVisible();
	await open(ben, '/follow');
	await rate(ben, 'Maybe');
	await button(ben, 'Stars and note').click();
	await ben.getByRole('textbox', { name: 'Note' }).fill('great');
	await button(page, 'Next').click();
	await expect(strip(ben)).toContainText(`Now playing: ${items[1].name}`);
	await expect(title(ben)).toHaveText(items[0].name);
	await ben.getByRole('textbox', { name: 'Note' }).fill('great bass');
	await button(ben, 'Go on').click();
	await expect(title(ben)).toHaveText(items[1].name);
	await expect.poll(async () => (await api(ben, 'GET', '/me/ratings?year=2027')).ratings.map((r: { name: string; note: string }) => [r.name, r.note])).toEqual([[items[0].name, 'great bass']]);
	await ben.context().close();
});

test('taking over: the one who led stays where they are', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	const list = await newList(page);
	await open(page, `/l/${list}/1`);
	await button(page, 'Listen together').click();
	await expect(line(page)).toContainText('You lead');
	const { items } = await api(ben, 'GET', '/items?year=2027&mode=music&q=Low%20Tide');
	expect(items).toHaveLength(1);
	const own = await newList(ben, { year: 2027, mode: 'music', filter: { q: 'Low Tide' } });
	await open(ben, `/l/${own}/1`);
	await button(ben, 'Play this for all').click();
	await expect(line(ben)).toContainText('You lead');
	const at = await title(page).textContent();
	await expect(line(page)).toContainText('Now playing: Low Tide Union Ben leads');
	await expect(title(page)).toHaveText(at!);
	await button(page, 'Next').click(); // moves only Ann now
	await expect(page.locator('.count')).toHaveText(/^2 /);
	expect((await api(ben, 'GET', '/me/crew/session')).session.item.name).toBe('Low Tide Union');
	await line(page).getByRole('link', { name: 'Follow' }).click();
	await expect(title(page)).toHaveText('Low Tide Union');
	await ben.context().close();
});

test('without a crew there is nothing to follow', async ({ page }) => {
	await newList(page);
	await page.getByRole('main').getByRole('link').first().waitFor();
	const id = page.url().match(/\/l\/(\d+)/)![1];
	await open(page, `/l/${id}/1`);
	await expect(button(page, 'Listen together')).toHaveCount(0);
	await open(page, '/follow');
	await expect(page).toHaveURL('/crew');
});

// Nobody is left behind (changes/stay-in-step.md, T-40).
const SESSION = /\/me\/crew\/session$/;
async function two(page: Page, ben: Page) {
	await crew(page, ben);
	const list = await newList(page);
	await open(page, `/l/${list}/1`);
	const { items } = await api(page, 'GET', `/me/lists/${list}`);
	await button(page, 'Listen together').click();
	await expect(line(page)).toContainText('You lead');
	await open(ben, '/follow');
	await expect(title(ben)).toHaveText(items[0].name);
	return items.map((x: { name: string }) => x.name) as string[];
}

test('a move that fails is sent again, unless the person has gone on or it was refused', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	const names = await two(page, ben);
	let failing = 1;
	let refusing = false;
	const sent: number[] = [];
	await page.route(SESSION, (r) => {
		if (r.request().method() !== 'PUT') return r.fallback();
		sent.push(r.request().postDataJSON().item_id);
		if (refusing) return r.fulfill({ status: 404, json: { error: 'not_found' } });
		return failing-- > 0 ? r.abort() : r.fallback();
	});
	await button(page, 'Next').click();
	await expect(title(ben)).toHaveText(names[1]);
	expect(sent).toHaveLength(2);
	expect(sent[0]).toBe(sent[1]);

	failing = 1;
	await button(page, 'Next').click();
	await expect.poll(() => sent.length).toBe(3);
	await button(page, 'Previous').click();
	await expect.poll(() => sent.length).toBe(4);
	await page.waitForTimeout(3000); // longer than it waits before it sends one again
	expect(sent.slice(3)).toEqual([sent[0]]);
	await expect(title(ben)).toHaveText(names[1]);

	refusing = true;
	await button(page, 'Next').click();
	await page.waitForTimeout(3000);
	expect(sent).toHaveLength(5);
	await ben.context().close();
});

test('who follows is not left behind by a request without an answer', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	const names = await two(page, ben);
	let silent = false;
	await ben.route(SESSION, (r) => {
		if (silent) return r.fallback();
		silent = true; // this one is never answered
	});
	await expect.poll(() => silent).toBe(true);
	await button(page, 'Next').click();
	await expect(title(ben)).toHaveText(names[1], { timeout: 14_000 });
	await ben.context().close();
});
