// What the sxsw service answers (sxsw-mcp internal/api), as far as this app uses it.

export type Mode = 'music' | 'films' | 'speakers';
export type Triage = 'must' | 'maybe' | 'skip';
export type Kind = 'artist' | 'film' | 'speaker';

export interface Rating {
	/** null: stars or a note only. Rated is what has one. */
	triage: Triage | null;
	stars: number | null;
	note: string | null;
	/** The crew may read the note. */
	note_shared?: boolean;
}

/** A few people who rate together (/me/crew). */
export interface Crew {
	name: string;
	members: { name: string; you: boolean }[];
	/** Invites that can still be used. */
	invites: number;
}

/** One of them (/me/crew/invites); email null: a join link. */
export interface OpenInvite {
	id: number;
	email: string | null;
	expires: string;
}

/** What an invite shows before joining. */
export interface Invited {
	crew: string;
	from: string;
	members: string[];
}

/** One for the address the person signed in with (/me/invites). */
export interface ForMe extends Invited {
	id: number;
}

/** How the crew sees one item. Until the person has rated it themselves (for_you), they
 * get only who has rated it: the server leaves everything else out. */
export interface Look {
	group: 'agreed' | 'close' | 'split' | 'waiting';
	for_you: boolean;
	result: Triage | null;
	/** Must 2, maybe 1, skip 0. */
	average: number | null;
	stars: number | null;
	ratings: { name: string; you: boolean; rated: boolean; triage: Triage | null; stars: number | null; note: string | null }[];
	decision: { triage: Triage; note: string | null; by: string | null; changed: boolean } | null;
}

export interface Item {
	id: number;
	name: string;
	genre: string | null;
	/** The genres it counts under, where genre may be a style of one. */
	genres: string[];
	detail: string | null;
	country: string | null;
	thumbnail: string | null;
	rating: Rating | null;
	/** In a list: it came in by itself a short while ago, and isn't rated. */
	new?: boolean;
}

export type Shared = Item & Look;

/** A page on the web about an act. probable: less sure that it is this act. */
export interface PressPage {
	doc_id: number;
	url: string;
	kind: string;
	outlet: string;
	title: string | null;
	published: string | null;
	rating: string | null;
	match: 'confirmed' | 'probable';
}

/** What the web says about an act (/artists/{id}/research). */
export interface Research {
	/** text: every sentence ends in [n], a citation; null when it is not to be shown. */
	summary: { text: string | null; status: 'ok' | 'thin' | 'needs_review'; citations: (PressPage & { n: number })[] } | null;
	pages: { bio: PressPage[]; national: PressPage[]; local: PressPage[]; label: PressPage[] };
	local_press: boolean;
}

/** A paired TV; mine: the person paired it, else somebody in their crew. */
export interface TV {
	id: number;
	name: string;
	mine: boolean;
}

/** What the crew listens to together now (/me/crew/session). */
export interface Session {
	leader: string;
	you: boolean;
	year: number;
	mode: Mode;
	item: Item;
	/** How many of the members have rated it. */
	rated: number;
	members: number;
	/** The TV it plays on, null: the leader's phone. On one, anybody can go to the previous or next. */
	tv: { id: number; name: string } | null;
	previous: boolean;
	next: boolean;
}

/** What fits one of the picks (everything without any), and the keyword as well. */
export interface Filter {
	picks?: Pick[];
	q?: string;
}

/** One choice: a genre, one of SXSW's own words, or what has no genre. */
export interface Pick {
	genre?: string;
	/** Styles of the genre, one of which is enough; none: the whole genre. */
	styles?: string[];
	listed?: string;
	none?: boolean;
}

interface GenreCount {
	genre: string;
	count: number;
	styles?: { style: string; count: number }[];
}

export interface Facets {
	items: number;
	genres: GenreCount[];
	listed?: GenreCount[];
	none: number;
	/** Music: how many showcases have a known lineup. */
	showcases?: number;
}

export interface List {
	id: number;
	year: number;
	mode: Mode;
	name: string;
	filter: Filter;
	/** Made from no filter: nothing comes into it by itself. */
	fixed: boolean;
	count: number;
	rated: number;
	/** How many are marked as new. */
	arrived: number;
	/** The item the person was on, and its place from 1; null before the first one. */
	position: number | null;
	index: number | null;
	mine: boolean;
	shared: boolean;
	/** What the crew calls the owner of a shared list. */
	by: string | null;
}

export interface FullList extends List {
	items: Item[];
}

interface Dated {
	title: string;
	date: string | null;
}

export interface Video {
	video_id: string;
	kind: 'sxsw' | 'popular' | 'live';
	title: string | null;
	duration_s?: number | null;
}

export interface Artist {
	id: number;
	name: string;
	year: number;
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
	sound_neighbours: { artist_id: number | null; name: string }[] | null;
	videos: Video[] | null;
	/** The showcases it plays, by date. */
	bills: { id: number; name: string; date: string | null; start_time: string | null; venue: string | null; set_time: string | null; others: string[] }[] | null;
	/** The act's own pages elsewhere, places to listen first. */
	links: { site: string; url: string }[] | null;
}

/** A bill with what it is ranked by (/me/showcases). */
export interface Showcase {
	id: number;
	year: number;
	name: string;
	official: boolean;
	host: string | null;
	date: string | null;
	start_time: string | null;
	end_time: string | null;
	venue: string | null;
	address: string | null;
	url: string | null;
	/** In the order they play; item is null for one that is not in SXSW's lineup. */
	acts: { name: string; set_time: string | null; item: Item | null }[];
	standing: {
		/** The mean of its best three acts, must 2 to skip 0; null: too few rated. */
		score: number | null;
		musts: number;
		counted: number;
		acts: number;
		left_out: number;
	};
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

export const TRIAGES: { triage: Triage; label: string }[] = [
	{ triage: 'must', label: 'Must' },
	{ triage: 'maybe', label: 'Maybe' },
	{ triage: 'skip', label: 'Skip' }
];
