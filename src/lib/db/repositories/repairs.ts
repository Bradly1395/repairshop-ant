/**
 * Repair tickets and their part line items.
 * Costs are always recomputed here from the line items (never trusted from the caller):
 *   total_price = quantity × unit_price;  parts_cost = Σ total_price;  total_cost = parts + labor.
 */
import { db, nn, scalar, selectOne } from '../client';
import { tl } from '../../i18n';
import { lineTotal, repairTotals, toNumber } from '../../utils/costs';
import type { Id, RepairInput, RepairListItem, RepairPart, RepairPartDraft } from '../../types';

const SELECT = `
	SELECT r.*,
	       c.full_name AS client_name, c.phone AS client_phone,
	       et.description AS equipment_type,
	       NULLIF(TRIM(COALESCE(e.make, '') || ' ' || COALESCE(e.model, '')), '') AS equipment_label,
	       s.description AS status,
	       ur.full_name AS received_by, up.full_name AS repaired_by, ut.full_name AS returned_by
	FROM repairs r
	JOIN customers c ON c.id = r.client_id
	LEFT JOIN equipment e ON e.id = r.equipment_id
	LEFT JOIN equipment_types et ON et.id = e.type_id
	LEFT JOIN statuses s ON s.id = r.status_id
	LEFT JOIN users ur ON ur.id = r.user_id_received
	LEFT JOIN users up ON up.id = r.user_id_repaired
	LEFT JOIN users ut ON ut.id = r.user_id_returned`;

/** Localized "Type · Make Model" label for a repair row, or '' when no device is attached. */
export function repairEquipmentLabel(r: {
	equipment_type?: string | null;
	equipment_label?: string | null;
}): string {
	return [r.equipment_type ? tl(r.equipment_type) : '', r.equipment_label ?? '']
		.filter(Boolean)
		.join(' · ');
}

export interface RepairFilter {
	search?: string;
	statusId?: Id | null;
	/** Hide Returned / Cancelled tickets. */
	openOnly?: boolean;
	technicianId?: Id | null;
	clientId?: Id | null;
}

export function listRepairs(f: RepairFilter = {}): Promise<RepairListItem[]> {
	const where: string[] = [];
	const params: unknown[] = [];
	if (f.search?.trim()) {
		const q = `%${f.search.trim()}%`;
		where.push(
			`(r.ticket_number LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ? OR e.serial_number LIKE ?
			  OR e.make LIKE ? OR e.model LIKE ? OR r.initial_complaint LIKE ? OR r.invoice_number LIKE ?)`
		);
		params.push(q, q, q, q, q, q, q, q);
	}
	if (f.statusId) (where.push('r.status_id = ?'), params.push(f.statusId));
	if (f.technicianId) (where.push('r.user_id_repaired = ?'), params.push(f.technicianId));
	if (f.clientId) (where.push('r.client_id = ?'), params.push(f.clientId));
	if (f.openOnly) where.push(`COALESCE(s.description, '') NOT IN ('Returned', 'Cancelled')`);
	return db().select<RepairListItem>(
		`${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY r.date_opened DESC, r.id DESC`,
		params
	);
}

export function getRepair(id: Id): Promise<RepairListItem | null> {
	return selectOne<RepairListItem>(`${SELECT} WHERE r.id = ?`, [id]);
}

export function getRepairParts(repairId: Id): Promise<RepairPart[]> {
	return db().select<RepairPart>('SELECT * FROM repair_parts WHERE repair_id = ? ORDER BY id', [
		repairId
	]);
}

/** Next ticket number, e.g. R-2026-00042 (AUTOINCREMENT ids are never reused). */
export async function nextTicketNumber(year = new Date().getFullYear()): Promise<string> {
	const next =
		(await scalar<number>(
			"SELECT COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'repairs'), 0) + 1"
		)) ?? 1;
	return `R-${year}-${String(next).padStart(5, '0')}`;
}

function cleanParts(parts: RepairPartDraft[]): RepairPartDraft[] {
	return parts
		.filter((p) => p.part_name?.trim())
		.map((p) => ({
			part_name: p.part_name.trim(),
			quantity: toNumber(p.quantity),
			unit_price: toNumber(p.unit_price),
			total_price: lineTotal(p.quantity, p.unit_price)
		}));
}

function rowParams(r: RepairInput, totals: ReturnType<typeof repairTotals>): unknown[] {
	return [
		r.date_opened,
		nn(r.user_id_received),
		nn(r.user_id_repaired),
		nn(r.user_id_returned),
		r.client_id,
		nn(r.equipment_id),
		nn(r.status_id),
		nn(r.accessories_included),
		nn(r.device_password),
		nn(r.initial_complaint),
		nn(r.diagnosis),
		nn(r.repair_details),
		totals.parts_cost,
		totals.labor_cost,
		totals.total_cost,
		nn(r.date_repaired),
		nn(r.date_returned),
		nn(r.invoice_number)
	];
}

async function replaceParts(repairId: Id, parts: RepairPartDraft[]): Promise<void> {
	const c = db();
	await c.execute('DELETE FROM repair_parts WHERE repair_id = ?', [repairId]);
	for (const p of parts)
		await c.execute(
			'INSERT INTO repair_parts (repair_id, part_name, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)',
			[repairId, p.part_name, p.quantity, p.unit_price, p.total_price]
		);
}

/** Create or update a ticket together with its line items. Returns the repair id. */
export async function saveRepair(r: RepairInput, parts: RepairPartDraft[], id?: Id): Promise<Id> {
	const clean = cleanParts(parts);
	const totals = repairTotals(clean, r.labor_cost);
	const c = db();
	if (id) {
		await c.execute(
			`UPDATE repairs SET date_opened = ?, user_id_received = ?, user_id_repaired = ?, user_id_returned = ?,
			   client_id = ?, equipment_id = ?, status_id = ?, accessories_included = ?, device_password = ?,
			   initial_complaint = ?, diagnosis = ?, repair_details = ?, parts_cost = ?, labor_cost = ?,
			   total_cost = ?, date_repaired = ?, date_returned = ?, invoice_number = ?
			 WHERE id = ?`,
			[...rowParams(r, totals), id]
		);
		if (r.ticket_number?.trim())
			await c.execute('UPDATE repairs SET ticket_number = ? WHERE id = ?', [r.ticket_number.trim(), id]);
		await replaceParts(id, clean);
		return id;
	}
	const ticket = r.ticket_number?.trim() || (await nextTicketNumber());
	const res = await c.execute(
		`INSERT INTO repairs (ticket_number, date_opened, user_id_received, user_id_repaired, user_id_returned,
		   client_id, equipment_id, status_id, accessories_included, device_password, initial_complaint,
		   diagnosis, repair_details, parts_cost, labor_cost, total_cost, date_repaired, date_returned, invoice_number)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[ticket, ...rowParams(r, totals)]
	);
	await replaceParts(res.lastInsertId, clean);
	return res.lastInsertId;
}

/** Line items are removed automatically via ON DELETE CASCADE. */
export async function deleteRepair(id: Id): Promise<void> {
	await db().execute('DELETE FROM repairs WHERE id = ?', [id]);
}
