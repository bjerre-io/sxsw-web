// What the sxsw service answers (sxsw-mcp internal/api), as far as this app uses it.

export type Mode = 'music' | 'films' | 'speakers';
export type Triage = 'must' | 'maybe' | 'skip';
export type Kind = 'artist' | 'film' | 'speaker';

export interface Rating {
	triage: Triage;
	stars: number | null;
	note: string | null;
}

export interface Item {
	id: number;
	name: string;
	genre: string | null;
	detail: string | null;
	country: string | null;
	thumbnail: string | null;
	rating: Rating | null;
}

export interface Filter {
	genre?: string;
	/** A style of the Discogs genre in `genre`. */
	style?: string;
	/** `genre` is one of SXSW's own words, not a Discogs genre. */
	listed?: boolean;
	/** Items without any genre. */
	none?: boolean;
	q?: string;
}

export interface GenreCount {
	genre: string;
	count: number;
	styles?: { style: string; count: number }[];
}

export interface Facets {
	items: number;
	genres: GenreCount[];
	listed?: GenreCount[];
	none: number;
}

export interface List {
	id: number;
	year: number;
	mode: Mode;
	name: string;
	filter: Filter;
	count: number;
	rated: number;
	/** The item the person was on, and its place from 1; null before the first one. */
	position: number | null;
	index: number | null;
}

export interface FullList extends List {
	items: Item[];
	/** Items that match the list's filter now and weren't there when it was made. */
	new: Item[];
}

export interface Dated {
	title: string;
	date: string | null;
}

export interface Video {
	video_id: string;
	kind: 'sxsw' | 'popular' | 'live';
	title: string | null;
}

export interface Artist {
	id: number;
	name: string;
	country: string | null;
	hometown: string | null;
	genre: string | null;
	showcase: { date: string | null; venue: string | null } | null;
	latest_release: Dated | null;
	upcoming_release: Dated | null;
	listening: {
		lastfm: { listeners: number | null; plays: number | null } | null;
		deezer: { fans: number | null } | null;
	} | null;
	tags: Record<string, { tag: string; weight: number | null }[]> | null;
	similar_in_lineup: { artist_id: number; name: string }[] | null;
	style: { genre: string; style: string | null } | null;
	sound: { line: string } | null;
	videos: Video[] | null;
}

export interface Film {
	id: number;
	name: string;
	genre: string | null;
	directors: string | null;
	premiere_status: string | null;
	theater_release_date: string | null;
	streaming: Record<string, string> | null;
}

export interface Speaker {
	id: number;
	name: string;
	genre: string | null;
	role: string | null;
	event: string | null;
	session: { title: string | null; type: string | null; date: string | null; venue: string | null } | null;
	latest_work: string | null;
	upcoming_work: Dated | null;
}

export const MODES: { mode: Mode; label: string; one: string; many: string; kind: Kind; path: string }[] = [
	{ mode: 'music', label: 'Music', one: 'act', many: 'acts', kind: 'artist', path: 'artists' },
	{ mode: 'films', label: 'Films', one: 'film', many: 'films', kind: 'film', path: 'films' },
	{ mode: 'speakers', label: 'Speakers', one: 'speaker', many: 'speakers', kind: 'speaker', path: 'speakers' }
];
export const modeOf = (m: string | null | undefined) => MODES.find((x) => x.mode === m) ?? MODES[0];

export const TRIAGES: { triage: Triage; label: string; mark: string }[] = [
	{ triage: 'must', label: 'Must', mark: '✓' },
	{ triage: 'maybe', label: 'Maybe', mark: '?' },
	{ triage: 'skip', label: 'Skip', mark: '✕' }
];
