// What the crew listens to together: asked for again and again while the page is in sight,
// and moved by the member who leads (docver sxsw-web changes/listen-together.md). While the
// crew's room says when something changed, it asks then, and seldom otherwise (changes/live.md).
import { ApiError, call } from './client.js';
import { Live } from './live.js';
import { remote } from './remote.svelte.js';
import type { Mode, Session } from './types.js';

const PATH = '/me/crew/session';
const PATIENCE = { timeout: 8000 }; // asked again rather than waited for
const SELDOM = 30_000; // for what the room isn't told: Claude's tools, a session that runs out
export interface Place {
	year: number;
	mode: Mode;
	id: number;
}
export const isAt = (s: Session | null | undefined, p: Place) => !!s && s.item.id === p.id && s.mode === p.mode;

export class Together {
	/** undefined: not known yet; null: none. */
	session: Session | null | undefined = $state.raw(undefined);
	/** Requests in a row that failed. */
	lost = $state(0);
	/** Where somebody else took the crew on a TV while the person leads, until their phone
	 * has come along. */
	gone: Session | null = $state.raw(null);

	/** Who of the crew has the app open, as they are called there; empty: not known. */
	here: string[] = $state.raw([]);

	#every: () => number;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#on = false;
	#turn = 0; // one more with every change: what was asked before it is not true after it
	#changing = 0; // changes under way
	#next: (Place & { take: boolean; queue?: number[] }) | null = null;
	#at = ''; // the last this phone knows of
	#sent: number[] | undefined;
	#moving: Promise<void> | null = null;
	#wake: (() => void) | undefined; // ends the wait before a move is sent again
	#first: (() => void) | undefined;
	#asks = 0;
	#latest = 0; // the last ask that has its answer: one asked before it says nothing new
	#live = new Live(
		(what) => (what === 'tv' ? remote.glance() : this.ask()),
		() => {
			if (!this.#live.up) this.#who([]);
			this.ask();
		},
		(names) => this.#who(names)
	);
	#going: ReturnType<typeof setTimeout> | undefined;

	constructor(every: () => number, session?: Session | null) {
		this.#every = every;
		this.session = session;
	}

	/** Keeps asking until the function it returns is called. first: once the server has
	 * answered, unless the person has started to lead by then. */
	watch(first?: () => void): () => void {
		this.#on = true;
		this.#first = first;
		const seen = () => {
			clearTimeout(this.#timer);
			if (document.hidden) return this.#live.stop();
			this.#live.start();
			this.ask();
		};
		document.addEventListener('visibilitychange', seen);
		if (!document.hidden) this.#live.start();
		this.ask();
		return () => {
			this.#on = false;
			this.#live.stop();
			clearTimeout(this.#going);
			this.#wake?.();
			clearTimeout(this.#timer);
			document.removeEventListener('visibilitychange', seen);
		};
	}

	/** Somebody who goes from page to page is gone for a moment only: not shown. */
	#who(names: string[]) {
		clearTimeout(this.#going);
		if (this.here.every((n) => names.includes(n))) this.here = names;
		else this.#going = setTimeout(() => (this.here = names), 3000);
	}

	/** Asks as soon as it would without the room: something failed, and is tried again when the answer comes. */
	soon() {
		clearTimeout(this.#timer);
		if (this.#on && !document.hidden) this.#timer = setTimeout(() => this.ask(), this.#every());
	}

	async ask(): Promise<void> {
		clearTimeout(this.#timer);
		const turn = this.#turn;
		const n = ++this.#asks;
		let sure = false;
		try {
			const { session } = await call<{ session: Session | null }>('GET', PATH, undefined, PATIENCE);
			if (n < this.#latest) return;
			this.#latest = n;
			this.lost = 0;
			sure = turn === this.#turn && !this.#changing;
			if (sure) {
				this.#heard(session);
				const first = this.#on ? this.#first : undefined;
				this.#first = undefined;
				first?.();
			}
		} catch {
			if (n < this.#latest) return;
			this.lost++;
		}
		clearTimeout(this.#timer); // another one may have been asked meanwhile
		if (this.#on && !document.hidden) this.#timer = setTimeout(() => this.ask(), sure && this.#live.up ? Math.max(SELDOM, this.#every()) : this.#every());
	}

	#heard(session: Session | null) {
		const at = session ? `${session.mode} ${session.item.id}` : '';
		if (!session?.you) this.gone = null;
		else if (this.#at && at !== this.#at) this.gone = session;
		this.#at = at;
		this.session = session;
	}

	async #change<T = void>(method: string, path: string, body?: unknown): Promise<T> {
		this.#turn++;
		this.#changing++;
		try {
			return await call<T>(method, path, body, PATIENCE);
		} finally {
			this.#turn++;
			this.#changing--;
		}
	}

	/** Moves the crew to an item; of quick moves only the last is sent. With take the
	 * person becomes the leader. Rejects only then: a move that doesn't arrive is sent again.
	 * queue: what the person goes through, for the crew's previous and next on a TV. */
	lead(p: Place, queue?: number[], take = false): Promise<void> {
		this.#turn++;
		this.gone = null;
		this.#first = undefined;
		this.#next = { ...p, queue, take: take || !!this.#next?.take };
		this.#wake?.();
		return (this.#moving ??= this.#move().finally(() => (this.#moving = null)));
	}
	async #move() {
		while (this.#next) {
			const move = this.#next;
			const { year, mode, id, take, queue } = move;
			this.#next = null;
			try {
				await this.#change('PUT', PATH, { year, mode, item_id: id, take, queue: take || queue !== this.#sent ? queue : undefined });
				this.#sent = queue;
				this.#at = `${mode} ${id}`;
			} catch (e) {
				if (take) throw e;
				// Refused: somebody else leads, it has ended, or the item is gone.
				if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 401) continue;
				this.lost++;
				const at = this.#at;
				await new Promise<void>((done) => {
					this.#wake = done;
					setTimeout(done, this.#every());
				});
				this.#wake = undefined;
				// Again, unless the person has gone on or away, or somebody else has moved it.
				if (this.#on && this.session?.you && this.#at === at) this.#next ??= move;
			}
		}
		await this.ask();
	}

	/** Puts the session the person leads on a TV, or back on the phone. One that fails shows
	 * in the session when it is asked for next. */
	async onTV(tv: Session['tv']): Promise<void> {
		if (!this.session) return;
		this.session = { ...this.session, tv };
		await this.#change('PUT', `${PATH}/tv`, { tv_id: tv?.id ?? null }).catch(() => this.soon());
	}

	/** Goes to the previous or next one from the item in sight, for everybody. moved hears of it
	 * before the page does; it doesn't when somebody else was faster, or there is none. */
	async step(to: 'previous' | 'next', from: number, moved: (s: Session) => void): Promise<void> {
		try {
			const { session } = await this.#change<{ session: Session }>('POST', `${PATH}/move`, { to, from });
			moved(session);
			this.#at = '';
			this.#heard(session);
		} catch (e) {
			if (!(e instanceof ApiError && e.status === 409)) throw e;
			await this.ask();
		}
	}

	async end(): Promise<void> {
		await this.#change('DELETE', PATH).catch((e) => {
			if (!(e instanceof ApiError && e.status === 409)) throw e; // somebody else leads now
		});
		await this.ask();
	}
}
