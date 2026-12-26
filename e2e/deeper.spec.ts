// Listening deeper into an act (docver sxsw-web changes/listen-deeper.md, R-22, R-14).
import type { Page } from '@playwright/test';
import { api, expect, newList, open, signIn, test } from './helpers.js';

const frame = (page: Page) => page.locator('iframe');
const player = (page: Page) => page.frames().find((f) => f.url().includes('nocookie'))!;
const clips = (page: Page) => page.getByRole('region', { name: 'Clips' }).getByRole('listitem');
const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });

/** The card of Kite Republic, which has more clips than a card shows. */
async function kite(page: Page) {
	const id = await newList(page, { year: 2027, mode: 'music', filter: { q: 'Kite Republic' } });
	await open(page, `/l/${id}/1`);
	return `/l/${id}/1`;
}

async function deeper(page: Page) {
	await page.getByRole('link', { name: 'Listen deeper' }).click();
	await expect(page).toHaveURL(/\/act\//);
	await expect(clips(page)).toHaveCount(8);
}

test('from the card to all clips, played one after the other, and back', async ({ page }) => {
	const card = await kite(page);
	await expect(page.getByRole('group', { name: 'Videos' }).getByRole('button')).toHaveText(['Popular', 'Popular 2', 'Popular 3', 'Live', 'Live 2']);
	await deeper(page);
	await expect(title(page)).toHaveText('Kite Republic');
	await expect(frame(page)).toHaveAttribute('src', /embed\/songKKKKKK1/);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	// It ends: the next one plays, with sound.
	await expect.poll(() => player(page).title()).toBe('1 sound');
	await player(page).evaluate('state = 0; tell()');
	await expect(frame(page)).toHaveAttribute('src', /embed\/songKKKKKK2/);
	await expect(clips(page).nth(1).getByRole('button')).toHaveAttribute('aria-current', 'true');
	await expect.poll(() => player(page).title()).toBe('1 sound');
	// YouTube refuses one: on to the next.
	await player(page).evaluate(`parent.postMessage(JSON.stringify({ event: 'onError', info: 150 }), '*')`);
	await expect(frame(page)).toHaveAttribute('src', /embed\/songKKKKKK3/);
	// The last one stays.
	await clips(page).nth(7).getByRole('button').click();
	await expect(frame(page)).toHaveAttribute('src', /embed\/liveKKKKKK3/);
	await expect.poll(() => player(page).title()).toBe('1 sound');
	await player(page).evaluate('state = 0; tell()');
	await page.waitForTimeout(300);
	await expect(frame(page)).toHaveAttribute('src', /embed\/liveKKKKKK3/);

	// Scrolled up first: for a moment the browser still gives a click to the video that was there.
	await page.evaluate(() => scrollTo(0, 0));
	await page.waitForTimeout(200);
	await page.getByRole('link', { name: 'Close' }).click();
	await expect(page).toHaveURL(card);
});

test('one YouTube stops: said, and on to the next unless played again', async ({ page }) => {
	await kite(page);
	await deeper(page);
	await expect.poll(() => player(page).title()).toBe('1 sound');
	await player(page).evaluate('state = -1; tell()');
	await expect(page.getByText('YouTube stopped this video')).toBeVisible();
	await page.getByRole('button', { name: 'Play again' }).click();
	await page.waitForTimeout(6500);
	await expect(frame(page)).toHaveAttribute('src', /embed\/songKKKKKK1/);
	await player(page).evaluate('state = -1; tell()');
	await expect(frame(page)).toHaveAttribute('src', /embed\/songKKKKKK2/, { timeout: 10_000 });
});

test('a playlist that may be another act\'s is not linked', async ({ page }) => {
	await kite(page);
	await deeper(page);
	await page.getByRole('main').getByRole('link', { name: 'Cobalt Choir' }).click();
	await expect(title(page)).toHaveText('Cobalt Choir');
	await expect(page.getByRole('link', { name: 'Spotify' })).toHaveCount(0);
	await expect(page.getByRole('group', { name: 'Cobalt Choir elsewhere' })).toHaveCount(0); // it has no pages at all
});

test('the services an act is on: icons under the video, on one line, on the card and here', async ({ page }) => {
	await kite(page);
	for (const where of ['card', 'deeper']) {
		if (where === 'deeper') await deeper(page);
		const icons = page.getByRole('group', { name: 'Kite Republic elsewhere' }).getByRole('link');
		await expect(icons).toHaveCount(9);
		expect(await icons.evaluateAll((all) => all.map((a) => a.getAttribute('aria-label')))).toEqual(
			['This Is Kite Republic on Spotify', 'Bandcamp', 'Apple Music', 'SoundCloud', 'YouTube', 'Deezer', 'Tidal', 'Own site', 'Instagram']);
		await expect(icons.first()).toHaveAttribute('href', `https://open.spotify.com/playlist/${'T'.repeat(22)}`);
		await expect(icons.nth(1)).toHaveAttribute('href', 'https://kite.example/');
		for (const a of await icons.all()) {
			await expect(a).toHaveAttribute('target', '_blank');
			await expect(a).toHaveAttribute('rel', /noopener/);
			await expect(a.locator('svg')).toBeVisible();
		}
		const video = (await frame(page).boundingBox())!;
		const boxes = await icons.evaluateAll((all) => all.map((a) => { const b = a.getBoundingClientRect(); return { top: b.top, right: b.right, width: b.width, height: b.height }; }));
		expect(boxes[0].top).toBeGreaterThanOrEqual(video.y + video.height);
		expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
		expect(boxes.at(-1)!.right).toBeLessThanOrEqual(390);
		for (const b of boxes) expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(40);
	}
});

test('acts close to it, and rating without moving on', async ({ page }) => {
	const card = await kite(page);
	await deeper(page);
	const bar = page.getByRole('group', { name: 'Rating' });
	await expect(page.getByRole('group', { name: 'Stars' }).locator('svg')).toHaveCount(5); // also before rating
	await expect(page.getByRole('button', { name: '4 stars' })).toBeEnabled();
	const top = async (name: string) => (await page.getByRole('group', { name }).boundingBox())!.y;
	expect(await top('Stars')).toBeLessThan(await top('Rating'));
	await bar.getByRole('button', { name: 'Must' }).click();
	await page.getByRole('button', { name: '4 stars' }).click();
	await page.waitForLoadState('networkidle');
	await expect(title(page)).toHaveText('Kite Republic');

	// To an act close to it, and from there back to where all this began.
	await page.getByRole('link', { name: /Glass Orchard/ }).click();
	await expect(title(page)).toHaveText('Glass Orchard');
	await expect(page.getByText('No clips of Glass Orchard yet.')).toBeVisible();
	await expect(bar.getByRole('button', { name: 'Must' })).toHaveAttribute('aria-pressed', 'false');
	await expect(page.getByRole('link', { name: /Kite Republic/ })).toContainText('4 stars');
	await page.getByRole('link', { name: 'Close' }).click();
	await expect(page).toHaveURL(card);
	await expect(page.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Must' })).toHaveAttribute('aria-pressed', 'true');
});

test('a clip that is not theirs: dropped after asking, by those who may', async ({ page, browser }) => {
	await kite(page);
	await deeper(page);
	const act = new URL(page.url()).pathname;
	// Answered here: the other tests need the clip.
	const asked: string[] = [];
	await page.route('**/api/v1/artists/*/videos/*', (r) => (asked.push(`${r.request().method()} ${new URL(r.request().url()).pathname}`), r.fulfill({ status: 204 })));
	const wrong = page.getByRole('button', { name: "This clip isn't Kite Republic" });
	await wrong.click();
	await page.getByRole('button', { name: 'Keep' }).click();
	expect(asked).toEqual([]);
	await wrong.click();
	await page.getByRole('button', { name: 'Drop it' }).click();
	await expect(frame(page)).toHaveAttribute('src', /embed\/songKKKKKK2/);
	expect(asked).toEqual([`DELETE /api/v1/artists/${act.split('/')[2]}/videos/songKKKKKK1`]);

	const context = await browser.newContext();
	await context.route(/youtube-nocookie|ytimg/, (r) => r.abort());
	const ben = await context.newPage();
	await signIn(ben, 'Ben', act);
	await expect(clips(ben)).toHaveCount(8);
	await expect(ben.getByRole('button', { name: /This clip isn't/ })).toHaveCount(0);
	expect((await api(ben, 'DELETE', `/artists/${act.split('/')[2]}/videos/songKKKKKK1`)).error).toBe('forbidden');
	await context.close();
});

test('a rating that is still being saved on the way back reaches the card, which stays where it is', async ({ page }) => {
	const id = await newList(page, { year: 2027, mode: 'music', filter: {} });
	await open(page, `/l/${id}/1`);
	const rating = page.getByRole('group', { name: 'Rating' });
	await page.route('**/me/ratings/artist/*', async (r) => {
		if (r.request().method() === 'PUT') await new Promise((f) => setTimeout(f, 700));
		await r.continue();
	});
	await page.getByRole('link', { name: 'Listen deeper' }).click();
	await expect(page).toHaveURL(/\/act\//);
	await rating.getByRole('button', { name: 'Must' }).click();
	await page.getByRole('link', { name: 'Close' }).click();
	await expect(page).toHaveURL(`/l/${id}/1`);
	await page.keyboard.press('ArrowRight'); // on already when the save arrives
	await expect(page.locator('.count')).toHaveText('2 / 14');
	await page.waitForTimeout(1200);
	await expect(page.locator('.count')).toHaveText('2 / 14');
	await expect(title(page)).toHaveText('Broken Lanterns');

	await page.keyboard.press('ArrowLeft');
	await expect(rating.getByRole('button', { name: 'Must' })).toHaveAttribute('aria-pressed', 'true');
	await page.getByRole('button', { name: '4 stars' }).click();
	await expect.poll(async () => (await api(page, 'GET', '/me/ratings')).ratings.map((r: any) => [r.triage, r.stars])).toEqual([['must', 4]]);
});

// Docver sxsw-web, changes/getting-around.md: T-56.
test('it closes from wherever one is, stays closed, and home is one tap away', async ({ page }) => {
	const card = await kite(page);
	await deeper(page);
	const close = page.getByRole('link', { name: 'Close' });
	const down = () => page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	await down();
	await page.waitForTimeout(300);
	expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100);
	const x = (await close.boundingBox())!;
	expect(x.y).toBeGreaterThanOrEqual(0);
	const video = (await page.locator('iframe').boundingBox())!;
	expect(video.y).toBeGreaterThanOrEqual(x.y + x.height); // under the band, not over it
	expect(video.y).toBeLessThan(80);
	await page.screenshot({ path: test.info().outputPath('deeper.png') });
	await close.click();
	await expect(page).toHaveURL(card);
	await expect(page.locator('.count')).toBeVisible();
	await page.goBack();
	await expect(page).not.toHaveURL(/\/act\//);

	await open(page, card);
	await deeper(page);
	await page.keyboard.press('Escape');
	await expect(page).toHaveURL(card);
	await page.getByRole('link', { name: 'Home' }).click();
	await expect(page).toHaveURL('/');
});
