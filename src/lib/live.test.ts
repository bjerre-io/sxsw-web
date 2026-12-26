import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Live } from './live.js';

class Socket {
	static all: Socket[] = [];
	sent: string[] = [];
	closed = false;
	onopen?: () => void;
	onclose?: () => void;
	onmessage?: (e: { data: string }) => void;
	constructor(public url: string) {
		Socket.all.push(this);
	}
	send = (m: string) => this.sent.push(m);
	close = () => (this.closed = true);
}
const last = () => Socket.all.at(-1)!;
const heard = vi.fn();
const turned = vi.fn();
const here = vi.fn();
let live: Live;

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(Math, 'random').mockReturnValue(0.5); // waits of exactly 1, 2, 4 … seconds
	Socket.all = [];
	heard.mockClear();
	turned.mockClear();
	vi.stubGlobal('WebSocket', Socket);
	vi.stubGlobal('location', { origin: 'https://app.example' });
	live = new Live(heard, turned, here);
	live.start();
});
afterEach(() => {
	live.stop();
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

test('it says when it is up and what changed, and minds nothing else', () => {
	expect(last().url).toBe('wss://app.example/live');
	expect(live.up).toBe(false);
	last().onopen!();
	expect(live.up).toBe(true);
	expect(turned).toHaveBeenCalledTimes(1);
	last().onmessage!({ data: '{"changed":"session"}' });
	last().onmessage!({ data: 'pong' });
	last().onmessage!({ data: 'what?' });
	last().onmessage!({ data: '{"here":["Ann"]}' });
	expect(heard.mock.calls).toEqual([['session']]);
	expect(here.mock.calls).toEqual([[['Ann']]]);
});

test('no answer to a ping: it is down, and connected again', () => {
	last().onopen!();
	vi.advanceTimersByTime(25_000);
	expect(last().sent).toEqual(['ping']);
	last().onmessage!({ data: 'pong' });
	vi.advanceTimersByTime(34_000);
	expect(last().sent).toHaveLength(2);
	expect(live.up).toBe(true);
	vi.advanceTimersByTime(1_000);
	expect(live.up).toBe(false);
	expect(last().closed).toBe(true);
	expect(turned).toHaveBeenCalledTimes(2);
	vi.advanceTimersByTime(1_000);
	expect(Socket.all).toHaveLength(2);
});

test('longer and longer between attempts, up to half a minute; also when nothing answers', () => {
	const waits: number[] = [];
	for (let i = 0; i < 7; i++) {
		const n = Socket.all.length;
		if (i === 6) vi.advanceTimersByTime(10_000); // it neither opens nor closes
		else last().onclose!();
		let ms = 0;
		while (Socket.all.length === n) (vi.advanceTimersByTime(1000), (ms += 1000));
		waits.push(ms / 1000);
	}
	expect(waits).toEqual([1, 2, 4, 8, 16, 30, 30]);
	expect(turned).not.toHaveBeenCalled();
	// Opening isn't enough to start over: it may close at once again.
	last().onopen!();
	last().onmessage!({ data: 'pong' });
	last().onclose!();
	vi.advanceTimersByTime(1_000);
	expect(Socket.all).toHaveLength(9);
});

test('the room ends it: down at once, and connected again', () => {
	last().onopen!();
	last().onmessage!({ data: '{"changed":"connection"}' });
	expect(live.up).toBe(false);
	expect(last().closed).toBe(true);
	expect(heard).not.toHaveBeenCalled();
	expect(turned).toHaveBeenCalledTimes(2);
	vi.advanceTimersByTime(1_000);
	expect(Socket.all).toHaveLength(2);
});

test('stopped: closed, and it stays so', () => {
	last().onopen!();
	turned.mockClear();
	live.stop();
	expect(last().closed).toBe(true);
	last().onclose!();
	vi.advanceTimersByTime(120_000);
	expect(Socket.all).toHaveLength(1);
	expect(turned).not.toHaveBeenCalled();
	live.start();
	expect(Socket.all).toHaveLength(2);
});
