// Showcases (docver sxsw-web changes/showcases.md, R-23 to R-25).
import type { Page } from '@playwright/test';
import { api, crew, expect, newList, open, other, signIn, test } from './helpers.js';

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
const bar = (page: Page) => page.getByRole('group', { name: 'Rating' });
const region = (page: Page, name: string) => page.getByRole('region', { name });
const bills = (page: Page, night: string) => region(page, night).getByRole('listitem').locator('strong');
async function ids(page: Page) {
	const { items } = await api(page, 'GET', '/items?year=2027&mode=music');
	return Object.fromEntries(items.map((x: { name: string; id: number }) => [x.name, x.id])) as Record<string, number>;
}
const rate = (page: Page, id: number, triage: string) => api(page, 'PUT', `/me/ratings/artist/${id}`, { triage });

test('from the card to a showcase, through its acts, and back to where it began', async ({ page }) => {
	const list = await newList(page, { year: 2027, mode: 'music', filter: { q: 'Low Tide' } });
	await open(page, `/l/${list}/1`);
	const playing = page.getByRole('list', { name: 'Playing' }).getByRole('listitem');
	await expect(playing).toHaveCount(2);
	await expect(playing.nth(1)).toContainText(/Tape Hiss Night\s*Tue 16 March · 22:00 · The Example Bar\s*with Hollow Parade, Iron Marigold, The Uninvited/);
	await playing.nth(1).getByRole('link').click();

	await expect(title(page)).toHaveText('Tape Hiss Night');
	const acts = page.getByRole('list', { name: 'Acts' }).getByRole('listitem');
	await expect(acts).toHaveCount(4);
	await expect(acts.nth(0)).toContainText(/20:00.*Hollow Parade/s);
	await expect(acts.nth(3)).toContainText("Not in SXSW's lineup");
	await expect(acts.nth(3).getByRole('link')).toHaveCount(0);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	await acts.nth(0).getByRole('link').click();
	await expect(page.locator('.count')).toHaveText('1 / 3');
	await bar(page).getByRole('button', { name: 'Must' }).click(); // and on by itself
	await expect(page.locator('.count')).toHaveText('2 / 3');
	await bar(page).getByRole('button', { name: 'Skip' }).click();
	await expect(page.locator('.count')).toHaveText('3 / 3');
	await page.getByRole('link', { name: 'Back to the showcase' }).click();
	await expect(page.getByText('2 of 3 rated')).toBeVisible();
	await expect(acts.nth(0).locator('svg[data-icon=must]')).toBeVisible(); // drawn, not characters
	await expect(acts.nth(1).locator('svg[data-icon=skip]')).toBeVisible();

	// What is left, and what may deserve another listen.
	await page.getByRole('button', { name: 'Listen again (1)' }).click();
	await expect(page.locator('.count')).toHaveText('1 / 1');
	await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Iron Marigold');
	await page.goBack();
	await page.getByRole('button', { name: 'Hear the rest (1)' }).click();
	await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Low Tide Union');
	await page.goBack();
	await page.getByRole('link', { name: 'Back', exact: true }).click();
	await expect(page).toHaveURL(`/l/${list}/1`);
});

test('ranked by night from the ratings, and what is not heard enough', async ({ page }) => {
	await signIn(page);
	const id = await ids(page);
	await page.getByRole('link', { name: 'Showcases by what you rated' }).click();
	await expect(region(page, 'Not heard enough yet').getByRole('listitem')).toHaveCount(3);
	await rate(page, id['Low Tide Union'], 'must');
	await rate(page, id['Dusty Meridian'], 'must');
	await rate(page, id['Iron Marigold'], 'skip');
	await open(page, '/showcases?year=2027');
	await expect(bills(page, 'Tue 16 March')).toHaveText(['Porch Party', 'Tape Hiss Night']);
	await expect(region(page, 'Tue 16 March').getByRole('listitem').first()).toContainText('2 musts · 2 of 2 rated');
	await expect(bills(page, 'Not heard enough yet')).toHaveText(['Late Machines']);
	await page.getByRole('button', { name: 'Hear the rest of Late Machines' }).dblclick();
	await expect(title(page)).toHaveText('Juniper Static');
	expect((await api(page, 'GET', '/me/lists')).lists).toHaveLength(1);
	await open(page, '/showcases?year=2026');
	await expect(page.getByText('No lineups for 2026 yet')).toBeVisible();
});

test("the crew's ranking gives nothing away", async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	const id = await ids(page);
	for (const a of ['Low Tide Union', 'Dusty Meridian', 'Hollow Parade']) await rate(page, id[a], 'must');
	for (const a of ['Low Tide Union', 'Dusty Meridian']) await rate(ben, id[a], 'maybe');
	await open(ben, '/showcases?year=2027');
	await ben.getByRole('navigation', { name: 'Whose ratings' }).getByRole('link', { name: 'Us' }).click();
	await expect(ben.getByText('Acts you have not rated yet are left out here')).toBeVisible();
	await expect(bills(ben, 'Tue 16 March')).toHaveText(['Porch Party']);
	const before = await ben.getByRole('main').textContent();
	await rate(page, id['Hollow Parade'], 'skip'); // Ben has not rated it: nothing changes for him
	await ben.reload();
	await expect(bills(ben, 'Tue 16 March')).toHaveText(['Porch Party']);
	expect(await ben.getByRole('main').textContent()).toBe(before);
	await ben.context().close();
});

// Docver sxsw-web, changes/way-icons.md: T-59.
test('home is at the top right of every page', async ({ page }) => {
	await signIn(page);
	const id = await newList(page);
	for (const path of ['/showcases', '/explore', '/picks', '/crew', `/l/${id}`, `/l/${id}/1`, '/tv?from=/crew', '/tv']) {
		await open(page, path);
		const home = page.getByRole('link', { name: 'Home' });
		await expect(home).toHaveCount(1);
		const box = (await home.boundingBox())!;
		expect(box.x + box.width, path).toBeGreaterThan(370);
		expect(box.y, path).toBeLessThan(20);
		if (path === '/showcases') await page.screenshot({ path: `${process.env.SHOTS ?? test.info().outputDir}/a.png` });
		if (path === `/l/${id}`) await page.screenshot({ path: `${process.env.SHOTS ?? test.info().outputDir}/b.png` });
		if (path === '/explore') await page.screenshot({ path: `${process.env.SHOTS ?? test.info().outputDir}/c.png` });
	}
});
