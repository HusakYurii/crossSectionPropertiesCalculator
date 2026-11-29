/** `<prefix> N` with the smallest N >= 1 that no name in `existing` uses, e.g. "Cross-section 3" */
export function nextNumberedName(prefix: string, existing: readonly string[]): string {
	const used = new Set(existing);
	let n = 1;
	while (used.has(`${prefix} ${n}`)) n++;
	return `${prefix} ${n}`;
}
