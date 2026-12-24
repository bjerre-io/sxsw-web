// The cited summary of an act and the pages behind it, asked for once per act. Most acts have
// none yet, and a card is complete without: a failure is no news to the person.
import { call } from './client.js';
import type { PressPage, Research } from './types.js';

const asked = new Map<number, Promise<Research | null>>();

export function research(act: number): Promise<Research | null> {
	let p = asked.get(act);
	if (!p) {
		p = call<Research>('GET', `/artists/${act}/research`).catch(() => {
			asked.delete(act); // tried again the next time
			return null;
		});
		asked.set(act, p);
	}
	return p;
}

export type Piece = string | (PressPage & { n: number });

/** A summary in pieces: text, and the citations in it. One without its page is left out. */
export function pieces(summary: Research['summary']): Piece[] {
	if (!summary?.text) return [];
	return summary.text
		.split(/(\s*\[\d+\])/)
		.map((x) => {
			const n = /^\s*\[(\d+)\]$/.exec(x);
			return n ? (summary.citations.find((c) => c.n === Number(n[1]) && c.url.startsWith('https://')) ?? '') : x;
		})
		.filter((x) => x !== '');
}
