// Playing on a TV paired by its code (docver sxsw-web changes/first-version.md, T-21).
import type { Page } from '@playwright/test';
import { api, crew, expect, newList, onTV, open, other, signIn, test, tvCode } from './helpers.js';

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tv = (page: Page) => page.getByRole('group', { name: 'On the TV' });

test('pair, play, choose, go on, pause, and back to the phone', async ({ page }) => {
	await onTV(false);
	const list = await newList(page);
	const { items } = await api(page, 'GET', `/me/lists/${list}`);
	const clips = async (i: number) => (await api(page, 'GET', `/artists/${items[i].id}`)).videos.map((v: { id: string; video_id: string }) => v.video_id ?? v.id);
	await open(page, `/l/${list}/1`);
	await button(page, 'Play on a TV').click();
	await expect(title(page).or(page.getByRole('heading', { name: 'Play on a TV' }))).toBeVisible();
	await page.getByLabel('Code on the TV').fill('999 999 999 999');
	await button(page, 'Pair').click();
	await expect(page.getByRole('alert')).toContainText('does not know this code');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
	await page.getByLabel('Code on the TV').fill(tvCode().replace(/(...)/g, '$1 '));
	await button(page, 'Pair').click();

	await expect(page).toHaveURL(`/l/${list}/1`);
	await expect(tv(page)).toContainText('Living room');
	await expect(tv(page).getByRole('status')).toHaveText(/Playing|Starting/);
	await expect(page.locator('iframe')).toHaveCount(0);
	const first = (await onTV()).split(' ')[0];
	expect(await clips(0)).toContain(first);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	await page.getByRole('group', { name: 'Videos' }).getByRole('button').nth(1).click();
	await expect.poll(onTV0).not.toBe(first);
	await button(page, 'Pause').click();
	await expect(tv(page).getByRole('status')).toHaveText('Paused');
	expect((await onTV()).split(' ')[1]).toBe('2');
	await button(page, 'Resume').click();
	await expect.poll(async () => (await onTV()).split(' ')[1]).toBe('1');

	const said = page.evaluate(async () => {
		const seen = new Set<string>();
		for (let i = 0; i < 40; i++) {
			seen.add(document.querySelector('.tv [role=status]')?.textContent ?? '');
			await new Promise((f) => setTimeout(f, 25));
		}
		return [...seen];
	});
	await button(page, 'Next').click();
	expect(await said).not.toContain('Something else is on'); // it is on its way
	const second = await clips(1);
	await expect.poll(async () => second.includes(await onTV0())).toBe(true);
	await expect(page.locator('iframe')).toHaveCount(0);

	await button(page, 'Play here').click();
	await expect(page.locator('iframe')).toHaveCount(1);
	await expect.poll(async () => (await onTV()).split(' ')[1]).toBe('2'); // the TV pauses

	// From now on one tap is enough.
	await button(page, 'Play on a TV').click();
	await expect(tv(page)).toContainText('Living room');
	await expect.poll(async () => (await onTV()).split(' ')[1]).toBe('1');
});
const onTV0 = async () => (await onTV()).split(' ')[0];

test('YouTube is not open on the TV; the crew shares it; only its owner forgets it', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await crew(page, ben);
	await api(page, 'POST', '/me/tvs', { code: tvCode(), name: 'Den' });
	await onTV(true);
	const list = await newList(ben);
	await open(ben, `/l/${list}/1`);
	await button(ben, 'Play on a TV').click();
	await expect(tv(ben).getByRole('alert')).toContainText('open YouTube on the TV, then try again');
	await expect(tv(ben).getByRole('link', { name: 'Open in YouTube' })).toBeVisible();
	await onTV(false);
	await button(ben, 'Try again').click();
	await expect(tv(ben).getByRole('status')).toHaveText(/Playing|Starting/);

	await tv(ben).getByRole('button', { name: 'TVs' }).click();
	const row = (p: Page) => p.getByRole('list', { name: 'TVs' }).getByRole('listitem');
	await expect(row(ben)).toContainText('Den · from your crew');
	await expect(button(ben, 'Forget…')).toHaveCount(0);
	await open(page, '/tv');
	await button(page, 'Forget…').click();
	await button(page, 'Forget it').click();
	await expect(row(page)).toHaveCount(0);
	await ben.context().close();
});

test('back to the phone while the TV still starts: it stops; TVs leads back to the card in sight', async ({ page }) => {
	await onTV(false);
	const list = await newList(page);
	await api(page, 'POST', '/me/tvs', { code: tvCode(), name: 'Den' });
	await open(page, `/l/${list}/1`);
	let started = false;
	await page.route('**/me/tvs/*/play', async (r) => {
		const answer = await r.fetch();
		started = true;
		await new Promise((f) => setTimeout(f, 600));
		await r.fulfill({ response: answer });
	});
	await button(page, 'Play on a TV').click();
	await expect.poll(() => started).toBe(true);
	await button(page, 'Play here').click();
	expect((await onTV()).split(' ')[1]).toBe('1');
	await expect.poll(async () => (await onTV()).split(' ')[1]).toBe('2');

	await button(page, 'Play on a TV').click();
	await button(page, 'Next').click();
	await button(page, 'TVs').click();
	await expect(page).toHaveURL(/\/tv\?/);
	await page.getByRole('link', { name: 'Back' }).click();
	await expect(page).toHaveURL(`/l/${list}/2`);
});
