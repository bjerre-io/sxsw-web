// Moving things in a list's order.

/** The order with id put just before another item; null puts it at the end. */
export function moveBefore(order: number[], id: number, before: number | null): number[] {
	if (id === before || !order.includes(id)) return order;
	const rest = order.filter((x) => x !== id);
	const at = before === null ? rest.length : rest.indexOf(before);
	return at < 0 ? order : [...rest.slice(0, at), id, ...rest.slice(at)];
}

/** As moveBefore, for a list of which only some items are shown: past the last shown
 * item means just after it, not after the hidden ones that follow. */
export function moveShown(order: number[], shown: number[], id: number, before: number | null): number[] {
	if (before === null) {
		const last = shown.filter((x) => x !== id).at(-1);
		if (last === undefined) return order;
		const rest = order.filter((x) => x !== id);
		before = rest[rest.indexOf(last) + 1] ?? null;
	}
	return moveBefore(order, id, before);
}

/** The order with id back where it was before: after the nearest of those that stood
 * before it and are still there. */
export function putBack(order: number[], was: number[], id: number): number[] {
	const rest = order.filter((x) => x !== id);
	const before = was.slice(0, Math.max(was.indexOf(id), 0)).findLast((x) => rest.includes(x));
	const at = before === undefined ? 0 : rest.indexOf(before) + 1;
	return [...rest.slice(0, at), id, ...rest.slice(at)];
}
