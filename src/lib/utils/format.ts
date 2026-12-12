/** Read a column by name for generic table cells; blanks render as an em dash. */
export function field(row: object, key: string): string {
	const v = (row as Record<string, unknown>)[key];
	return v === null || v === undefined || v === '' ? '—' : String(v);
}
