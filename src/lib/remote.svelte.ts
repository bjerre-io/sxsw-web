// The phone as the remote of a TV: while one is on, what the page would play is played there
// (docver sxsw-web changes/first-version.md, "Playing on the TV"). One for the whole app, so
// that it stays on from card to card. Only ever changed in the browser.
// In a session of the crew it is one of several remotes (changes/shared-remote.md): the phone
// on which somebody tapped tells the TV, the others show what it reports and send nothing.
import { call } from './client.js';
import { keep, kept } from './kept.js';
import type { Session } from './types.js';

interface OnTV {
	state: 'playing' | 'paused' | 'ad' | 'loading' | 'ended';
	video_id: string;
	at: number;
}
interface Clip {
	act: number;
	video: string;
}
type TV = NonNullable<Session['tv']>;
const LAST = 'tv';
const COMING = 15_000; // so long somebody else's phone may take to get a clip on the TV

class Remote {
	tv: TV | null = $state.raw(null);
	/** What the TV last reported. */
	now: OnTV | null = $state.raw(null);
	/** Asked for a video, and the TV has not reported it yet. */
	waiting = $state(false);
	error = $state('');
	/** The crew has the TV's remote as well. */
	shared = $state(false);
	/** The act the TV was last told to play, by this phone or, in a session, by another. */
	act: number | null = $state(null);
	/** Another phone has just told it to. */
	expecting = $state(false);
	/** The person chose this phone over the TV. */
	here = false;

	#want: Clip | null = $state.raw(null);
	#before: string | undefined; // on the TV when it was last asked for something
	#left: TV | null = null; // plays on for the others
	#late: ReturnType<typeof setTimeout> | undefined;
	#asking: Promise<void> | null = null;
	#timer: ReturnType<typeof setTimeout> | undefined;

	/** The TV to play on: the last one used, or the only one; null when one has to be chosen. */
	async find(): Promise<TV | null> {
		const { tvs } = await call<{ tvs: TV[] }>('GET', '/me/tvs');
		const last = Number(kept(LAST));
		return tvs.find((t) => t.id === last) ?? (tvs.length === 1 ? tvs[0] : null);
	}

	use(tv: TV) {
		keep(LAST, String(tv.id));
		this.#to(tv);
	}
	#to(tv: TV) {
		if (this.tv && this.tv.id !== tv.id) this.off();
		this.#clear();
		this.tv = tv;
	}
	#clear() {
		clearTimeout(this.#timer);
		clearTimeout(this.#late);
		this.tv = this.now = this.#want = this.act = null;
		this.shared = this.expecting = this.here = false;
		this.error = '';
	}

	/** The remote of the TV the crew's session plays on. */
	join(tv: TV) {
		if (this.tv?.id !== tv.id) {
			this.release();
			this.tv = tv;
		}
		this.shared = true;
		this.#look(0);
	}
	/** The crew's remote no more; the TV plays on. */
	leave() {
		if (this.shared) this.release();
	}
	/** No remote any more, and what is on plays on. */
	release() {
		this.#left = this.tv;
		this.#clear();
	}
	/** The session is over: the remote is the person's own again, and what is on stays. */
	alone() {
		if (!this.shared) return;
		this.shared = this.expecting = false;
		if (this.now) this.#want = { act: this.act ?? 0, video: this.now.video_id };
	}
	/** Another phone has told the TV to play this act, or it is on already. */
	started(act: number) {
		if (this.act === act) return;
		this.act = act;
		this.#want = null; // what this phone asked for before is not on any more
		this.expecting = true;
		clearTimeout(this.#late);
		this.#late = setTimeout(() => (this.expecting = false), COMING);
		if (!this.#asking) this.#look(1000);
	}
	/** Somebody chose a clip. On a TV of one's own the player sends it. */
	choose(act: number, video: string) {
		if (this.tv && this.shared) this.play(act, video);
	}

	/** Back to the phone; the TV pauses. */
	off() {
		const { tv, now } = this;
		this.#clear();
		this.here = true;
		if (tv && now && now.state !== 'ended') this.#pause(tv);
	}
	#pause(tv: TV) {
		call('POST', `/me/tvs/${tv.id}/pause`).catch(() => {});
	}

	wants(video: string) {
		return this.#want?.video === video;
	}

	/** Plays a clip; of several asked for while the TV is busy with one only the last is sent. */
	play(act: number, video: string) {
		this.#want = { act, video };
		this.act = act;
		this.expecting = false;
		this.#before = this.now?.video_id ?? this.#before;
		this.error = '';
		this.waiting = true;
		this.#asking ??= this.#ask().finally(() => {
			this.#asking = null;
			this.waiting = false;
		});
	}
	async #ask() {
		let done: Clip | null = null;
		while (this.tv && this.#want && this.#want !== done) {
			const tv = this.tv;
			done = this.#want;
			try {
				const { now } = await call<{ now: OnTV }>('POST', `/me/tvs/${tv.id}/play`, { artist_id: done.act, video_id: done.video });
				if (this.tv === tv && this.#want === done) this.now = now;
				// Left while the TV was still starting: it plays for nobody.
				else if (this.tv?.id !== tv.id && this.#left !== tv) this.#pause(tv);
			} catch (e) {
				if (this.tv === tv && this.#want === done) {
					this.now = null;
					this.error = e instanceof Error ? e.message : String(e);
				}
			}
		}
		this.#look();
	}

	async toggle() {
		const tv = this.tv;
		if (!tv || !this.now) return;
		const pause = this.now.state !== 'paused';
		this.error = '';
		try {
			await call('POST', `/me/tvs/${tv.id}/${pause ? 'pause' : 'resume'}`);
			if (this.tv === tv && this.now) this.now = { ...this.now, state: pause ? 'paused' : 'playing' };
		} catch (e) {
			this.error = e instanceof Error ? e.message : String(e);
		}
		this.#look();
	}

	/** Another phone may have told the TV something: asks at once. */
	glance() {
		if (this.shared && !this.#asking) this.#look(0);
	}

	/** Asks what is on every few seconds, while the page is in sight. */
	#look(ms = 3000) {
		clearTimeout(this.#timer);
		if (!this.tv) return;
		this.#timer = setTimeout(async () => {
			const tv = this.tv;
			if (tv && !document.hidden && !this.#asking) {
				const got = await call<{ now: OnTV | null }>('GET', `/me/tvs/${tv.id}`).catch(() => null);
				if (got && this.tv === tv && !this.#asking) this.#heard(got.now);
			}
			if (this.tv === tv && !this.#asking) this.#look();
		}, ms);
	}
	#heard(now: OnTV | null) {
		if (this.error) {
			if (!now || now.video_id === this.#before) return;
			this.error = ''; // somebody else got it going
		}
		this.now = now;
	}
}
export const remote = new Remote();
