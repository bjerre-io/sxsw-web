// T-45 of docver sxsw-web qa/test-plan: inviting somebody by mail address.
import { api, expect, noYouTube, open, other, signIn, test } from './helpers.js';

const n = () => test.info().parallelIndex;

test('invite an address: only its person is asked, and joins', async ({ page, browser }) => {
	await signIn(page);
	await api(page, 'POST', '/me/crew', { name: 'Us', as: 'Ann' });
	await open(page, '/crew');
	const box = page.getByLabel('Their mail address');
	await box.fill(`BEN${n()}@example.com`);
	await page.getByRole('button', { name: 'Invite', exact: true }).click();
	await expect(page.getByRole('status')).toContainText(`ben${n()}@example.com is asked when they open this app`);
	const list = page.getByRole('list', { name: 'Open invites' });
	await expect(list.getByRole('listitem')).toHaveText([new RegExp(`ben${n()}@example\\.com until \\d+ \\w+`)]);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

	// Kim has another address: nothing on the home page, and nothing at the invite's address.
	const { invites } = await api(page, 'GET', '/me/crew/invites');
	const kim = await other(browser, 'Kim');
	await expect(kim.getByRole('heading', { level: 1, name: 'SXSW' })).toBeVisible();
	await expect(kim.getByRole('region', { name: 'Invitations' })).toBeHidden();
	await open(kim, `/join?invite=${invites[0].id}`);
	await expect(kim.getByText('There is no invitation for the address you signed in with')).toBeVisible();
	await expect(kim.getByRole('button', { name: 'Join' })).toBeHidden();
	await kim.context().close();

	// Ben is asked at once, looks, and joins.
	const ben = await other(browser, 'Ben');
	const asked = ben.getByRole('region', { name: 'Invitations' });
	await expect(asked).toContainText('Ann invites you to Us');
	await asked.getByRole('link', { name: 'See' }).click();
	await expect(ben.getByText('What you share')).toBeVisible();
	await ben.getByRole('button', { name: 'Join' }).click();
	await expect(ben.getByRole('list', { name: 'Members' }).getByRole('listitem')).toHaveText(['Ann', 'Ben · you']);
	await expect(ben.getByRole('region', { name: 'Invitations' })).toBeHidden();
	await open(page, '/crew');
	await expect(page.getByRole('list', { name: 'Open invites' })).toBeHidden();
	await ben.context().close();
});

test('an invitation: signed out, in a crew already, no thanks, withdrawn', async ({ page, browser }) => {
	await signIn(page);
	await api(page, 'POST', '/me/crew', { name: 'Us', as: 'Ann' });
	const invite = () => api(page, 'POST', '/me/crew/invites', { email: `ben${n()}@example.com` });
	const { id } = await invite();

	// Signed out, as from a mail: by way of signing in.
	const context = await browser.newContext();
	await noYouTube(context);
	const ben = await context.newPage();
	await open(ben, `/join?invite=${id}`);
	await ben.getByRole('link', { name: 'Sign in' }).click();
	await ben.getByRole('link', { name: `Ben ${n()}` }).click();
	await expect(ben.getByText('Ann invites you to Us')).toBeVisible();

	// In a crew of their own: told, not refused.
	await api(ben, 'POST', '/me/crew', { name: 'Mine', as: 'Ben' });
	await open(ben, '/join');
	await expect(ben.getByText('You are in Mine, and can be in one crew only')).toBeVisible();
	await expect(ben.getByRole('button', { name: 'Join' })).toBeHidden();
	await api(ben, 'DELETE', '/me/crew');

	// No thanks: gone for both.
	await open(ben, '/crew');
	await ben.getByRole('region', { name: 'Invitations' }).getByRole('button', { name: 'No thanks' }).click();
	await expect(ben.getByRole('region', { name: 'Invitations' })).toBeHidden();
	expect((await api(page, 'GET', '/me/crew/invites')).invites).toEqual([]);

	// Withdrawn while Ben looks at it.
	await invite();
	await open(ben, '/join');
	await expect(ben.getByText('Ann invites you to Us')).toBeVisible();
	await open(page, '/crew');
	await page.getByRole('button', { name: `Withdraw ben${n()}@example.com` }).click();
	await expect(page.getByRole('list', { name: 'Open invites' })).toBeHidden();
	await ben.getByRole('button', { name: 'Join' }).click();
	await expect(ben.getByRole('alert')).toContainText('was withdrawn or has expired');
	await context.close();
});
