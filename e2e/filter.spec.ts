// T-2, T-3 and T-30 of docver sxsw-web qa/test-plan: genres, then keyword; starting a
// list; and an act opened from the preview.
import { api, away, expect, open, signIn, test } from './helpers.js';

test('the preview narrows by genre, style and keyword, and starts a list', async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	const preview = page.getByRole('region', { name: 'Preview' });
	await expect(preview.getByRole('heading')).toHaveText('14 acts');
	const genres = page.getByRole('group', { name: 'Genre', exact: true });
	await expect(genres.getByRole('link', { name: 'All 14' })).toHaveAttribute('aria-current', 'true');

	await genres.getByRole('link', { name: 'Rock 3' }).click();
	await expect(preview.getByRole('heading')).toHaveText('3 acts');
	await page.getByRole('group', { name: 'Style of Rock' }).getByRole('link', { name: 'Post-Punk 2' }).click();
	await expect(preview.getByRole('heading')).toHaveText('2 acts');
	await page.getByRole('searchbox', { name: 'Keyword' }).pressSequentially('ireland');
	await expect(preview.getByRole('heading')).toHaveText('1 act');
	await expect(preview.getByRole('listitem')).toContainText('Amber Transit');
	await expect(page).toHaveURL(/genre=Rock&style=Rock%3APost-Punk&q=ireland$/);

	// The view is in the URL.
	await page.reload();
	await expect(preview.getByRole('heading')).toHaveText('1 act');
	await expect(page.getByRole('searchbox', { name: 'Keyword' })).toHaveValue('ireland');

	await page.getByRole('button', { name: 'Start a list of 1 act' }).dblclick();
	await expect(page).toHaveURL(/\/l\/\d+$/);
	const list = page.url();
	await page.goto('/');
	await expect(page.getByRole('region', { name: 'Your lists' }).getByRole('listitem')).toHaveCount(1);
	const go = page.getByRole('link', { name: /^Continue/ });
	await expect(page.getByRole('region', { name: 'Your lists' })).toContainText('0 of 1 rated');

	// All rated: nothing to go on with.
	const { items } = await api(page, 'GET', `/me/lists/${(await go.getAttribute('href'))!.split('/')[2]}`);
	await api(page, 'PUT', `/me/ratings/artist/${items[0].id}`, { triage: 'must', stars: null, note: null });
	await page.reload();
	await expect(page.getByRole('region', { name: 'Your lists' })).toContainText('1 of 1 rated');
	await expect(go).toBeHidden();

	// The same choice again, in an address of the old form: that list, not a second one.
	await open(page, '/?genre=Rock&style=Post-Punk&q=ireland');
	await expect(page).toHaveURL('/explore?genre=Rock&style=Post-Punk&q=ireland');
	await expect(preview.getByRole('heading')).toHaveText('1 act');
	await page.getByRole('button', { name: 'Open your list' }).click();
	await expect(page).toHaveURL(list);
});

test('a style taken off while the server restarts; and when it stays away', async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	const count = page.getByRole('region', { name: 'Preview' }).getByRole('heading');
	const style = page.getByRole('group', { name: 'Style of Rock' }).getByRole('link', { name: 'Post-Punk 2' });
	await page.getByRole('group', { name: 'Genre', exact: true }).getByRole('link', { name: 'Rock 3' }).click();
	await style.click();
	await expect(count).toHaveText('2 acts');

	await away(1500);
	await style.click();
	await expect(count).toHaveText('3 acts');

	await away(60_000);
	await style.click();
	await expect(page.getByText("The tracker can't be reached right now.")).toBeVisible({ timeout: 10_000 });
	await expect(page.getByText('error code')).toBeHidden();
	await away(0);
	await page.getByRole('link', { name: 'Try again' }).click();
	await expect(count).toHaveText('2 acts');
	await expect(style).toHaveAttribute('aria-current', 'true');
});

test('several choices: what fits one of them, and the keyword', async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	const preview = page.getByRole('region', { name: 'Preview' });
	const genres = page.getByRole('group', { name: 'Genre', exact: true });
	const count = preview.getByRole('heading');
	await genres.getByRole('link', { name: 'Rock 3' }).click();
	await genres.getByRole('link', { name: 'Electronic 1' }).click();
	await expect(count).toHaveText('4 acts');
	await expect(preview).toContainText('Rock or Electronic');
	await expect(page.getByRole('group', { name: 'Style of Electronic' })).toBeVisible();
	await page.getByRole('group', { name: 'Style of Rock' }).getByRole('link', { name: 'Post-Punk 2' }).click();
	await expect(count).toHaveText('3 acts');
	await expect(genres.getByRole('link', { name: 'Rock 3' })).toHaveAttribute('aria-current', 'true');
	await page.getByText('More genres').click();
	await page.getByRole('link', { name: /^dream pop/i }).click();
	await expect(count).toHaveText('5 acts');
	await page.getByRole('searchbox', { name: 'Keyword' }).fill('uk');
	await expect(count).toHaveText('2 acts');
	await expect(preview).toContainText('Rock (Post-Punk) or Electronic or dream pop, with "uk"');
	await page.reload({ waitUntil: 'networkidle' });
	await expect(preview.getByRole('listitem')).toHaveText([/Broken Lanterns/, /Juniper Static/]);

	// Switched off again, also the last one in More genres, which stays open.
	const dream = page.getByRole('link', { name: /^dream pop/i });
	await dream.click();
	await expect(count).toHaveText('1 act');
	await expect(dream).toBeVisible();
	await page.getByRole('link', { name: 'Clear' }).click();
	await expect(count).toHaveText('14 acts');
	await expect(page.getByRole('searchbox', { name: 'Keyword' })).toHaveValue('');
	await expect(genres.getByRole('link', { name: 'All 14' })).toHaveAttribute('aria-current', 'true');
	await expect(page.getByRole('link', { name: 'Clear' })).toBeHidden();
});

test('chips tapped quickly on a slow connection all count', async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	await page.route(/__data\.json/, async (r) => {
		await new Promise((done) => setTimeout(done, 800));
		await r.continue().catch(() => {}); // given up for the next one
	});
	const genres = page.getByRole('group', { name: 'Genre', exact: true });
	await genres.getByRole('link', { name: 'Rock 3' }).click();
	await genres.getByRole('link', { name: 'Electronic 1' }).click();
	await expect(genres.getByRole('link', { name: 'Rock 3' })).toHaveAttribute('aria-current', 'true');
	await expect(page.getByRole('region', { name: 'Preview' }).getByRole('heading')).toHaveText('4 acts');
});

test('an act opens from the preview, and Back is the same place', async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	const preview = page.getByRole('region', { name: 'Preview' });
	const title = page.getByRole('heading', { level: 1 });
	const row = preview.getByRole('listitem').filter({ hasText: 'Moth Assembly' });
	await page.getByRole('link', { name: 'No genre 1' }).click();
	await page.getByRole('link', { name: /^All/ }).click();
	await page.getByRole('button', { name: 'Show all 14' }).click();
	await expect(page).toHaveURL(/all=1$/);
	await row.scrollIntoViewIfNeeded();
	const y = await page.evaluate(() => scrollY);
	expect(y).toBeGreaterThan(100);
	const at = page.url();

	await row.getByRole('link').click();
	await expect(title).toHaveText('Moth Assembly');
	await expect(page.getByRole('button', { name: /^(Next|Previous)/ })).toHaveCount(0);
	await page.getByRole('button', { name: 'Must' }).click();
	await page.waitForTimeout(900); // longer than a list takes to go on
	await expect(title).toHaveText('Moth Assembly');
	await page.getByRole('link', { name: 'Back' }).click();
	await expect(row).toContainText('Must');
	expect(page.url()).toBe(at);
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);

	// The browser's own way back is the same.
	await row.getByRole('link').click();
	await expect(title).toHaveText('Moth Assembly');
	await page.goBack();
	await expect(preview.getByRole('listitem')).toHaveCount(14);
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);

	// Going on from here is a list, opened at this act.
	await row.getByRole('link').click();
	await page.getByRole('button', { name: 'Start a list of 14 from here' }).dblclick();
	await expect(page).toHaveURL(/\/l\/\d+\/\d+$/);
	await expect(title).toHaveText('Moth Assembly');
	await page.goto(at);
	expect((await api(page, 'GET', '/me/lists')).lists).toHaveLength(1);
	await row.getByRole('link').click();
	await expect(page.getByRole('button', { name: 'Open your list here' })).toBeVisible();
});

test('films and speakers open too, and what is not there says so', async ({ page }) => {
	await signIn(page, 'Ann', '/explore?mode=films&year=2027');
	await page.getByRole('region', { name: 'Preview' }).getByRole('link', { name: /Paper Moons/ }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paper Moons');
	await expect(page.getByRole('button', { name: 'Start a list of 2 from here' })).toBeVisible();
	for (const path of ['/look/999999?year=2027', '/look/1', '/look/x?year=2027']) expect((await page.goto(path))!.status()).toBe(404);
});

test('a picture that does not come is the letter, as for an act without one', async ({ page, context }) => {
	await context.route(/^https:\/\/i\.ytimg\.com\//, (r) => r.abort());
	await signIn(page, 'Ann', '/explore');
	const first = page.getByRole('region', { name: 'Preview' }).getByRole('listitem').filter({ hasText: 'Amber Transit' });
	await expect(first.locator('.pic')).toHaveText('A');
	await expect(first.locator('img')).toHaveCount(0);
});

test("a list that isn't there is said in the app's words", async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	expect((await page.goto('/l/999999'))!.status()).toBe(404);
	await expect(page.getByRole('main')).toContainText("This isn't here any more");
	await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
});

test('a keyword counts at once, for a genre and for a list', async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	const preview = page.getByRole('region', { name: 'Preview' });
	const box = page.getByRole('searchbox', { name: 'Keyword' });
	await box.fill('ireland');
	await page.getByRole('link', { name: 'Rock 3' }).click();
	await expect(page).toHaveURL(/genre=Rock&q=ireland$/);
	await expect(preview.getByRole('heading')).toHaveText('2 acts');
	await expect(box).toHaveValue('ireland');

	await box.fill('zzz');
	await page.getByRole('button', { name: /^Start/ }).click();
	await expect(page.getByRole('alert')).toHaveText('nothing matches this filter');
	await expect(box).toHaveValue('zzz');
	await expect(page.getByRole('group', { name: 'Genre', exact: true }).getByRole('link', { name: /^Rock/ })).toHaveAttribute('aria-current', 'true');
});

test("no genre, SXSW's own words, and nothing found", async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	const preview = page.getByRole('region', { name: 'Preview' });
	await page.getByRole('link', { name: /^No genre/ }).click();
	await expect(preview).toContainText('Moth Assembly');
	await page.getByText('More genres').click();
	await page.getByRole('link', { name: /^dream pop/i }).click();
	await expect(preview.getByRole('heading')).toHaveText('3 acts');
	await expect(preview).toContainText('dream pop or no genre');
	await page.getByRole('searchbox', { name: 'Keyword' }).fill('zzz');
	await expect(preview).toContainText('Nothing matches');
	await expect(page.getByRole('button', { name: /^Start/ })).toBeDisabled();
});

test('films and speakers, and another year', async ({ page }) => {
	let loads = 0;
	page.on('load', () => loads++);
	await signIn(page, 'Ann', '/explore');
	const preview = page.getByRole('region', { name: 'Preview' });
	await page.getByRole('link', { name: 'Films' }).click();
	await expect(preview).toContainText('Paper Moons');
	await page.getByRole('link', { name: /^Documentary Feature/ }).click();
	await expect(preview.getByRole('heading')).toHaveText('1 film');
	await page.getByRole('link', { name: 'Speakers' }).click();
	await expect(preview.getByRole('heading')).toHaveText('2 speakers');
	await page.getByRole('link', { name: 'Music' }).click();
	await expect(preview).toContainText('acts');
	await page.getByLabel('Year').selectOption('2026');
	await expect(preview).toContainText('Old Weather');
	expect(loads).toBeLessThanOrEqual(2); // signing in; choosing never reloads the page
});

test('counts add up to the items', async ({ page }) => {
	await signIn(page, 'Ann', '/explore');
	for (const mode of ['music', 'films', 'speakers']) {
		const r = await page.evaluate(async (mode) => {
			const get = (p: string) => fetch('/api/v1' + p).then((r) => r.json());
			const f = await get(`/facets?year=2027&mode=${mode}`);
			const count = async (q: string) => (await get(`/items?year=2027&mode=${mode}&${q}`)).items.length;
			const wrong: string[] = [];
			for (const [list, extra] of [[f.genres, ''], [f.listed ?? [], '&listed=1']])
				for (const g of list) {
					const n = await count('genre=' + encodeURIComponent(g.genre) + extra);
					if (n !== g.count) wrong.push(`${g.genre}: ${g.count}, items ${n}`);
				}
			return { wrong, all: [f.items, await count('')], none: [f.none, await count('none=1')] };
		}, mode);
		expect(r.wrong).toEqual([]);
		expect(r.all[0]).toBe(r.all[1]);
		expect(r.none[0]).toBe(r.none[1]);
	}
});
