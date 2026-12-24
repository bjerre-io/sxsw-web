// How facts are written on a card.
import type { Video } from './types.js';

const whole = new Intl.NumberFormat('en');
export const num = (n: number) => whole.format(n);

/** "Sat 13 March" for a date, anything else ("spring", "2026") as it is. */
export function day(s: string): string {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
	const d = new Date(s + 'T00:00:00Z');
	if (isNaN(+d)) return s;
	return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '');
}

export const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

export interface Tab {
	id: string;
	label: string;
	title: string | null;
}

const KINDS = [
	{ kind: 'sxsw', label: 'SXSW', max: 1 },
	{ kind: 'popular', label: 'Popular', max: 3 },
	{ kind: 'live', label: 'Live', max: 2 }
] as const;

/** The tabs of a card's player: SXSW, Popular (up to 3), Live (up to 2). */
export function tabs(videos: Video[] | null): Tab[] {
	return KINDS.flatMap(({ kind, label, max }) =>
		(videos ?? [])
			.filter((v) => v.kind === kind && /^[\w-]{11}$/.test(v.video_id))
			.slice(0, max)
			.map((v, i) => ({ id: v.video_id, label: i ? `${label} ${i + 1}` : label, title: v.title }))
	);
}
