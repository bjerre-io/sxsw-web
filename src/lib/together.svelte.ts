// What the crew listens to together: asked for again and again while the page is in sight,
// and moved by the member who leads (docver sxsw-web changes/listen-together.md).
import { ApiError, call } from './client.js';
import type { Mode, Session } from './types.js';

const PATH = '/me/crew/session';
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

	#every: () => number;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#on = false;
	#turn = 0; // one more with every change: what was asked before it is not true after it
	#next: (Place & { take: boolean }) | null = null;
	#moving: Promise<void> | null = null;

	constructor(every: () => number, session?: Session | null) {
		this.#every = every;
		this.session = session;
	}

	/** Keeps asking until the function it returns is called. */
	watch(first?: () => void): () => void {
		this.#on = true;
		const seen = () => {
			clearTimeout(this.#timer);
			if (!document.hidden) this.ask();
		};
		document.addEventListener('visibilitychange', seen);
		this.ask().then(() => this.#on && first?.());
		return () => {
			this.#on = false;
			clearTimeout(this.#timer);
			document.removeEventListener('visibilitychange', seen);
		};
	}

	async ask(): Promise<void> {
		clearTimeout(this.#timer);
		const turn = this.#turn;
		try {
			const { session } = await call<{ session: Session | null }>('GET', PATH);
			if (turn === this.#turn) this.session = session;
			this.lost = 0;
		} catch {
			this.lost++;
		}
		clearTimeout(this.#timer); // another one may have been asked meanwhile
		if (this.#on && !document.hidden) this.#timer = setTimeout(() => this.ask(), this.#every());
	}

	/** Moves the crew to an item; of quick moves only the last is sent. With take the
	 * person becomes the leader. Rejects only then: a move that fails shows in the session. */
	lead(p: Place, take = false): Promise<void> {
		this.#turn++;
		this.#next = { ...p, take: take || !!this.#next?.take };
		return (this.#moving ??= this.#move().finally(() => (this.#moving = null)));
	}
	async #move() {
		while (this.#next) {
			const { year, mode, id, take } = this.#next;
			this.#next = null;
			try {
				await call('PUT', PATH, { year, mode, item_id: id, take });
			} catch (e) {
				if (take) throw e;
				if (!(e instanceof ApiError && e.status === 409)) this.lost++;
			}
			this.#turn++;
		}
		await this.ask();
	}

	async end(): Promise<void> {
		this.#turn++;
		await call('DELETE', PATH).catch((e) => {
			if (!(e instanceof ApiError && e.status === 409)) throw e; // somebody else leads now
		});
		this.#turn++;
		await this.ask();
	}
}
