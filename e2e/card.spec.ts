// T-6 to T-10 and T-13 of docver sxsw-web qa/test-plan: one at a time.
import type { Page } from '@playwright/test';
import { api, expect, newList, noYouTube, open, signIn, test } from './helpers.js';

const count = (page: Page) => page.locator('.count');
const name = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
const bar = (page: Page) => page.getByRole('group', { name: 'Rating' });
const press = (page: Page, label: 'Must' | 'Maybe' | 'Skip') => bar(page).getByRole('button', { name: label });
const music = { year: 2027, mode: 'music', filter: {} };

async function cards(page: Page, body: object, n = 1) {
	const id = await newList(page, body);
	await open(page, `/l/${id}/${n}`);
	return id;
}

async function swipe(page: Page, dx: number) {
	const cdp = await page.context().newCDPSession(page);
	const y = 640;
	const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0) =>
		cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
	const x0 = dx < 0 ? 330 : 60;
	await send('touchStart', x0);
	for (let i = 1; i <= 6; i++) await send('touchMove', x0 + (dx * i) / 6);
	await send('touchEnd');
}

test('swipe, buttons and arrow keys each move one; the ends stop', async ({ page }) => {
	await cards(page, { year: 2027, mode: 'music', filter: { genre: 'Rock' } });
	await expect(count(page)).toHaveText('1 / 3');
	await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();
	await page.keyboard.press('ArrowLeft');
	await swipe(page, 200);
	await expect(count(page)).toHaveText('1 / 3');

	await swipe(page, -200);
	await expect(count(page)).toHaveText('2 / 3');
	await expect(name(page)).toHaveText('Broken Lanterns');
	await expect(page).toHaveURL(/\/2$/);
	await page.getByRole('button', { name: 'Next' }).click();
	await expect(name(page)).toHaveText('Cobalt Choir');
	await expect(page.getByRole('button', { name: 'Next' })).toBeHidden();
	await expect(page.getByRole('link', { name: 'Done' })).toHaveAttribute('href', /^\/l\/\d+$/);
	await swipe(page, -200);
	await page.keyboard.press('ArrowRight');
	await expect(count(page)).toHaveText('3 / 3');
	await page.keyboard.press('ArrowLeft');
	await expect(count(page)).toHaveText('2 / 3');
	await swipe(page, 200);
	await expect(count(page)).toHaveText('1 / 3');

	// Back is the list, not every card; it kept the place.
	await page.keyboard.press('ArrowRight');
	await page.waitForLoadState('networkidle');
	await page.getByRole('link', { name: 'Back to the list' }).click();
	await expect(page.getByRole('link', { name: 'Continue at 2 of 3' })).toBeVisible();
});

test('an act with videos: tabs in order, the first plays, facts per source', async ({ page }) => {
	const embeds: string[] = [];
	page.on('request', (r) => r.url().includes('youtube-nocookie') && embeds.push(new URL(r.url()).pathname));
	await cards(page, music);
	await expect(name(page)).toHaveText('Amber Transit');
	const tabs = page.getByRole('group', { name: 'Videos' }).getByRole('button');
	await expect(tabs).toHaveText(['SXSW', 'Popular', 'Popular 2', 'Live']);
	await expect(tabs.first()).toHaveAttribute('aria-pressed', 'true');
	const frame = page.locator('iframe');
	await expect(frame).toHaveAttribute('src', /^https:\/\/www\.youtube-nocookie\.com\/embed\/sxswAAAAAAA\?autoplay=1&mute=1&playsinline=1/);
	await tabs.nth(3).click();
	await expect(frame).toHaveAttribute('src', /embed\/liveAAAAAAA/);

	const main = page.getByRole('main');
	await expect(main).toContainText('Post-Punk · Cork · Ireland');
	await expect(main).toContainText(/Last\.fm\s*190,000 listeners · 2,900,000 plays/);
	await expect(main).toContainText(/Deezer\s*4,321 fans/);
	await expect(main).toContainText('Sat 13 March · Hall B');
	await expect(main).toContainText('Night Buses (2026)');
	await expect(page.getByRole('list', { name: 'Tags' }).getByRole('listitem')).toHaveText(['post-punk', 'noisy', 'irish']);

	// The next card's data is there already, its video is not.
	expect(embeds).toEqual(['/embed/sxswAAAAAAA', '/embed/liveAAAAAAA']);
	// A similar act in this list opens its card.
	await main.getByRole('button', { name: 'Broken Lanterns' }).click();
	await expect(name(page)).toHaveText('Broken Lanterns');
	await expect(count(page)).toHaveText('2 / 14');
	expect(embeds.at(-1)).toBe('/embed/liveBBBBBBB');
});

test('sound: on by itself, silent where that is refused, and the choice stays', async ({ page }) => {
	await cards(page, music);
	const player = () => page.frames().find((f) => f.url().includes('nocookie'))!.title();
	const on = page.getByRole('button', { name: 'Sound on' });
	const off = page.getByRole('button', { name: 'Sound off' });
	await expect(on).toBeVisible();
	await expect.poll(player).toBe('1 sound');

	await page.getByRole('button', { name: 'Popular', exact: true }).click(); // refuses
	await expect(page.getByText('Tap the video to hear it')).toBeVisible();
	await expect(off).toBeVisible();
	await expect.poll(player).toBe('1 silent'); // still playing

	await page.getByRole('button', { name: 'Live' }).click();
	await expect(on).toBeVisible();
	await on.click();
	await expect.poll(player).toBe('1 silent');
	await page.keyboard.press('ArrowRight');
	await expect(count(page)).toHaveText('2 / 14');
	await expect.poll(player).toBe('1 silent');
	await expect(off).toBeVisible();
	await off.click();
	await expect.poll(player).toBe('1 sound');
});

test('a video YouTube will not play here: the next one, and at the last a way to YouTube', async ({ page }) => {
	await cards(page, music);
	const player = () => page.frames().find((f) => f.url().includes('nocookie'))!;
	const refuse = () => player().evaluate(`parent.postMessage(JSON.stringify({ event: 'onError', info: 150 }), '*')`);
	const tabs = page.getByRole('group', { name: 'Videos' }).getByRole('button');
	const says = page.getByText("YouTube doesn't play this one here");
	await expect.poll(() => player().title()).toBe('1 sound');
	await refuse();
	await expect(tabs.nth(1)).toHaveAttribute('aria-pressed', 'true');
	await expect(says).toBeHidden();
	await tabs.nth(3).click();
	await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/liveAAAAAAA/);
	await expect.poll(() => player().title()).toBe('1 sound');
	await refuse();
	await expect(says).toBeVisible();
	await expect(page.getByRole('link', { name: 'Open in YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=liveAAAAAAA');
	await tabs.nth(1).click();
	await expect(says).toBeHidden();
});

test('a video YouTube stops: the card says so, and offers a way on from there', async ({ page }) => {
	await cards(page, music);
	const player = () => page.frames().find((f) => f.url().includes('nocookie'))!;
	const says = page.getByText('YouTube stopped this video');
	await expect.poll(() => player().title()).toBe('1 sound');
	await player().evaluate('currentTime = 53.4; tell()');

	// Passing through "not started" is not stopping.
	await player().evaluate('state = -1; currentTime = 0; tell(); state = 1; tell()');
	await page.waitForTimeout(1800);
	await expect(says).toBeHidden();

	// It repeats itself, and has forgotten the time.
	await player().evaluate('state = -1; tell(); setInterval(tell, 300)');
	await expect(says).toBeVisible();
	const link = page.getByRole('link', { name: 'Open in YouTube' });
	await expect(link).toHaveAttribute('href', 'https://www.youtube.com/watch?v=sxswAAAAAAA&t=53s');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
	await page.screenshot({ path: test.info().outputPath('stopped.png') });

	await page.getByRole('button', { name: 'Play again' }).click();
	await expect(page.locator('iframe')).toHaveAttribute('src', /sxswAAAAAAA\?.*&start=53$/);
	await expect(says).toBeHidden();
	await expect.poll(() => player().title()).toBe('1 sound');

	// The next video starts at its beginning, without the notice.
	await player().evaluate('state = -1; tell()');
	await expect(says).toBeVisible();
	await page.getByRole('button', { name: 'Live' }).click();
	await expect(says).toBeHidden();
	await expect(page.locator('iframe')).not.toHaveAttribute('src', /start=/);
});

test('a similar act outside the list opens its card, and Back is the card that named it', async ({ page }) => {
	await cards(page, { year: 2027, mode: 'music', filter: { genre: 'Rock' } });
	const from = page.url();
	await page.getByRole('main').getByRole('link', { name: 'Echo Pharmacy' }).click();
	await expect(name(page)).toHaveText('Echo Pharmacy');
	await expect(page.getByRole('button', { name: /^(Next|Previous|Start a list)/ })).toHaveCount(0);
	await page.getByRole('button', { name: 'Maybe' }).click();
	await page.getByRole('contentinfo').getByRole('link', { name: 'Back' }).click();
	await expect(name(page)).toHaveText('Amber Transit');
	expect(page.url()).toBe(from);
});

test('an act with nothing known, and a very long name', async ({ page }) => {
	await cards(page, music, 6);
	await expect(name(page)).toHaveText('Feral Postcards');
	await expect(page.locator('iframe')).toHaveCount(0);
	await expect(page.locator('.scene')).toBeVisible(); // the armadillo and the otter instead
	await open(page, page.url().replace(/6$/, '14'));
	await expect(name(page)).toContainText('Nine Quiet Engines');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('film and speaker cards', async ({ page }) => {
	await cards(page, { year: 2027, mode: 'films', filter: {} });
	await expect(name(page)).toHaveText('Paper Moons');
	await expect(page.getByRole('main')).toContainText(/Directed by\s*R\. Example/);
	await expect(page.getByRole('main')).toContainText('World Premiere');
	await cards(page, { year: 2027, mode: 'speakers', filter: {} });
	await expect(name(page)).toHaveText('Gail Robot');
	await expect(page.getByRole('main')).toContainText('Hands that help · Keynote');
	await expect(page.getByRole('main')).toContainText('A second book (2028)');
	await press(page, 'Skip').click();
	await expect(name(page)).toHaveText('Hugo Panel');
});

test('rate with stars and a note, change it, clear it; nobody else sees it', async ({ page, browser }) => {
	const id = await cards(page, music);
	const { items } = await api(page, 'GET', `/me/lists/${id}`);
	const mine = async () => (await api(page, 'GET', '/me/ratings')).ratings.map((r: any) => [r.triage, r.stars, r.note]);

	await page.getByRole('button', { name: 'Note', exact: true }).click();
	await press(page, 'Must').click();
	await page.getByRole('button', { name: '4 stars' }).click();
	await page.getByRole('textbox', { name: 'Note' }).fill('Front row');
	await expect.poll(mine).toEqual([['must', 4, 'Front row']]);
	await expect(count(page)).toHaveText('1 / 14'); // open: it doesn't move on

	// Another device has it; another person does not.
	const other = await browser.newContext({ baseURL: process.env.BASE_URL });
	await noYouTube(other);
	const phone = await other.newPage();
	await signIn(phone, 'Ann', `/l/${id}/1`);
	await expect(press(phone, 'Must')).toHaveAttribute('aria-pressed', 'true');
	await other.clearCookies();
	await signIn(phone, 'Ben');
	expect((await api(phone, 'GET', '/items?year=2027&mode=music')).items.find((x: any) => x.id === items[0].id).rating).toBeNull();
	await other.close();

	await press(page, 'Maybe').click();
	await expect.poll(mine).toEqual([['maybe', 4, 'Front row']]);
	await page.getByRole('button', { name: 'Clear' }).click();
	await expect.poll(mine).toEqual([]);
	await expect(press(page, 'Maybe')).toHaveAttribute('aria-pressed', 'false');
	await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('');
});

// Docver sxsw-web, changes/rating-in-reach.md: T-53 and T-55.
test('stars without must, maybe or skip: kept, not counted as rated, and gone with the last of them', async ({ page }) => {
	const id = await cards(page, music);
	const mine = async () => (await api(page, 'GET', '/me/ratings')).ratings.map((r: any) => [r.name, r.triage, r.stars]);
	const star = (n: number) => page.getByRole('button', { name: `${n} stars` });
	await star(3).click();
	await expect.poll(mine).toEqual([['Amber Transit', null, 3]]);
	await page.waitForTimeout(1500);
	await expect(count(page)).toHaveText('1 / 14'); // stars alone don't go on
	await star(3).click();
	await expect.poll(mine).toEqual([]);
	await star(4).click();
	await expect.poll(mine).toEqual([['Amber Transit', null, 4]]);
	await open(page, `/l/${id}`);
	await expect(page.getByRole('link', { name: 'Unrated 14' })).toBeVisible();

	await open(page, `/l/${id}/1`);
	await expect(star(4)).toHaveAttribute('aria-pressed', 'true');
	await press(page, 'Must').click();
	await expect(count(page)).toHaveText('2 / 14');
	// A star right after goes to the same act, and it goes on then.
	await press(page, 'Maybe').click();
	await star(5).click();
	await expect(count(page)).toHaveText('3 / 14');
	await expect.poll(mine).toEqual([['Amber Transit', 'must', 4], [expect.any(String), 'maybe', 5]]);
});

test('the video stays in sight while the text scrolls, but not on a phone on its side', async ({ page }) => {
	await cards(page, music);
	const main = page.getByRole('main');
	const top = async () => (await page.locator('iframe').boundingBox())!.y - (await main.boundingBox())!.y;
	const down = () => main.evaluate((m) => (m.scrollTo(0, m.scrollHeight), m.scrollTop));
	await expect(page.locator('iframe')).toBeVisible();
	await page.setViewportSize({ width: 390, height: 620 });
	expect(await down()).toBeGreaterThan(60);
	expect(Math.abs(await top())).toBeLessThan(2);
	await page.screenshot({ path: test.info().outputPath('scrolled.png') });
	await page.setViewportSize({ width: 844, height: 390 });
	await down();
	expect(await top()).toBeLessThan(-50);
});

test('a rating that is not saved shows an error and goes back', async ({ page }) => {
	await cards(page, music);
	await press(page, 'Maybe').click();
	await expect(count(page)).toHaveText('2 / 14');
	await page.keyboard.press('ArrowLeft');
	await page.route('**/api/v1/me/ratings/**', (r) => r.fulfill({ status: 502, body: 'down' }));
	await press(page, 'Must').click();
	await expect(page.getByRole('alert')).toContainText('Amber Transit: not saved.');
	await page.getByRole('button', { name: 'Previous' }).click();
	await expect(press(page, 'Maybe')).toHaveAttribute('aria-pressed', 'true');
	await expect(press(page, 'Must')).toHaveAttribute('aria-pressed', 'false');
});

test('a note that is not saved stays in its box, and goes with the next try', async ({ page }) => {
	await cards(page, music);
	const mine = async () => (await api(page, 'GET', '/me/ratings')).ratings.map((r: any) => [r.triage, r.note]);
	await page.getByRole('button', { name: 'Note', exact: true }).click();
	await press(page, 'Must').click();
	await expect.poll(mine).toEqual([['must', null]]);
	await page.route('**/api/v1/me/ratings/**', (r) => r.abort());
	const box = page.getByRole('textbox', { name: 'Note' });
	await box.pressSequentially('Front row');
	await expect(page.getByRole('alert')).toContainText('not saved');
	await expect(box).toHaveValue('Front row');
	await page.unroute('**/api/v1/me/ratings/**');
	await page.getByRole('button', { name: 'Note', exact: true }).click(); // closes it
	await expect.poll(mine).toEqual([['must', 'Front row']]);
	await expect(page.getByRole('alert')).toHaveCount(0);
});

test('back to the list while a rating is still on its way: the list shows it', async ({ page }) => {
	await cards(page, music);
	await page.route('**/api/v1/me/ratings/**', async (r) => (await new Promise((ok) => setTimeout(ok, 700)), r.continue()));
	await press(page, 'Must').click();
	await page.getByRole('link', { name: 'Back to the list' }).click();
	await expect(page.getByRole('link', { name: 'Must 1' })).toBeVisible();
});

test('ten in a row without scrolling; staying put can be chosen', async ({ page }) => {
	await cards(page, music);
	for (let i = 1; i <= 10; i++) {
		await expect(count(page)).toHaveText(`${i} / 14`);
		const b = press(page, (['Must', 'Maybe', 'Skip'] as const)[i % 3]);
		const box = (await b.boundingBox())!;
		expect(box.y).toBeGreaterThan(844 / 2); // in thumb reach
		expect(box.y + box.height).toBeLessThanOrEqual(844);
		expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
		await b.tap();
	}
	await expect(count(page)).toHaveText('11 / 14');
	expect(await page.evaluate(() => scrollY)).toBe(0);
	await expect.poll(async () => (await api(page, 'GET', '/me/ratings')).ratings.length).toBe(10);

	const auto = page.getByRole('button', { name: 'Move on after rating' });
	await auto.click();
	await expect(auto).toHaveAttribute('aria-pressed', 'false');
	await press(page, 'Must').click();
	await page.waitForTimeout(900);
	await expect(count(page)).toHaveText('11 / 14');
	const next = page.getByRole('button', { name: 'Next' });
	const box = (await next.boundingBox())!;
	expect(box.y).toBeGreaterThan(844 / 2); // in thumb reach too
	expect(box.height).toBeGreaterThanOrEqual(44);
	await next.tap();
	await expect(count(page)).toHaveText('12 / 14');
});

test('keys: 1 2 3, s then stars, n for the note', async ({ page }) => {
	await cards(page, music);
	await page.keyboard.press('2');
	await expect(count(page)).toHaveText('2 / 14');
	await page.keyboard.press('ArrowLeft');
	await expect(press(page, 'Maybe')).toHaveAttribute('aria-pressed', 'true');
	const [fg, bg] = await press(page, 'Maybe').evaluate((b) => [getComputedStyle(b).color, getComputedStyle(b).backgroundColor]);
	expect(fg).not.toBe(bg); // the chosen one can still be read
	await page.keyboard.press('s');
	await page.keyboard.press('5');
	await expect(page.getByRole('button', { name: '5 stars' })).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('n');
	await page.keyboard.type('12 bars');
	await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('12 bars');
	await page.keyboard.press('Escape');
	await expect.poll(async () => (await api(page, 'GET', '/me/ratings')).ratings.map((r: any) => [r.triage, r.stars, r.note])).toEqual([['maybe', 5, '12 bars']]);
	await expect(count(page)).toHaveText('1 / 14');
});

test('the way to the API leads nowhere else', async ({ page }) => {
	await signIn(page);
	for (const path of ['v1/years%2F..%2F..%2Fyears', 'v1/..%2Fyears', 'v1/.%2Fyears']) {
		const r = await page.request.get(`/api/${path}`);
		expect([r.status(), (await r.json()).error_description]).toEqual([404, 'no such route']);
	}
	expect((await page.request.get('/api/v1/years')).status()).toBe(200);
});

test('Back right after rating goes back, also when the answer takes a while', async ({ page }) => {
	const id = await cards(page, music);
	await page.route(/__data\.json/, async (r) => {
		await new Promise((done) => setTimeout(done, 1500)); // longer than going on by itself waits
		await r.continue().catch(() => {});
	});
	await press(page, 'Must').click();
	await page.getByRole('banner').getByRole('link', { name: 'Back' }).click();
	await page.waitForTimeout(2500);
	await expect(page).toHaveURL(`/l/${id}`);
	await expect(page.getByRole('list', { name: 'Items' })).toBeVisible();
});

// Docver sxsw-web, changes/play-through.md: T-57.
const ends = (page: Page) => page.frames().find((f) => f.url().includes('nocookie'))!.evaluate('state = 0; tell()');
const plays = (page: Page) => expect.poll(() => page.frames().find((f) => f.url().includes('nocookie'))?.title()).toMatch(/^1 /);
const through = (page: Page) => page.getByRole('button', { name: 'Move on when the video ends' });

test('playing through: on when the video ends, without a rating', async ({ page }) => {
	await cards(page, { year: 2027, mode: 'music', filter: { genre: 'Rock' } });
	await plays(page);
	await expect(through(page)).toHaveAttribute('aria-pressed', 'false');
	await ends(page);
	await page.waitForTimeout(3600);
	await expect(count(page)).toHaveText('1 / 3'); // off: it stays

	await through(page).click(); // over already: it goes on now
	await expect(page.getByText('Next: Broken Lanterns')).toBeVisible();
	await page.screenshot({ path: `${process.env.SHOTS ?? test.info().outputDir}/next.png` });
	await expect(count(page)).toHaveText('2 / 3', { timeout: 4500 });
	expect((await api(page, 'GET', '/me/ratings')).ratings).toEqual([]);

	await page.reload();
	await page.waitForLoadState('networkidle');
	await expect(through(page)).toHaveAttribute('aria-pressed', 'true'); // kept
});

test('playing through: Stay and an open note keep the card', async ({ page }) => {
	await cards(page, { year: 2027, mode: 'music', filter: { genre: 'Rock' } }, 2);
	await plays(page);
	await through(page).click();
	await ends(page);
	await page.getByRole('button', { name: 'Stay' }).click();
	await page.waitForTimeout(3600);
	await expect(count(page)).toHaveText('2 / 3');

	await page.reload();
	await page.waitForLoadState('networkidle');
	await plays(page);
	await ends(page);
	await page.getByRole('button', { name: 'Note', exact: true }).click();
	await page.waitForTimeout(3600);
	await expect(count(page)).toHaveText('2 / 3');
	await page.getByRole('button', { name: 'Note', exact: true }).click();
	await expect(count(page)).toHaveText('3 / 3', { timeout: 4500 });
});

test('playing through: an act without a clip is left after a while, a clip played again is not', async ({ page }) => {
	await page.clock.install();
	await cards(page, { year: 2027, mode: 'music', filter: { genre: 'Rock' } });
	await plays(page);
	await through(page).click();
	await ends(page);
	await expect(page.getByText('Next: Broken Lanterns')).toBeVisible();
	await page.frames().find((f) => f.url().includes('nocookie'))!.evaluate('state = 1; tell()');
	await expect(page.getByText('Next: Broken Lanterns')).toBeHidden();
	await page.clock.runFor(5000);
	await expect(count(page)).toHaveText('1 / 3');

	await cards(page, music, 3);
	await expect(name(page)).toHaveText('Cobalt Choir');
	await expect(page.locator('iframe')).toHaveCount(0);
	await expect(page.getByRole('status').filter({ hasText: 'Next: ' })).toBeVisible(); // still on
	await page.clock.runFor(12000);
	await expect(count(page)).toHaveText('3 / 14');
	await page.clock.runFor(4000);
	await expect(count(page)).toHaveText('4 / 14');

	await cards(page, { year: 2027, mode: 'films', filter: {} });
	await expect(page.getByRole('button', { name: 'Move on after rating' })).toBeVisible();
	await expect(through(page)).toHaveCount(0);
});

// Docver sxsw-web, changes/way-icons.md: T-58.
test('back and home: with their words on a computer, icons alone on a phone', async ({ page }) => {
	await cards(page, music);
	const back = page.getByRole('link', { name: 'Back to the list' });
	const home = page.getByRole('link', { name: 'Home' });
	for (const [width, height, words] of [[390, 844, false], [844, 390, false], [1280, 800, true]] as const) {
		await page.setViewportSize({ width, height });
		await expect(back.getByText('Back')).toBeVisible({ visible: words });
		await expect(home.getByText('Home')).toBeVisible({ visible: words });
		for (const b of [back, home]) {
			const box = (await b.boundingBox())!;
			expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
			if (!words) expect(box.width).toBeLessThan(50);
		}
	}
});

// Docver sxsw-web, changes/rating-in-reach.md: T-60.
test('on a narrow phone the star line has room for all of it, and the clips for theirs', async ({ page }) => {
	await page.setViewportSize({ width: 360, height: 740 });
	await cards(page, music);
	await page.getByRole('button', { name: 'Move on after rating' }).click(); // off: the card stays
	await page.getByRole('button', { name: '4 stars' }).click();
	const line = ['1 star', '5 stars', 'Clear', 'Move on after rating', 'Note'];
	let right = 0;
	let y = 0;
	for (const n of line) {
		const box = (await page.getByRole('button', { name: n, exact: true }).boundingBox())!;
		expect(box.x, n).toBeGreaterThanOrEqual(right - 0.5); // none over another
		right = box.x + box.width;
		const middle = box.y + box.height / 2;
		if (y) expect(Math.abs(middle - y), n).toBeLessThan(3); // on one line
		y = middle;
	}
	expect(right).toBeLessThanOrEqual(360);
	expect((await page.getByRole('group', { name: 'Videos' }).boundingBox())!.width).toBeGreaterThan(160);
	await page.screenshot({ path: `${process.env.SHOTS ?? test.info().outputDir}/a.png` });
	await cards(page, { year: 2027, mode: 'films', filter: {} });
	await expect(page.getByRole('button', { name: 'Move on after rating' })).toBeVisible();
	await page.screenshot({ path: `${process.env.SHOTS ?? test.info().outputDir}/b.png` });
});
