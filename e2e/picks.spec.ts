// T-34 and T-35 of docver sxsw-web qa/test-plan: going over the musts and maybes, one's own and the crew's.
import type { Page } from '@playwright/test';
import { api, crew, expect, open, other, signIn, test } from './helpers.js';

const names = (page: Page, name: string) => page.getByRole('region', { name, exact: true }).locator('.name');
const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
const wide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);
const show = (page: Page) => page.getByRole('group', { name: 'Show' }).getByRole('link');

/** Rates acts of 2027 by name: { 'Amber Transit': ['must', 5] }. */
async function rate(page: Page, ratings: Record<string, [string, number?, string?]>) {
	const { items } = await api(page, 'GET', '/items?year=2027&mode=music');
	for (const [name, [triage, stars, note]] of Object.entries(ratings))
		await api(page, 'PUT', `/me/ratings/artist/${items.find((x: { name: string }) => x.name === name).id}`, { triage, stars: stars ?? null, note: note ?? null });
}

test('my musts and maybes: best first, filtered, and gone through again', async ({ page }) => {
	await signIn(page);
	await page.getByRole('link', { name: 'Musts and maybes' }).click();
	await expect(page.getByText('You have rated no act of 2027 must or maybe yet.')).toBeVisible();
	await rate(page, {
		'Cobalt Choir': ['must'], 'Amber Transit': ['must', 4, 'the drummer!'], 'Echo Pharmacy': ['must', 5], 'Moth Assembly': ['must', 4],
		'Broken Lanterns': ['maybe', 5], 'Dusty Meridian': ['maybe'], 'Glass Orchard': ['skip', 5]
	});
	await page.reload({ waitUntil: 'networkidle' });
	await expect(names(page, 'Must')).toHaveText(['Echo Pharmacy', 'Amber Transit', 'Moth Assembly', 'Cobalt Choir']);
	await expect(names(page, 'Maybe')).toHaveText(['Broken Lanterns', 'Dusty Meridian']);
	await expect(page.getByText('“the drummer!”')).toBeVisible();
	await expect(show(page)).toHaveText(['All 6', 'Must 4', 'Maybe 2']);
	expect(await wide(page)).toBeLessThanOrEqual(390);
	await page.screenshot({ path: test.info().outputPath('picks.png'), fullPage: true });

	// Each filter offers what the others leave, and the address keeps them.
	const stars = page.getByRole('combobox', { name: 'Stars' });
	const genre = page.getByRole('combobox', { name: 'Genre' });
	await expect(genre.getByRole('option')).toHaveText(['All genres', 'Rock (3)', 'americana (1)', 'country (1)', 'Electronic (1)', 'No genre (1)']);
	await genre.selectOption({ label: 'Rock (3)' });
	await expect(show(page)).toHaveText(['All 3', 'Must 2', 'Maybe 1']);
	await stars.selectOption({ label: '4 stars and up (2)' });
	await expect(names(page, 'Must')).toHaveText(['Amber Transit']);
	await page.reload({ waitUntil: 'networkidle' });
	await expect(names(page, 'Maybe')).toHaveText(['Broken Lanterns']);
	await expect(genre).toHaveValue('Rock');
	await show(page).filter({ hasText: 'Maybe' }).click();
	await expect(names(page, 'Must')).toHaveCount(0);
	await stars.selectOption({ label: 'Any stars' });
	await genre.selectOption({ label: 'All genres' });
	await show(page).filter({ hasText: 'Must' }).click();
	await expect(page).toHaveURL('/picks?mode=music&year=2027&show=must');

	// Through them in that order. One that is a skip now is gone on coming back.
	await page.getByRole('link', { name: 'Go through 4 acts' }).click();
	await expect(title(page)).toHaveText('Echo Pharmacy');
	await expect(page.locator('.count')).toHaveText('1 / 4');
	await page.getByRole('button', { name: 'Next' }).click();
	await expect(title(page)).toHaveText('Amber Transit');
	await page.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Skip' }).click();
	await expect(title(page)).toHaveText('Moth Assembly'); // goes on by itself
	await page.reload({ waitUntil: 'networkidle' });
	await expect(page.locator('.count')).toHaveText('2 / 3');
	await page.getByRole('link', { name: 'Back to musts and maybes' }).click();
	await expect(names(page, 'Must')).toHaveText(['Echo Pharmacy', 'Moth Assembly', 'Cobalt Choir']);
	await open(page, '/picks/music/999999?year=2027&show=must');
	await expect(page).toHaveURL('/picks?mode=music&year=2027&show=must');

	// A filter that leaves nothing says so.
	await open(page, '/picks?mode=music&year=2027&show=maybe&stars=2&genre=Electronic');
	await page.getByRole('link', { name: 'Show all 5' }).click();
	await expect(show(page)).toHaveText(['All 5', 'Must 3', 'Maybe 2']);
	await page.getByRole('navigation', { name: 'Mode' }).getByRole('link', { name: 'Films' }).click();
	await expect(page.getByText('You have rated no film of 2027 must or maybe yet.')).toBeVisible();
	await expect(page.getByRole('navigation', { name: 'Whose' })).toBeHidden(); // no crew
});

test("the crew's: by the average, and nothing of what one has not rated", async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	await rate(page, { 'Amber Transit': ['must', 5], 'Broken Lanterns': ['must', 5], 'Cobalt Choir': ['must'], 'Dusty Meridian': ['maybe'], 'Glass Orchard': ['skip'], 'Kite Republic': ['must', 5] });
	await rate(ben, { 'Amber Transit': ['must', 4], 'Broken Lanterns': ['maybe'], 'Cobalt Choir': ['skip'], 'Dusty Meridian': ['must', 3], 'Glass Orchard': ['skip'], 'Low Tide Union': ['maybe'] });

	await open(page, '/picks?mode=music&year=2027');
	await expect(names(page, 'Must')).toHaveText(['Amber Transit', 'Broken Lanterns', 'Kite Republic', 'Cobalt Choir']);
	await page.getByRole('navigation', { name: 'Whose' }).getByRole('link', { name: 'Us' }).click();
	await expect(names(page, 'Must')).toHaveText(['Amber Transit', 'Broken Lanterns', 'Dusty Meridian']);
	await expect(names(page, 'Maybe')).toHaveText(['Cobalt Choir']);
	const amber = page.getByRole('region', { name: 'Must', exact: true }).getByRole('listitem').filter({ hasText: 'Amber Transit' }).first();
	await expect(amber).toContainText('Ben Must 4');
	await expect(amber).toContainText('must · 4.5 stars');
	await expect(page.getByText('1 is rated by you alone. 1 waits for your rating.')).toBeVisible();
	expect(await wide(page)).toBeLessThanOrEqual(390);
	await page.screenshot({ path: test.info().outputPath('crew.png'), fullPage: true });

	// Back from a card, the page is where it was left.
	await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
	const y = await page.evaluate(() => scrollY);
	expect(y).toBeGreaterThan(50);
	await page.getByRole('link', { name: /Cobalt Choir/ }).click();
	await expect(title(page)).toHaveText('Cobalt Choir');
	await page.getByRole('link', { name: 'Back to musts and maybes' }).click();
	await expect(names(page, 'Maybe')).toHaveText(['Cobalt Choir']);
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);

	// What waits is not in the page's data either.
	const got = await (await page.request.get('/picks?mode=music&year=2027&of=crew')).text();
	expect(got).toContain('Amber Transit');
	expect(got).not.toContain('Low Tide Union');

	// Settled as a must, a split comes up; its card leads on through the crew's order.
	const { items } = await api(page, 'GET', '/items?year=2027&mode=music&q=Cobalt');
	await api(page, 'PUT', `/me/crew/decisions/artist/${items[0].id}`, { triage: 'must', note: null });
	await page.reload({ waitUntil: 'networkidle' });
	await expect(names(page, 'Must')).toHaveText(['Amber Transit', 'Cobalt Choir', 'Broken Lanterns', 'Dusty Meridian']);
	await page.getByRole('link', { name: /Cobalt Choir/ }).click();
	await expect(title(page)).toHaveText('Cobalt Choir');
	await expect(page.locator('.count')).toHaveText('2 / 4');
	await page.getByRole('button', { name: 'Next' }).click();
	await expect(title(page)).toHaveText('Broken Lanterns');
	await page.getByRole('link', { name: 'Back to musts and maybes' }).click();
	await expect(page).toHaveURL('/picks?mode=music&year=2027&of=crew');
	await ben.context().close();
});
