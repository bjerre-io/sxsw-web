import { expect, test as base, type Browser, type Page } from '@playwright/test';

const control = process.env.CONTROL!;

/** This worker's number, which its people have after their name: tests running side by
 * side don't see each other's lists and ratings. */
const who = () => test.info().parallelIndex;

/** Every test starts without lists and ratings, and without YouTube: its player and
 * pictures are answered here, so the tests need no network. */
export const test = base.extend<{ fresh: void; live: boolean }>({
	/** false: phones can't connect to the crew's room, and ask as they do without it. */
	live: [true, { option: true }],
	fresh: [
		async ({ context, live }, use) => {
			connects = live;
			await fetch(`${control}/reset?who=${who()}`, { method: 'POST' });
			await noYouTube(context);
			if (!live) await noLive(context);
			// Nothing the app writes may be what its own content security policy refuses.
			const refused: string[] = [];
			context.on('console', (m) => m.text().includes('Content Security Policy') && refused.push(m.text()));
			await use();
			expect(refused).toEqual([]);
		},
		{ auto: true }
	]
});
export { expect };
let connects = true; // of the test that runs

const noLive = (context: import('@playwright/test').BrowserContext) => context.routeWebSocket(/\/live$/, (ws) => ws.close());

/** A player that reports as YouTube's does: it plays silently, and pauses when the sound
 * of a "pop…" video is turned on, as where a browser doesn't allow that. A test can set
 * its state and time. */
const PLAYER = `<!doctype html><title>player</title><body style="background:#222"><script>
	let state = 1, muted = true, currentTime = 0;
	const tell = () => parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { playerState: state, muted, currentTime } }), '*');
	addEventListener('message', (e) => {
		const m = JSON.parse(e.data);
		if (m.func === 'unMute') { muted = false; if (location.pathname.includes('/pop')) state = 2; }
		if (m.func === 'mute') muted = true;
		if (m.func === 'playVideo') state = 1;
		document.title = state + (muted ? ' silent' : ' sound');
		tell();
	});
</script>`;

export async function noYouTube(context: import('@playwright/test').BrowserContext) {
	await context.route(/^https:\/\/www\.youtube-nocookie\.com\//, (r) =>
		r.fulfill({ contentType: 'text/html', body: PLAYER })
	);
	await context.route(/^https:\/\/i\.ytimg\.com\//, (r) =>
		r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/>' })
	);
}

/** Adds an act to 2025, the year kept for this. A genre of the test's own keeps the acts
 * of others, running at the same time, out of its lists. */
export const announce = (name: string, genre: string) =>
	fetch(`${control}/announce?${new URLSearchParams({ name, genre })}`, { method: 'POST' });

/** For so long (ms) the server can't be reached by the worker's people, as when it restarts. */
export const away = (ms: number) => fetch(`${control}/away?who=${who()}&ms=${ms}`, { method: 'POST' });

/** The worker's pretend TV: its code, and what it shows ("video state"). */
export const tvCode = () => `12345678901${who()}`;
export async function onTV(off?: boolean) {
	return (await fetch(`${control}/tv?who=${who()}${off === undefined ? '' : `&off=${off ? 1 : 0}`}`, { method: 'POST' })).text();
}

/** Opens a page, signing in as the person on the stand-in's page. */
export async function signIn(page: Page, person: 'Ann' | 'Ben' | 'Kim' | 'Lee' | 'Olga' = 'Ann', path = '/') {
	await page.goto(path);
	await page.getByRole('link', { name: `${person} ${who()}` }).click();
	await page.waitForLoadState('networkidle');
}

/** Opens a page and waits until its scripts run. */
export async function open(page: Page, path: string) {
	await page.goto(path);
	await page.waitForLoadState('networkidle');
}

/** Another person with a browser of their own, signed in. */
export async function other(browser: Browser, person: 'Ben' | 'Kim' | 'Lee', path = '/') {
	const context = await browser.newContext();
	await noYouTube(context);
	if (!connects) await noLive(context);
	const page = await context.newPage();
	await signIn(page, person, path);
	return page;
}

/** A crew "Us" of the page's person and Ben, without the pages for it. */
export async function crew(page: Page, ben: Page) {
	await api(page, 'POST', '/me/crew', { name: 'Us', as: 'Ann' });
	const { token } = await api(page, 'POST', '/me/crew/invites');
	await api(ben, 'POST', '/me/crew/join', { token, as: 'Ben' });
}

/** A call to the API from the page, as its person. */
export async function api(page: Page, method: string, path: string, body?: unknown) {
	return page.evaluate(
		async ([method, path, body]) => {
			const r = await fetch('/api/v1' + path, { method: method as string, body: body ? JSON.stringify(body) : undefined, headers: { 'content-type': 'application/json' } });
			const t = await r.text();
			return t ? JSON.parse(t) : r.status;
		},
		[method, path, body] as const
	);
}

/** Signs in and makes a list. */
export async function newList(page: Page, body: object = { year: 2027, mode: 'music', filter: { genre: 'Rock' } }) {
	if (page.url() === 'about:blank') await signIn(page);
	await page.waitForLoadState('networkidle');
	const { id } = await api(page, 'POST', '/me/lists', body);
	await open(page, `/l/${id}`);
	return id as number;
}
