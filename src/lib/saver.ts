// Saving one item's rating: shown at once, sent one after the other, and taken back
// when the server doesn't have it.
import type { Rating } from './types.js';

export type Put = (r: Rating | null) => Promise<unknown>;

export class Saver {
	#saved: Rating | null;
	#wanted: Rating | null;
	#running: Promise<void> | null = null;

	constructor(
		saved: Rating | null,
		private put: Put,
		/** The rating to show instead, because saving failed. */
		private back: (r: Rating | null, why: Error) => void
	) {
		this.#saved = this.#wanted = saved;
	}

	/** Saves a rating (null clears it). Of several made while one is on its way only
	 * the last is sent. */
	set(r: Rating | null): Promise<void> {
		this.#wanted = r;
		return (this.#running ??= this.#run().finally(() => (this.#running = null)));
	}

	/** Settles when nothing is on its way; null when nothing is. */
	get busy(): Promise<void> | null {
		return this.#running;
	}

	async #run() {
		while (this.#wanted !== this.#saved) {
			const r = this.#wanted;
			try {
				await this.put(r);
				this.#saved = r;
			} catch (e) {
				if (this.#wanted !== r) continue; // changed meanwhile: that one may still work
				this.#wanted = this.#saved;
				this.back(this.#saved, e instanceof Error ? e : new Error(String(e)));
			}
		}
	}
}
