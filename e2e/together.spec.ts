// T-17 to T-20 of docver sxsw-web qa/test-plan: two people rating together.
import type { Page } from '@playwright/test';
import { api, crew, expect, newList, noYouTube, open, other, signIn, test } from './helpers.js';

const count = (page: Page) => page.locator('.count');
const bar = (page: Page) => page.getByRole('group', { name: 'Rating' });
const others = (page: Page) => page.getByRole('list', { name: 'The others' });
const rock = { year: 2027, mode: 'music', filter: { genre: 'Rock' } };
const names = (page: Page) => page.getByRole('list', { name: 'Items' }).locator('.name').allTextContents();
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

/** The ids of the three rock acts, by name. */
async function acts(page: Page) {
	const { items } = await api(page, 'GET', '/items?year=2027&mode=music&genre=Rock');
	return Object.fromEntries(items.map((x: { name: string; id: number }) => [x.name, x.id])) as Record<string, number>;
}
const rate = (page: Page, id: number, triage: string, more = {}) => api(page, 'PUT', `/me/ratings/artist/${id}`, { triage, ...more });

test('a crew: make it, invite, join signed out, and rate without influence', async ({ page, browser }) => {
	await signIn(page);
	await page.getByRole('link', { name: 'Start or join a crew' }).click();
	await expect(page.getByLabel('What the others call you')).toHaveValue('Ann');
	await page.getByLabel('Name of the crew').fill('Us');
	await page.getByRole('button', { name: 'Make the crew' }).click();
	await expect(page.getByRole('heading', { level: 1, name: 'Us' })).toBeVisible();
	await page.getByRole('button', { name: 'Make a join link' }).click();
	const link = await page.getByLabel('Join link', { exact: true }).inputValue();
	expect(link).toMatch(/\/join#[\w-]{43}$/);
	expect(await wide(page)).toBeLessThanOrEqual(390);

	// Ben opens it signed out. No request has the token in its address.
	const context = await browser.newContext();
	await noYouTube(context);
	const ben = await context.newPage();
	const token = link.split('#')[1];
	const told: string[] = [];
	ben.on('request', (r) => (r.url().split('#')[0] + (r.headers().referer ?? '')).includes(token) && told.push(r.url()));
	await open(ben, link);
	await expect(ben).toHaveURL('/join');
	await ben.getByRole('link', { name: 'Sign in' }).click();
	await ben.getByRole('link', { name: `Ben ${test.info().parallelIndex}` }).click();
	await expect(ben.getByText('Ann invites you to Us')).toBeVisible();
	await ben.getByRole('button', { name: 'Join' }).click();
	await expect(ben.getByRole('list', { name: 'Members' }).getByRole('listitem')).toHaveText(['Ann', 'Ben · you']);
	expect(told).toEqual([]);

	// Used up.
	await open(ben, link);
	await expect(ben.getByRole('alert')).toContainText('was used, has expired');
	await expect(ben.getByRole('button', { name: 'Join' })).toBeHidden();

	// Ann rates; Ben sees only that she has, until he has too.
	const id = await acts(page);
	await rate(page, id['Amber Transit'], 'must', { stars: 5, note: 'only for me' });
	await newList(ben, rock);
	await ben.getByRole('link', { name: 'Go through 3 acts' }).click();
	await expect(others(ben)).toHaveText(/Ann has rated it\. Rate it to see how\./);
	expect(await ben.content()).not.toContain('only for me');
	await bar(ben).getByRole('button', { name: 'Maybe' }).click();
	await expect(others(ben)).toHaveText(/Ann Must 5 stars\s*$/);
	await expect(count(ben)).toHaveText('1 / 3'); // time to read it
	await expect(count(ben)).toHaveText('2 / 3', { timeout: 4000 });
	await expect(others(ben)).toHaveText(/Ann hasn't rated it yet/);

	// Clearing hides it again.
	await ben.getByRole('button', { name: 'Previous' }).click();
	await expect(others(ben)).toHaveText(/Ann Must 5 stars\s*$/);
	await ben.getByRole('button', { name: 'Note', exact: true }).click();
	await ben.getByRole('button', { name: 'Clear' }).click();
	await expect(others(ben)).toHaveText(/Ann has rated it\. Rate it to see how\./);

	// A note shows once it is shared.
	await bar(ben).getByRole('button', { name: 'Skip' }).click();
	await ben.getByRole('textbox', { name: 'Note' }).fill('too loud');
	await ben.getByRole('checkbox', { name: 'Us may read the note' }).check();
	await expect.poll(async () => (await api(page, 'GET', `/me/crew/ratings/artist/${id['Amber Transit']}`)).crew.ratings[1].note).toBe('too loud');
	expect(await wide(ben)).toBeLessThanOrEqual(390);
	await ben.screenshot({ path: test.info().outputPath('card.png') });

	// Leaving, after asking.
	await open(ben, '/crew');
	await ben.getByRole('button', { name: 'Leave…' }).click();
	await ben.getByRole('button', { name: 'Leave', exact: true }).click();
	await expect(ben.getByRole('heading', { name: 'Rate together' })).toBeVisible();
	await open(page, '/crew');
	await expect(page.getByRole('list', { name: 'Members' }).getByRole('listitem')).toHaveText(['Ann · you']);
	await page.getByRole('button', { name: 'Make a join link' }).click();
	await page.getByRole('button', { name: 'Withdraw join link' }).click();
	await expect(page.getByRole('list', { name: 'Open invites' })).toBeHidden();
	await context.close();
});

test('a shared list: one order, a place each, and the owner decides', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	const list = await newList(page, rock);
	await page.getByRole('button', { name: 'Rename, share or delete' }).click();
	await page.getByRole('button', { name: 'Share with Us' }).click();
	await expect(page.getByText('Shared with Us')).toBeVisible();

	await open(ben, '/');
	await expect(ben.getByRole('region', { name: 'Your lists' }).getByRole('listitem')).toContainText('from Ann');
	await open(ben, `/l/${list}/3`);
	await open(ben, `/l/${list}`);
	await expect(ben.getByRole('link', { name: 'Continue at 3 of 3' })).toBeVisible();
	await ben.getByRole('button', { name: 'Rename', exact: true }).click();
	await expect(ben.getByRole('button', { name: 'Delete list…' })).toBeHidden();
	await expect(ben.getByRole('button', { name: 'Stop sharing' })).toBeHidden();
	await ben.keyboard.press('Escape');

	await page.getByRole('button', { name: 'Actions for Cobalt Choir' }).click();
	await page.getByRole('button', { name: 'Move to top' }).click();
	await expect(page.getByRole('main')).toHaveAttribute('aria-busy', 'false');
	await ben.reload({ waitUntil: 'networkidle' });
	expect(await names(ben)).toEqual(['Cobalt Choir', 'Amber Transit', 'Broken Lanterns']);
	await expect(ben.getByRole('link', { name: 'Continue at 1 of 3' })).toBeVisible(); // still on his act
	await expect(page.getByRole('link', { name: 'Go through 3 acts' })).toBeVisible(); // Ann hasn't started

	await page.getByRole('button', { name: 'Rename, share or delete' }).click();
	await page.getByRole('button', { name: 'Stop sharing' }).click();
	await expect(page.getByText('Shared with Us')).toBeHidden();
	await ben.reload();
	await expect(ben.getByRole('heading', { name: 'Not found' })).toBeVisible();
	await ben.context().close();
});

test('together: groups, averages, settling, and the plan', async ({ page, browser }) => {
	await signIn(page);
	await open(page, '/together'); // without a crew: make one
	await expect(page).toHaveURL('/crew');
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	const id = await acts(page);
	const { items } = await api(page, 'GET', '/items?year=2027&mode=music&q=Echo');
	await rate(page, id['Amber Transit'], 'must', { stars: 5 });
	await rate(ben, id['Amber Transit'], 'must', { stars: 4 });
	await rate(page, id['Broken Lanterns'], 'must');
	await rate(ben, id['Broken Lanterns'], 'maybe');
	await rate(page, id['Cobalt Choir'], 'must');
	await rate(ben, id['Cobalt Choir'], 'skip');
	await rate(page, items[0].id, 'must');

	await open(page, '/');
	await page.getByRole('link', { name: 'Listen together with Ben' }).click();
	await page.getByRole('link', { name: 'What you think together' }).click();
	const group = (p: Page, name: string) => p.getByRole('region', { name, exact: true });
	await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([/Agreed 1/, /Close 1/, /Split 1/, /Waiting 1/]);
	await expect(group(page, 'Agreed')).toContainText('must · 4.5 stars');
	await expect(group(page, 'Close').getByRole('img', { name: 'Average: between maybe and must' })).toBeVisible();
	await expect(group(page, 'Split').getByRole('img', { name: 'Average: maybe' })).toBeVisible();
	await expect(group(page, 'Waiting').getByRole('img')).toHaveCount(0);
	await expect(group(page, 'Agreed').getByRole('button')).toHaveCount(0);
	expect(await wide(page)).toBeLessThanOrEqual(390);

	// Ann settles the split; both ratings stay as they are.
	await page.getByRole('button', { name: 'Settle Cobalt Choir' }).click();
	const how = page.getByRole('group', { name: 'Settle Cobalt Choir' });
	await how.getByLabel('Why').fill('if nothing else is on');
	await page.screenshot({ path: test.info().outputPath('together.png'), fullPage: true });
	await how.getByRole('button', { name: 'Maybe' }).click();
	await expect(group(page, 'Split')).toBeHidden();
	await expect(group(page, 'Agreed')).toContainText('Settled Maybe by Ann “if nothing else is on”');

	await open(ben, '/together?year=2027&mode=music');
	const cobalt = group(ben, 'Agreed').getByRole('listitem').filter({ hasText: 'Cobalt Choir' }).first();
	await expect(cobalt).toContainText('Ann Must');
	await expect(cobalt.getByTitle('Skip')).toBeVisible();
	await rate(ben, id['Cobalt Choir'], 'maybe');
	await open(page, '/together?year=2027&mode=music');
	await expect(group(page, 'Agreed')).toContainText('rating changed since');

	// The card of any of them, to look again before settling, and on to the next.
	await group(page, 'Close').getByRole('link', { name: /Broken Lanterns/ }).click();
	const title = page.getByRole('main').getByRole('heading', { level: 1 });
	await expect(title).toHaveText('Broken Lanterns');
	await expect(page.locator('iframe')).toBeVisible();
	await expect(others(page)).toContainText('Ben Maybe');
	await expect(count(page)).toHaveText('3 / 4');
	await page.getByRole('button', { name: 'Next' }).click();
	await expect(title).toHaveText('Echo Pharmacy');
	await expect(page).toHaveURL(new RegExp(`/together/music/${items[0].id}\\?year=2027$`));
	await page.reload({ waitUntil: 'networkidle' });
	await expect(title).toHaveText('Echo Pharmacy');
	await page.keyboard.press('ArrowLeft');
	await bar(page).getByRole('button', { name: 'Maybe' }).click(); // agrees with Ben now
	await expect(others(page)).toContainText('Ben Maybe');
	await page.getByRole('link', { name: 'Back to together' }).click();
	await expect(group(page, 'Agreed')).toContainText('Broken Lanterns');
	await rate(page, id['Broken Lanterns'], 'must');
	await open(page, '/together/music/999999?year=2027');
	await expect(page).toHaveURL('/together?mode=music&year=2027');

	// The plan: musts, then maybes.
	await page.getByRole('link', { name: 'Our plan' }).click();
	await expect(group(page, 'Must').getByRole('listitem')).toContainText(['Amber Transit']);
	await expect(group(page, 'Maybe').getByRole('listitem')).toContainText(['Cobalt Choir']);
	await page.getByRole('link', { name: 'What we think' }).click();
	await page.getByRole('button', { name: 'Change what is settled for Cobalt Choir' }).click();
	await page.getByRole('button', { name: 'Take it back' }).click();
	await expect(group(page, 'Close').locator('.name')).toHaveText(['Broken Lanterns', 'Cobalt Choir']);

	// What waits for Ben, as a list.
	await expect(group(ben, 'Waiting')).toContainText('Ann has rated it. Rate it to see how.');
	await ben.getByRole('button', { name: 'Rate the 1 waiting for you' }).click();
	await expect(count(ben)).toHaveText('1 / 1');
	await expect(ben.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Echo Pharmacy');
	// Asked again it is the same list.
	const first = ben.url();
	await open(ben, '/together?year=2027&mode=music');
	await ben.getByRole('button', { name: 'Rate the 1 waiting for you' }).click();
	await expect(ben).toHaveURL(first);
	await ben.context().close();
});

// Docver sxsw-web, changes/together-for-few.md: T-62.
test('who may not listen together rates with the crew, and sees no TV and no sessions', async ({ page, browser }) => {
	await signIn(page);
	const lee = await other(browser, 'Lee');
	const asked: string[] = [];
	lee.on('request', (r) => /\/live$|crew\/session|me\/tvs/.test(r.url()) && asked.push(r.url()));
	await crew(page, lee);
	const id = await newList(page, { year: 2027, mode: 'music', filter: { genre: 'Rock' } });
	await open(page, `/l/${id}/1`);
	await page.getByRole('button', { name: 'Listen together' }).click(); // Ann may, and leads

	await open(lee, '/');
	await expect(lee.getByRole('link', { name: /^Rate together/ })).toHaveAttribute('href', '/together');
	await expect(lee.getByText('Listen together')).toHaveCount(0);
	await open(lee, '/crew');
	await expect(lee.getByRole('link', { name: 'What you think together' })).toBeVisible();
	await expect(lee.getByRole('region', { name: 'Listen together' })).toHaveCount(0);
	const own = await newList(lee, { year: 2027, mode: 'music', filter: { genre: 'Rock' } });
	await open(lee, `/l/${own}/1`);
	await expect(lee.getByRole('button', { name: /^Sound/ })).toBeVisible();
	await expect(lee.getByRole('button', { name: 'Play on a TV' })).toHaveCount(0);
	await expect(lee.getByRole('button', { name: /Listen together|Play this for all/ })).toHaveCount(0);
	await lee.getByRole('button', { name: 'Must' }).click();
	await expect(lee.locator('.count')).toHaveText('2 / 3');
	await open(lee, '/follow');
	await expect(lee).toHaveURL('/crew');
	await open(lee, '/tv?from=/together');
	await expect(lee).toHaveURL(/\/together/);
	expect(asked).toEqual([]);
	expect(await api(lee, 'GET', '/me/tvs')).toMatchObject({ error: 'forbidden' });
	await lee.context().close();
});
