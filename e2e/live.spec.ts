// The crew's room (docver sxsw-web changes/live.md, T-41 to T-43). Connected phones ask every
// 30 seconds only, so what is seen within a few seconds came by way of it.
import type { Page, WebSocketRoute } from '@playwright/test';
import { api, crew, expect, newList, onTV, open, other, signIn, test, tvCode } from './helpers.js';

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const line = (page: Page) => page.getByRole('status', { name: 'Now playing' });
const strip = (page: Page) => page.getByRole('status', { name: 'Listen together' });
const SOON = { timeout: 3000 };
const base = process.env.BASE_URL!;

test.describe.configure({ timeout: 60_000 });

/** What the page hears, and how often it asks for the session. */
function listen(page: Page) {
	const at = { heard: [] as string[], asked: 0, open: 0 };
	page.on('websocket', (ws) => {
		if (!ws.url().endsWith('/live')) return;
		at.open++;
		ws.on('close', () => at.open--);
		ws.on('framereceived', (f) => void (String(f.payload).startsWith('{"here"') || at.heard.push(String(f.payload))));
	});
	page.on('request', (r) => r.method() === 'GET' && r.url().endsWith('/me/crew/session') && at.asked++);
	return at;
}

/** Ann leads through a list and Ben follows. */
async function two(page: Page, ben: Page) {
	await crew(page, ben);
	const list = await newList(page);
	await open(page, `/l/${list}/1`);
	const { items } = await api(page, 'GET', `/me/lists/${list}`);
	await button(page, 'Listen together').click();
	await expect(line(page)).toContainText('You lead');
	await open(ben, '/follow');
	await expect(title(ben)).toHaveText(items[0].name);
	return items.map((x: { name: string }) => x.name) as string[];
}

test('connected, a move and a rating are there at once, and phones ask seldom', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	const [ann, b] = [listen(page), listen(ben)];
	const names = await two(page, ben);
	await expect.poll(() => [ann.open, b.open]).toEqual([1, 1]);
	await ben.waitForTimeout(2500); // the asking from before it was connected is over
	const before = b.asked;
	await ben.waitForTimeout(5000);
	expect(b.asked).toBe(before);

	await button(page, 'Next').click();
	await expect(title(ben)).toHaveText(names[1], SOON);
	await ben.getByRole('group', { name: 'Rating' }).getByRole('button', { name: 'Must' }).click();
	await expect(line(page)).toContainText('1 of 2 have rated', SOON);
	await button(page, 'End').click();
	await expect(strip(ben)).toContainText('It has ended', SOON);
	// Only that something changed: no act and no rating.
	expect(new Set([...ann.heard, ...b.heard])).toEqual(new Set(['{"changed":"session"}']));

	// Out of sight it isn't connected.
	const sight = (hidden: boolean) =>
		ben.evaluate((hidden) => {
			Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
			document.dispatchEvent(new Event('visibilitychange'));
		}, hidden);
	await sight(true);
	await expect.poll(() => b.open).toBe(0);
	await sight(false);
	await expect.poll(() => b.open).toBe(1);
	await ben.context().close();
});

test('on a TV: who follows goes on or pauses, and the others see it at once', async ({ page, browser }) => {
	await onTV(false);
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await api(page, 'POST', '/me/tvs', { code: tvCode(), name: 'Den' });
	const ann = listen(page);
	const names = await two(page, ben);
	await button(page, 'Play on a TV').click();
	const says = (p: Page) => p.getByRole('group', { name: 'On the TV' }).getByRole('status');
	await expect(says(ben)).toHaveText('Playing');
	await button(ben, 'Pause').click();
	await expect.poll(() => ann.heard).toContain('{"changed":"tv"}');
	await expect(says(page)).toHaveText('Paused', SOON);
	await button(ben, 'Next').click();
	await expect(title(page)).toHaveText(names[1], SOON);
	await ben.context().close();
});

test('the room is away, comes, and is cut off: who follows comes along all the time', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	let away = true;
	const through: WebSocketRoute[] = [];
	await ben.context().routeWebSocket(/\/live$/, (ws) => {
		if (away) return void ws.close();
		ws.connectToServer();
		through.push(ws);
	});
	const names = await two(page, ben);
	await button(page, 'Next').click();
	await expect(title(ben)).toHaveText(names[1]);
	expect(through).toHaveLength(0);

	away = false;
	await expect.poll(() => through.length, { timeout: 20_000 }).toBe(1);
	away = true;
	await through[0].close();
	await button(page, 'Previous').click();
	await expect(title(ben)).toHaveText(names[0]);
	away = false;
	await expect.poll(() => through.length, { timeout: 20_000 }).toBe(2);
	await ben.context().close();
});

test('who may connect, and who hears nothing', async ({ page, browser }) => {
	await signIn(page);
	const [ben, kim] = [await other(browser, 'Ben'), await other(browser, 'Kim')];
	/** Connects as the page's person, from any site: what it heard, or null when refused. */
	const connect = async (p: Page | null, origin = base) => {
		const cookies = p ? await p.context().cookies(base) : [];
		const headers = { origin, cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') };
		const heard: string[] = [];
		const here: string[] = [];
		// Node's WebSocket takes headers, which a browser's doesn't.
		const ws = new (WebSocket as any)(base.replace(/^http/, 'ws') + '/live', { headers }) as WebSocket;
		ws.onmessage = (e) => (String(e.data).startsWith('{"here"') ? here : heard).push(String(e.data));
		const ok = await new Promise((done) => ((ws.onopen = () => done(true)), (ws.onerror = () => done(false))));
		return ok ? { ws, heard, here } : null;
	};
	expect(await connect(null)).toBeNull();
	expect(await connect(page)).toBeNull(); // no crew yet
	await crew(page, ben);
	expect(await connect(page, 'https://elsewhere.example')).toBeNull();
	await api(kim, 'POST', '/me/crew', { name: 'Other', as: 'Kim' });
	const [a, b, k] = [(await connect(page))!, (await connect(ben))!, (await connect(kim))!];

	await expect.poll(() => a.here.at(-1)).toBe('{"here":["Ann","Ben"]}');
	await expect.poll(() => k.here).toEqual(['{"here":["Kim"]}']);
	const { items } = await api(page, 'GET', '/items?year=2027&mode=music');
	const rate = () => api(page, 'PUT', `/me/ratings/artist/${items[0].id}`, { triage: 'must', stars: null, note: null });
	await rate();
	await expect.poll(() => [a.heard.length, b.heard.length]).toEqual([1, 1]);
	expect(b.heard).toEqual(['{"changed":"session"}']);
	expect(k.heard).toEqual([]);

	// Who leaves is disconnected at once, and can't come back.
	await api(ben, 'DELETE', '/me/crew');
	await expect.poll(() => b.heard.at(-1)).toBe('{"changed":"connection"}');
	expect(await connect(ben)).toBeNull();
	await expect.poll(() => a.heard.length).toBe(2);
	await expect.poll(() => a.here.at(-1)).toBe('{"here":["Ann"]}');
	await rate();
	await expect.poll(() => a.heard.length).toBe(3);
	expect(b.heard).toHaveLength(2);
	await expect.poll(() => b.ws.readyState, { timeout: 15_000 }).toBe(3);
	expect(k.heard).toEqual([]);
	for (const x of [a, k]) x.ws.close();
	await ben.context().close();
	await kim.context().close();
});

test('who is here: each once, also with two phones, and gone when both are', async ({ page, browser }) => {
	await signIn(page);
	const ben = await other(browser, 'Ben');
	await two(page, ben);
	await expect(line(page)).toContainText('Here: Ann, Ben');
	await expect(strip(ben)).toContainText('Here: Ann, Ben');
	const second = await ben.context().newPage();
	await open(second, '/follow');
	await expect(strip(second)).toContainText('Here: Ann, Ben');
	await expect(line(page)).toContainText(/Here: Ann, Ben End$/);
	await second.close();
	await page.waitForTimeout(3500); // as long as it waits before somebody is gone
	await expect(line(page)).toContainText('Here: Ann, Ben');
	await ben.close();
	await expect(line(page)).toContainText(/Here: Ann End$/, { timeout: 8000 });
	await ben.context().close();
});
