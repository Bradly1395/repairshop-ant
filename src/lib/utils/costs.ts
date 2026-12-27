/** Pure cost helpers shared by the line-item editor and the repairs repository. */
import { localeTag } from '../i18n';

export function round2(n: number): number {
	return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function toNumber(v: unknown, fallback = 0): number {
	const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
	return Number.isFinite(n) ? n : fallback;
}

/** quantity × unit_price, rounded to cents. */
export function lineTotal(quantity: unknown, unitPrice: unknown): number {
	return round2(toNumber(quantity) * toNumber(unitPrice));
}

export function sumParts(parts: { quantity: unknown; unit_price: unknown }[]): number {
	return round2(parts.reduce((acc, p) => acc + lineTotal(p.quantity, p.unit_price), 0));
}

/** parts_cost + labor_cost = total_cost. */
export function repairTotals(
	parts: { quantity: unknown; unit_price: unknown }[],
	laborCost: unknown
): { parts_cost: number; labor_cost: number; total_cost: number } {
	const parts_cost = sumParts(parts);
	const labor_cost = round2(toNumber(laborCost));
	return { parts_cost, labor_cost, total_cost: round2(parts_cost + labor_cost) };
}

const moneyFormatters = new Map<string, Intl.NumberFormat>();
/** USD amount formatted for the active UI locale. */
export function money(n: number | null | undefined): string {
	const tag = localeTag();
	let f = moneyFormatters.get(tag);
	if (!f) {
		f = new Intl.NumberFormat(tag, { style: 'currency', currency: 'USD' });
		moneyFormatters.set(tag, f);
	}
	return f.format(toNumber(n));
}
