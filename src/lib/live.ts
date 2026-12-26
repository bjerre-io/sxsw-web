// The connection on which the crew's room says that something changed (docver sxsw-web
// changes/live.md). It is made again and again while it is wanted; without it one asks.
const BEAT = 25_000; // between pings, which keep the connection and show that it is one
const PATIENCE = 10_000; // for an answer, and for connecting
const LONGEST = 30_000; // between attempts

export class Live {
	up = false;
	#heard: (what: string) => void;
	#turned: () => void;
	#here: (names: string[]) => void;
	#socket: WebSocket | undefined;
	#wanted = false;
	#tries = 0;
	#next: ReturnType<typeof setTimeout> | undefined; // the next ping, or attempt
	#late: ReturnType<typeof setTimeout> | undefined;

	/** heard: something changed. turned: it is up now, or no longer. here: who of the crew is. */
	constructor(heard: (what: string) => void, turned: () => void, here: (names: string[]) => void = () => {}) {
		this.#heard = heard;
		this.#turned = turned;
		this.#here = here;
	}

	start() {
		if (this.#wanted) return;
		this.#wanted = true;
		this.#tries = 0;
		this.#connect();
	}
	stop() {
		this.#wanted = false;
		this.#close();
	}

	#close() {
		const s = this.#socket;
		this.#socket = undefined;
		this.up = false;
		clearTimeout(this.#next);
		clearTimeout(this.#late);
		s?.close();
	}
	#connect() {
		const s = (this.#socket = new WebSocket(location.origin.replace(/^http/, 'ws') + '/live'));
		const lost = () => {
			if (s !== this.#socket) return;
			const was = this.up;
			this.#close();
			// Not all phones at the same moment.
			this.#next = setTimeout(() => this.#connect(), Math.min(LONGEST, 1000 * 2 ** this.#tries++) * (0.75 + Math.random() / 2));
			if (was) this.#turned();
		};
		const beat = () => {
			this.#next = setTimeout(() => {
				this.#late = setTimeout(lost, PATIENCE);
				s.send('ping');
				beat();
			}, BEAT);
		};
		this.#late = setTimeout(lost, PATIENCE);
		s.onclose = lost;
		s.onopen = () => {
			if (s !== this.#socket) return;
			clearTimeout(this.#late);
			this.up = true;
			beat();
			this.#turned();
		};
		s.onmessage = (e) => {
			if (s !== this.#socket) return;
			clearTimeout(this.#late);
			this.#tries = 0; // it works, and not only the connecting
			if (e.data === 'pong') return;
			try {
				const { changed, here } = JSON.parse(e.data);
				if (here) this.#here(here);
				else if (changed === 'connection') lost(); // over: another one, if the person may
				else this.#heard(changed);
			} catch {
				// not for this version of the app
			}
		};
	}
}
