import { db, nn, selectOne } from '../client';
import { t, tl } from '../../i18n';
import type { Equipment, EquipmentListItem, Id, Input } from '../../types';

const SELECT = `
	SELECT e.*, c.full_name AS client_name, et.description AS type, s.description AS status
	FROM equipment e
	JOIN customers c ON c.id = e.client_id
	LEFT JOIN equipment_types et ON et.id = e.type_id
	LEFT JOIN statuses s ON s.id = e.status_id`;

export interface EquipmentFilter {
	search?: string;
	clientId?: Id | null;
	typeId?: Id | null;
	statusId?: Id | null;
}

export function listEquipment(f: EquipmentFilter = {}): Promise<EquipmentListItem[]> {
	const where: string[] = [];
	const params: unknown[] = [];
	if (f.search?.trim()) {
		const q = `%${f.search.trim()}%`;
		where.push(
			'(e.make LIKE ? OR e.model LIKE ? OR e.serial_number LIKE ? OR c.full_name LIKE ? OR e.cpu LIKE ?)'
		);
		params.push(q, q, q, q, q);
	}
	if (f.clientId) (where.push('e.client_id = ?'), params.push(f.clientId));
	if (f.typeId) (where.push('e.type_id = ?'), params.push(f.typeId));
	if (f.statusId) (where.push('e.status_id = ?'), params.push(f.statusId));
	return db().select<EquipmentListItem>(
		`${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY c.full_name, e.make, e.model`,
		params
	);
}

export function getEquipment(id: Id): Promise<EquipmentListItem | null> {
	return selectOne<EquipmentListItem>(`${SELECT} WHERE e.id = ?`, [id]);
}

/** Human-readable device label, e.g. "Laptop · Dell Latitude 5420 (S/N: ABC123)". */
export function equipmentLabel(e: Partial<EquipmentListItem>): string {
	const name = [e.make, e.model].filter(Boolean).join(' ') || t('common.unnamedDevice');
	return `${e.type ? tl(e.type) + ' · ' : ''}${name}${e.serial_number ? ` (${t('wo.sn', { sn: e.serial_number })})` : ''}`;
}

export async function saveEquipment(e: Input<Equipment>, id?: Id): Promise<Id> {
	const params = [
		e.client_id,
		nn(e.type_id),
		nn(e.make),
		nn(e.model),
		nn(e.serial_number),
		nn(e.cpu),
		nn(e.ram),
		nn(e.drive),
		nn(e.condition_notes),
		nn(e.status_id)
	];
	if (id) {
		await db().execute(
			`UPDATE equipment SET client_id = ?, type_id = ?, make = ?, model = ?, serial_number = ?,
			   cpu = ?, ram = ?, drive = ?, condition_notes = ?, status_id = ? WHERE id = ?`,
			[...params, id]
		);
		return id;
	}
	return (
		await db().execute(
			`INSERT INTO equipment (client_id, type_id, make, model, serial_number, cpu, ram, drive, condition_notes, status_id)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			params
		)
	).lastInsertId;
}

export async function deleteEquipment(id: Id): Promise<void> {
	await db().execute('DELETE FROM equipment WHERE id = ?', [id]);
}
