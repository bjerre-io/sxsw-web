// Small choices kept on this device. A browser may refuse (private mode): then a choice
// lasts for the visit only.
export function kept(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}
export function keep(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		/* for this visit only */
	}
}
