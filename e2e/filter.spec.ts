// T-2 and T-3 of docver sxsw-web qa/test-plan: genre, then keyword; and starting a list.
import { api, expect, signIn, test } from './helpers.js';

test('the preview narrows by genre, style and keyword, and starts a list', async ({ page }) => {
	await signIn(page);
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
	await expect(page).toHaveURL(/genre=Rock&style=Post-Punk&q=ireland$/);

	// The view is in the URL.
	await page.reload();
	await expect(preview.getByRole('heading')).toHaveText('1 act');
	await expect(page.getByRole('searchbox', { name: 'Keyword' })).toHaveValue('ireland');

	await page.getByRole('button', { name: 'Start a list of 1 act' }).dblclick();
	await expect(page).toHaveURL(/\/l\/\d+$/);
	await page.goto('/');
	await expect(page.getByRole('region', { name: 'Your lists' }).getByRole('listitem')).toHaveCount(1);
	const go = page.getByRole('link', { name: /^Continue/ });
	await expect(go).toContainText('1 of 1');

	// All rated: nothing to go on with.
	const { items } = await api(page, 'GET', `/me/lists/${(await go.getAttribute('href'))!.split('/')[2]}`);
	await api(page, 'PUT', `/me/ratings/artist/${items[0].id}`, { triage: 'must', stars: null, note: null });
	await page.reload();
	await expect(page.getByRole('region', { name: 'Your lists' })).toContainText('1 of 1 rated');
	await expect(go).toBeHidden();
});

test('a picture that does not come is the letter, as for an act without one', async ({ page, context }) => {
	await context.route(/^https:\/\/i\.ytimg\.com\//, (r) => r.abort());
	await signIn(page);
	const first = page.getByRole('region', { name: 'Preview' }).getByRole('listitem').filter({ hasText: 'Amber Transit' });
	await expect(first.locator('.pic')).toHaveText('A');
	await expect(first.locator('img')).toHaveCount(0);
});

test("a list that isn't there is said in the app's words", async ({ page }) => {
	await signIn(page);
	expect((await page.goto('/l/999999'))!.status()).toBe(404);
	await expect(page.getByRole('main')).toContainText("This isn't here any more");
	await expect(page.getByRole('link', { name: 'Home' })).toBeVisible();
});

test('a keyword counts at once, for a genre and for a list', async ({ page }) => {
	await signIn(page);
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
	await signIn(page);
	const preview = page.getByRole('region', { name: 'Preview' });
	await page.getByRole('link', { name: /^No genre/ }).click();
	await expect(preview).toContainText('Moth Assembly');
	await page.getByText('More genres').click();
	await page.getByRole('link', { name: /^dream pop/i }).click();
	await expect(preview.getByRole('heading')).toHaveText('2 acts');
	await page.getByRole('searchbox', { name: 'Keyword' }).fill('zzz');
	await expect(preview).toContainText('Nothing matches');
	await expect(page.getByRole('button', { name: /^Start/ })).toBeDisabled();
});

test('films and speakers, and another year', async ({ page }) => {
	let loads = 0;
	page.on('load', () => loads++);
	await signIn(page);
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
	await signIn(page);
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
