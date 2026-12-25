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

/** An average in words: where it is between skip (0) and must (2). */
export const words = (a: number) => (a === 2 ? 'must' : a === 1 ? 'maybe' : a === 0 ? 'skip' : a > 1 ? 'between maybe and must' : 'between skip and maybe');

export const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

export interface Tab {
	id: string;
	label: string;
	title: string | null;
	seconds: number | null;
}

const KINDS = [
	{ kind: 'sxsw', label: 'SXSW', max: 1 },
	{ kind: 'popular', label: 'Popular', max: 3 },
	{ kind: 'live', label: 'Live', max: 2 }
] as const;

/** The tabs of a card's player: SXSW, Popular (up to 3), Live (up to 2); all there are
 * for listening deeper. */
export function tabs(videos: Video[] | null, all = false): Tab[] {
	return KINDS.flatMap(({ kind, label, max }) =>
		(videos ?? [])
			.filter((v) => v.kind === kind && /^[\w-]{11}$/.test(v.video_id))
			.slice(0, all ? undefined : max)
			.map((v, i) => ({ id: v.video_id, label: i ? `${label} ${i + 1}` : label, title: v.title, seconds: v.duration_s ?? null }))
	);
}

/** 3:05, 1:02:03 */
export function length(seconds: number): string {
	const two = (n: number) => String(n).padStart(2, '0');
	const h = Math.floor(seconds / 3600);
	const m = Math.floor(seconds / 60) % 60;
	return h ? `${h}:${two(m)}:${two(seconds % 60)}` : `${m}:${two(seconds % 60)}`;
}

/** Where a film streams, as the tracker names the services. */
export const STREAMS: Record<string, string> = {
	netflix: 'Netflix',
	hulu_disney_plus: 'Hulu / Disney+',
	prime_video: 'Prime Video',
	apple_tv_plus: 'Apple TV+',
	max: 'HBO Max',
	peacock: 'Peacock',
	other: 'Elsewhere'
};

/** The pages an act may have elsewhere, in the order their icons are shown. */
const SITES: Record<string, string> = {
	spotify: 'Spotify',
	bandcamp: 'Bandcamp',
	apple: 'Apple Music',
	soundcloud: 'SoundCloud',
	youtube: 'YouTube',
	deezer: 'Deezer',
	tidal: 'Tidal',
	site: 'Own site',
	instagram: 'Instagram'
};

/** An act's own pages elsewhere, one for each service. Spotify's is the playlist it makes of the act, where it is known. */
export function services(act: { name: string; links: { site: string; url: string }[] | null }): { site: string; url: string; label: string }[] {
	const at = (site: string) => act.links?.find((l) => l.site === site && l.url.startsWith('https://'))?.url;
	return Object.entries(SITES).flatMap(([site, label]) => {
		const list = site === 'spotify' && at('spotify_playlist');
		const url = list || at(site);
		return url ? [{ site, url, label: list ? `This Is ${act.name} on Spotify` : label }] : [];
	});
}

/** A path of this app, to go back to; null for anything that could lead elsewhere. */
export const local = (path: string | null) => (path && /^\/(?![/\\])[\w\-./?=&%+*]*$/.test(path) ? path : null);
