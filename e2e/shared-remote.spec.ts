// In a session on a TV the whole crew has the remote (docver sxsw-web
// changes/shared-remote.md, T-38).
import type { Browser, Page } from '@playwright/test';
import { api, crew, expect, newList, onTV, open, other, signIn, test, tvCode } from './helpers.js';

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tv = (page: Page) => page.getByRole('group', { name: 'On the TV' });
const says = (page: Page) => tv(page).getByRole('status');
const clip = (page: Page, n: number) => page.getByRole('group', { name: 'Videos' }).getByRole('button').nth(n);
const line = (page: Page) => page.getByRole('status', { name: 'Now playing' });
const video = async () => (await onTV()).split(' ')[0];
const state = async () => (await onTV()).split(' ')[1];

// Phones that ask each other's news every few seconds, for several steps.
test.describe.configure({ timeout: 60_000 });

/** Ann leads through a list on the TV, from its first act, and Ben follows. */
async function session(page: Page, browser: Browser) {
	await onTV(false);
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	await api(page, 'POST', '/me/tvs', { code: tvCode(), name: 'Den' });
	const list = await newList(page, { year: 2027, mode: 'music', filter: {} });
	const get = async () => (await api(page, 'GET', `/me/lists/${list}`)).items as { id: number; name: string }[];
	const withClips = ['Amber Transit', 'Broken Lanterns', 'Kite Republic'];
	await api(page, 'PATCH', `/me/lists/${list}`, { remove: (await get()).filter((x) => !withClips.includes(x.name)).map((x) => x.id) });
	const items = await get();
	expect(items.map((x) => x.name)).toEqual(withClips);
	const clips: string[][] = [];
	for (const x of items) clips.push((await api(page, 'GET', `/artists/${x.id}`)).videos.map((v: { video_id: string }) => v.video_id));
	await open(page, `/l/${list}/1`);
	await button(page, 'Listen together').click();
	await expect(line(page)).toContainText('You lead');
	await open(ben, '/follow');
	await expect(ben.getByText('It plays in the room.')).toBeVisible();
	await expect(button(ben, 'Next')).toHaveCount(0);
	await button(page, 'Play on a TV').click();
	await expect(says(page)).toHaveText('Playing');
	await expect(says(ben)).toHaveText('Playing');
	await expect(tv(ben)).toContainText('Den');
	const plays = { ann: 0, ben: 0 };
	const count = (who: keyof typeof plays) => (r: { url(): string }) => void (/\/tvs\/\d+\/play$/.test(r.url()) && plays[who]++);
	page.on('request', count('ann'));
	ben.on('request', count('ben'));
	const on = (i: number) => expect.poll(async () => clips[i].includes(await video())).toBe(true);
	return { ben, list, names: items.map((x) => x.name), plays, on };
}

test('who follows pauses, chooses a clip, goes on and back; every phone shows it, and only one sends it', async ({ page, browser }) => {
	const { ben, names, plays, on } = await session(page, browser);
	await expect(ben.locator('iframe')).toHaveCount(0);
	await expect(tv(ben).getByRole('button', { name: 'TVs' })).toHaveCount(0);
	expect(await ben.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	await button(ben, 'Pause').click();
	await expect.poll(state).toBe('2');
	await expect(says(page)).toHaveText('Paused');
	await button(page, 'Resume').click();
	await expect.poll(state).toBe('1');
	await expect(says(ben)).toHaveText('Playing');

	const first = await video();
	await clip(ben, 1).click();
	await expect.poll(video).not.toBe(first);
	await expect(clip(page, 1)).toHaveAttribute('aria-pressed', 'true');
	await clip(page, 0).click();
	await expect.poll(video).toBe(first);
	await expect(clip(ben, 0)).toHaveAttribute('aria-pressed', 'true');
	expect(plays).toEqual({ ann: 1, ben: 1 });

	await expect(button(ben, 'Previous')).toBeDisabled();
	await button(ben, 'Next').click();
	await expect(title(ben)).toHaveText(names[1]);
	await on(1);
	await expect(title(page)).toHaveText(names[1]);
	await expect(page).toHaveURL(/\/2$/);
	await expect(says(page)).toHaveText('Playing');
	await button(page, 'Next').click();
	await expect(title(ben)).toHaveText(names[2]);
	await on(2);
	await expect(says(ben)).toHaveText('Playing');
	await button(ben, 'Previous').click();
	await expect(title(page)).toHaveText(names[1]);
	await on(1);
	await page.waitForTimeout(1000); // longer than a phone waits before it sends
	expect(plays).toEqual({ ann: 2, ben: 3 });
	await ben.context().close();
});

test('who follows can hear an act on their own phone, or go, and the TV plays on; on the phone of who leads it is theirs', async ({ page, browser }) => {
	const { ben } = await session(page, browser);
	// This act on one's own phone: nothing changes on the TV.
	await button(ben, 'Play here').click();
	await expect(ben.locator('iframe')).toHaveCount(1);
	expect(await state()).toBe('1');
	await button(ben, 'Play on a TV').click();
	await expect(says(ben)).toHaveText('Playing');
	await expect(ben.locator('iframe')).toHaveCount(0);

	// Who goes away leaves it playing.
	await ben.getByRole('link', { name: 'Stop following' }).click();
	await expect(line(ben)).toContainText('Ann leads');
	expect(await state()).toBe('1');

	// Back on the leader's phone it is theirs alone.
	await open(ben, '/follow');
	await expect(button(ben, 'Next')).toBeVisible();
	await button(page, 'Play here').click();
	await expect.poll(state).toBe('2');
	await expect(button(ben, 'Next')).toHaveCount(0);
	await expect(tv(ben)).toHaveCount(0);
	await expect(ben.getByText('It plays in the room.')).toBeVisible();
	await ben.context().close();
});

test('two at once go one step; the one who leads comes along, after a note, from Listen deeper and after a reload', async ({ page, browser }) => {
	const { ben, names, plays, on } = await session(page, browser);
	await Promise.all([button(page, 'Next').click(), button(ben, 'Next').click()]);
	await on(1);
	await expect(title(page)).toHaveText(names[1]);
	await expect(title(ben)).toHaveText(names[1]);
	await page.waitForTimeout(2500); // a turn of asking
	await expect(title(page)).toHaveText(names[1]);
	await expect(title(ben)).toHaveText(names[1]);

	await page.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Must' }).click();
	await button(page, 'Stars and note').click();
	await page.getByRole('textbox', { name: 'Note' }).fill('great bass');
	await button(ben, 'Next').click();
	await expect(line(page)).toContainText(names[2]);
	await expect(title(page)).toHaveText(names[1]);
	await button(page, 'Stars and note').click();
	await expect(title(page)).toHaveText(names[2]);
	await on(2);

	await page.getByRole('main').getByRole('link', { name: /Listen deeper/ }).click();
	await expect(says(page)).toHaveText('Playing');
	await button(ben, 'Previous').click();
	await on(1);
	const sent = plays.ann;
	await page.getByRole('link', { name: 'Back' }).click();
	await expect(title(page)).toHaveText(names[1]);
	await button(ben, 'Next').click();
	await expect(title(page)).toHaveText(names[2]);
	await on(2);
	await page.reload();
	await expect(says(page)).toHaveText('Playing');
	await expect(title(page)).toHaveText(names[2]);
	await page.waitForTimeout(1000);
	expect(plays.ann).toBe(sent);
	await expect(title(ben)).toHaveText(names[2]);
	expect((await api(ben, 'GET', '/me/ratings?year=2027')).ratings).toEqual([]);
	await ben.context().close();
});

test('taking over: the same TV, and the phone of the one who led is silent', async ({ page, browser }) => {
	const { ben } = await session(page, browser);
	const own = await newList(ben, { year: 2027, mode: 'music', filter: { q: 'Kite Republic' } });
	await open(ben, `/l/${own}/1`);
	const before = await video();
	await button(ben, 'Play this for all').click();
	await expect(line(ben)).toContainText('You lead');
	await expect(tv(ben)).toContainText('Den');
	await expect.poll(video).not.toBe(before);
	await expect(page.getByText('It plays in the room.')).toBeVisible();
	await expect(tv(page)).toHaveCount(0);
	await expect(page.locator('iframe')).toHaveCount(0);
	const now = await video();
	await button(page, 'Next').click(); // only their own phone
	await expect(page.locator('iframe')).toHaveCount(1);
	await line(page).getByRole('link', { name: 'Follow' }).click();
	await expect(title(page)).toHaveText('Kite Republic');
	await expect(says(page)).toHaveText('Playing');
	expect(await video()).toBe(now);
	await ben.context().close();
});

// Changes/stay-in-step.md, T-39.
const stars = (page: Page) => page.getByRole('group', { name: 'Stars and note' });
const given = async (page: Page) => (await api(page, 'GET', '/me/ratings?year=2027')).ratings.map((r: { name: string; stars: number | null; note: string | null }) => [r.name, r.stars, r.note]);
async function rateWithStars(page: Page) {
	await page.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Must' }).click();
	await button(page, 'Stars and note').click();
	await stars(page).getByRole('button').nth(3).click();
}
/** What the TV plays, asked for long enough for a phone to have told it something else. */
async function stays(page: Page, plays: () => Promise<string>) {
	const now = await plays();
	for (let i = 0; i < 10; i++) {
		await page.waitForTimeout(300);
		expect(await plays()).toBe(now);
	}
}

test('open stars hold nobody, on neither phone, and stay with their act', async ({ page, browser }) => {
	const { ben, names, plays, on } = await session(page, browser);
	await rateWithStars(ben);
	await button(page, 'Next').click();
	await expect(title(ben)).toHaveText(names[1]);
	await expect(stars(ben)).toHaveCount(0);
	await on(1);
	await stays(page, video);

	await rateWithStars(page);
	await button(ben, 'Next').click();
	await expect(title(page)).toHaveText(names[2]);
	await on(2);
	await stays(page, video);
	expect(plays).toEqual({ ann: 1, ben: 1 });
	expect(await given(ben)).toEqual([[names[0], 4, null]]);
	expect(await given(page)).toEqual([[names[1], 4, null]]);
	await ben.context().close();
});

test('who writes stays, leaves the TV alone, and goes on when they want to', async ({ page, browser }) => {
	const { ben, names, plays, on } = await session(page, browser);
	await rateWithStars(ben);
	await ben.getByRole('textbox', { name: 'Note' }).fill('great bass');
	await button(page, 'Next').click();
	await on(1);
	await expect(ben.getByRole('status', { name: 'Listen together' })).toContainText(`Now playing: ${names[1]}`);
	await expect(says(ben)).toHaveText('The crew has gone on');
	await expect(button(ben, 'Play this')).toHaveCount(0);
	await expect(clip(ben, 1)).toBeDisabled();
	await stays(page, video);
	await expect(title(ben)).toHaveText(names[0]);
	expect(plays).toEqual({ ann: 1, ben: 0 });
	await button(ben, 'Go on').click();
	await expect(title(ben)).toHaveText(names[1]);
	await expect(says(ben)).toHaveText('Playing');

	// The same for the one who leads.
	await rateWithStars(page);
	await page.getByRole('textbox', { name: 'Note' }).fill('too loud');
	await button(ben, 'Next').click();
	await on(2);
	await expect(line(page)).toContainText(`Now playing: ${names[2]}`);
	await expect(says(page)).toHaveText('The crew has gone on');
	await stays(page, video);
	await expect(title(page)).toHaveText(names[1]);
	await button(page, 'Go on').click();
	await expect(title(page)).toHaveText(names[2]);
	await expect(line(page)).toContainText('You lead');
	await expect(says(page)).toHaveText('Playing');
	expect(plays).toEqual({ ann: 1, ben: 1 });
	await expect.poll(() => given(ben)).toEqual([[names[0], 4, 'great bass']]);
	await expect.poll(() => given(page)).toEqual([[names[1], 4, 'too loud']]);
	await ben.context().close();
});

test('the tap that leaves the note is for the act it was meant for', async ({ page, browser }) => {
	const { ben, names } = await session(page, browser);
	await rateWithStars(page);
	await page.getByRole('textbox', { name: 'Note' }).fill('hm');
	await button(ben, 'Next').click();
	await expect(button(page, 'Go on')).toBeVisible();
	await page.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Maybe' }).click();
	await expect(title(page)).toHaveText(names[1]);
	const { ratings } = await api(page, 'GET', '/me/ratings?year=2027');
	expect(ratings.map((r: { name: string; triage: string; note: string }) => [r.name, r.triage, r.note])).toEqual([[names[0], 'maybe', 'hm']]);
	await ben.context().close();
});
