// Small choices kept on this device. A browser may refuse (private mode): then a choice
// lasts for the visit only.
export function kept(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}
/** The same for this visit only, as when the page is loaded again. */
export const visit = {
	get(key: string): string | null {
		try {
			return sessionStorage.getItem(key);
		} catch {
			return null;
		}
	},
	set(key: string, value: string) {
		try {
			sessionStorage.setItem(key, value);
		} catch {
			/* not after a reload, then */
		}
	}
};
export function keep(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		/* for this visit only */
	}
}
