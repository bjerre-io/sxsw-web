// The cited summary of an act and its press (docver sxsw-artist-insights changes/artist-research.md).
import type { Page } from '@playwright/test';
import { api, expect, newList, open, test } from './helpers.js';

const about = (page: Page) => page.getByRole('region', { name: 'About the act' });
const press = (page: Page) => page.getByRole('region', { name: 'Bio and press' });
const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });

test('the summary on the card links to its sources; the pages are on Listen deeper', async ({ page }) => {
	const list = await newList(page, { year: 2027, mode: 'music', filter: { genre: 'Rock', style: 'Post-Punk' } });
	const { items } = await api(page, 'GET', `/me/lists/${list}`);
	const at = (name: string) => items.findIndex((x: { name: string }) => x.name === name) + 1;
	await open(page, `/l/${list}/${at('Amber Transit')}`);
	await expect(about(page)).toContainText('Amber Transit are a trio from Cork');
	await expect(about(page)).not.toContainText('[');
	await expect(about(page).getByRole('link')).toHaveText(['1', '2', '3', '1']);
	const first = about(page).getByRole('link', { name: 'Source 2: The Quietus' });
	await expect(first).toHaveAttribute('href', 'https://thequietus.com/amber');
	await expect(first).toHaveAttribute('target', '_blank');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	await page.getByRole('link', { name: 'Listen deeper' }).click();
	await expect(press(page)).toContainText('Amber Transit are a trio from Cork');
	await expect(press(page).getByRole('list', { name: 'Hometown press' }).getByRole('link')).toHaveText(/The Cork Example.*feature.*probably this act/s);
	await expect(press(page).getByRole('list', { name: 'Press', exact: true }).getByRole('link')).toHaveText(/The Quietus.*8\/10 · September 2026/s);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	// A summary that failed the checks isn't shown; its page is.
	await open(page, `/l/${list}/${at('Broken Lanterns')}`);
	await expect(title(page)).toHaveText('Broken Lanterns');
	await page.getByRole('link', { name: 'Listen deeper' }).click();
	await expect(press(page).getByRole('link')).toHaveCount(1);
	await expect(page.getByRole('main')).not.toContainText('Not to be shown');
});

test('an act without press, and a server that has no answer, change nothing', async ({ page }) => {
	const list = await newList(page, { year: 2027, mode: 'music', filter: { q: 'Kite Republic' } });
	const answered = page.waitForResponse(/research$/);
	await open(page, `/l/${list}/1`);
	await answered;
	await expect(title(page)).toHaveText('Kite Republic');
	await expect(about(page)).toHaveCount(0);
	await page.route(/research$/, (r) => r.fulfill({ status: 500, body: 'no' }));
	await page.reload();
	await expect(title(page)).toHaveText('Kite Republic');
	await expect(page.getByRole('alert')).toHaveCount(0);
});
