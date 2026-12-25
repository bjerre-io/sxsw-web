// The phone as the remote of a TV: while one is on, what the page would play is played there
// (docver sxsw-web changes/first-version.md, "Playing on the TV"). One for the whole app, so
// that it stays on from card to card. Only ever changed in the browser.
import { call } from './client.js';
import { keep, kept } from './kept.js';
import type { TV } from './types.js';

interface OnTV {
	state: 'playing' | 'paused' | 'ad' | 'loading' | 'ended';
	video_id: string;
	at: number;
}
interface Clip {
	act: number;
	video: string;
}
const LAST = 'tv';

class Remote {
	tv: TV | null = $state.raw(null);
	/** What the TV last reported. */
	now: OnTV | null = $state.raw(null);
	/** Asked for a video, and the TV has not reported it yet. */
	waiting = $state(false);
	error = $state('');

	#want: Clip | null = null;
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
		if (this.tv && this.tv.id !== tv.id) this.off();
		this.tv = tv;
		this.now = null;
		this.error = '';
		this.#want = null;
	}

	/** Back to the phone; the TV pauses. */
	off() {
		const { tv, now } = this;
		clearTimeout(this.#timer);
		this.tv = this.now = this.#want = null;
		this.error = '';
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
				else if (this.tv?.id !== tv.id) this.#pause(tv);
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

	/** Asks what is on every few seconds, while the page is in sight. */
	#look() {
		clearTimeout(this.#timer);
		if (!this.tv) return;
		this.#timer = setTimeout(async () => {
			const tv = this.tv;
			if (tv && !document.hidden && !this.#asking && !this.error) {
				const got = await call<{ now: OnTV | null }>('GET', `/me/tvs/${tv.id}`).catch(() => null);
				if (got && this.tv === tv && !this.#asking) this.now = got.now;
			}
			if (!this.#asking) this.#look();
		}, 3000);
	}
}
export const remote = new Remote();
