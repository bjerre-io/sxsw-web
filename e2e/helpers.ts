import { expect, test as base, type Page } from '@playwright/test';

const control = process.env.CONTROL!;

/** Every test starts without lists and ratings, and without YouTube: its player and
 * pictures are answered here, so the tests need no network. */
export const test = base.extend<{ fresh: void }>({
	fresh: [
		async ({ context }, use) => {
			await fetch(control + '/reset', { method: 'POST' });
			await noYouTube(context);
			await use();
		},
		{ auto: true }
	]
});
export { expect };

export async function noYouTube(context: import('@playwright/test').BrowserContext) {
	await context.route(/^https:\/\/www\.youtube-nocookie\.com\//, (r) =>
		r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title><body style="background:#222">' })
	);
	await context.route(/^https:\/\/i\.ytimg\.com\//, (r) =>
		r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/>' })
	);
}

export const announce = (name: string) =>
	fetch(`${control}/announce?name=${encodeURIComponent(name)}`, { method: 'POST' });

/** Opens a page, signing in as the person on the stand-in's page. */
export async function signIn(page: Page, person = 'Ann Example', path = '/') {
	await page.goto(path);
	await page.getByRole('link', { name: person }).click();
}
