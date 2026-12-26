// T-36 and T-37 of docver sxsw-web qa/test-plan: the landing page, and what its crew tile leads to.
import type { Page } from '@playwright/test';
import { api, crew, expect, open, other, signIn, test } from './helpers.js';

const tiles = (page: Page) => page.getByRole('navigation', { name: 'What to do' }).getByRole('link');
const lists = (page: Page) => page.getByRole('region', { name: 'Your lists' }).getByRole('listitem');
const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
const make = async (page: Page, mode: string, filter = {}) => (await api(page, 'POST', '/me/lists', { year: 2027, mode, filter })).id as number;

test('the activities in sight, then the current list and the others', async ({ page }) => {
	await signIn(page);
	await expect(tiles(page)).toHaveText([/Music\s+14 acts/, /Films\s+2 films/, /Speakers\s+2 speakers/, /Start or join a crew/, /Review finds\s+nothing yet/, /Showcases/]);
	await expect(page.getByText('to make your first list')).toBeVisible();
	const last = (await tiles(page).last().boundingBox())!;
	expect(last.y + last.height).toBeLessThan(667); // a small phone's screen
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	// Each mode's tile leads to its filter, and that back here.
	await page.getByRole('link', { name: /^Speakers/ }).click();
	await expect(title(page)).toHaveText('Explore');
	await expect(page.getByRole('region', { name: 'Preview' }).getByRole('heading')).toHaveText('2 speakers');
	await page.getByRole('button', { name: 'Start a list of 2 speakers' }).click();
	await expect(page).toHaveURL(/\/l\/\d+$/);
	await page.getByRole('link', { name: 'Home' }).click();
	await expect(lists(page)).toHaveCount(1);

	// The last used is the current one: large, with a way to go on and one to see it.
	await make(page, 'films');
	const rock = await make(page, 'music', { genre: 'Rock' });
	await open(page, `/l/${rock}/2`);
	await page.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Must' }).click();
	await expect(page.locator('.count')).toHaveText('3 / 3'); // saved, and gone on
	await open(page, '/');
	await expect(lists(page)).toHaveText([/Continue\s+Music 2027: Rock.*1 of 3 rated/s, /Films 2027/, /Speakers 2027/]);
	await expect(lists(page).locator('[data-activity]').first()).toHaveAttribute('data-activity', 'music');
	await expect(lists(page).locator('[data-activity]').nth(1)).toHaveAttribute('data-activity', 'films');
	await expect(page.getByRole('link', { name: 'Review finds 1 must' })).toBeVisible();
	await expect(page.getByRole('link', { name: /^Continue/ })).toHaveAttribute('href', `/l/${rock}/3`);
	await page.getByRole('link', { name: 'See the list' }).click();
	await expect(page).toHaveURL(`/l/${rock}`);

	// All rated: the next one is current.
	const { items } = await api(page, 'GET', `/me/lists/${rock}`);
	for (const it of items) await api(page, 'PUT', `/me/ratings/artist/${it.id}`, { triage: 'maybe', stars: null, note: null });
	await open(page, '/');
	await expect(page.getByRole('link', { name: /^Continue/ })).toContainText(/Films 2027|Speakers 2027/);
	await expect(lists(page)).toHaveCount(3);
	await expect(page.getByRole('link', { name: 'Review finds 3 maybes' })).toBeVisible();
});

test('join by pasting a link, then listen together from the crew page', async ({ page, browser }) => {
	await signIn(page);
	await api(page, 'POST', '/me/crew', { name: 'Us', as: 'Ann' });
	await open(page, '/');
	await expect(page.getByRole('link', { name: 'Invite someone to Us' })).toBeVisible();
	const { token } = await api(page, 'POST', '/me/crew/invites');

	const ben = await other(browser, 'Ben');
	await ben.getByRole('link', { name: /^Start or join a crew/ }).click();
	const box = ben.getByRole('textbox', { name: 'Join link' });
	await box.fill('https://example.org/');
	await ben.getByRole('button', { name: 'Join' }).click();
	await expect(ben.getByRole('alert')).toContainText('not a join link');
	await box.fill(` https://sxsw.example/join#${token} `);
	await ben.getByRole('button', { name: 'Join' }).click();
	await expect(ben.getByText('Ann invites you to Us')).toBeVisible();
	await expect(ben).toHaveURL('/join'); // the token is out of the address
	await ben.getByRole('button', { name: 'Join' }).click();
	await expect(ben.getByRole('list', { name: 'Members' }).getByRole('listitem')).toHaveCount(2);

	// Without a list there is nothing to start with yet.
	await open(page, '/');
	await page.getByRole('link', { name: 'Listen together with Ben' }).click();
	await expect(page.getByRole('link', { name: 'Make a list first' })).toBeVisible();
	const rock = await make(page, 'music', { genre: 'Rock' });
	const { items } = await api(page, 'GET', `/me/lists/${rock}`);
	await api(page, 'PATCH', `/me/lists/${rock}`, { position: items[1].id });
	await page.reload({ waitUntil: 'networkidle' });
	await page.getByRole('list', { name: 'Start with' }).getByRole('button', { name: /Music 2027: Rock 2 of 3/ }).click();
	await expect(page).toHaveURL(`/l/${rock}/2`);
	await expect(page.getByRole('status', { name: 'Now playing' })).toContainText('You lead');

	// The other one's way in is on the first page.
	await open(ben, '/');
	await ben.getByRole('link', { name: 'Join in Ann leads' }).click();
	await expect(ben).toHaveURL('/follow');
	await expect(ben.getByText(items[1].name).first()).toBeVisible();
	await open(page, '/crew');
	await expect(page.getByRole('list', { name: 'Start with' })).toBeHidden();
	await page.getByRole('button', { name: 'End' }).click();
	await expect(page.getByRole('list', { name: 'Start with' })).toBeVisible();
	await ben.context().close();
});

// Docver sxsw-web, changes/progress-on-tiles.md: T-61.
test('the tiles say how much is rated', async ({ page }) => {
	await signIn(page);
	const tile = (name: string) => page.getByRole('navigation', { name: 'What to do' }).getByRole('link', { name });
	await expect(tile('Music')).toContainText('14 acts');
	await expect(tile('Music').locator('progress')).toHaveJSProperty('value', 0);

	const { items: acts } = await api(page, 'GET', '/items?year=2027&mode=music');
	const { items: films } = await api(page, 'GET', '/items?year=2027&mode=films');
	for (const [i, triage] of ['must', 'maybe', 'skip', null].entries()) await api(page, 'PUT', `/me/ratings/artist/${acts[i].id}`, { triage, stars: 4, note: null });
	for (const f of films) await api(page, 'PUT', `/me/ratings/film/${f.id}`, { triage: 'skip', stars: null, note: null });
	await open(page, '/');
	await expect(tile('Music')).toContainText('3 of 14 rated'); // stars alone don't count
	await expect(tile('Music').locator('progress')).toHaveJSProperty('value', 3);
	await expect(tile('Films')).toContainText('all 2 rated');
	await expect(tile('Speakers')).toContainText('2 speakers');
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.setViewportSize({ width: 360, height: 740 });
});
