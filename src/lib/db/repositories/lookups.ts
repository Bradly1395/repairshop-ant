/** Lookup tables: user_types, equipment_types, statuses, job_types. */
import { db, nn, scalar } from '../client';
import type {
	EquipmentType,
	Id,
	JobType,
	JobTypeListItem,
	Lookups,
	Status,
	StatusType,
	UserType
} from '../../types';

/** Description-only lookup tables share one implementation. Table names are whitelisted. */
type SimpleTable = 'user_types' | 'equipment_types';

/** Where each lookup is referenced, used to show usage counts and block unsafe deletes. */
const USAGE: Record<string, { table: string; column: string }[]> = {
	user_types: [{ table: 'users', column: 'user_type_id' }],
	equipment_types: [{ table: 'equipment', column: 'type_id' }],
	job_types: [{ table: 'field_jobs', column: 'job_type_id' }],
	statuses: [
		{ table: 'users', column: 'status_id' },
		{ table: 'equipment', column: 'status_id' },
		{ table: 'repairs', column: 'status_id' },
		{ table: 'field_jobs', column: 'status_id' },
		{ table: 'job_types', column: 'status_id' }
	]
};

export async function usageCount(lookup: keyof typeof USAGE | string, id: Id): Promise<number> {
	let total = 0;
	for (const u of USAGE[lookup] ?? [])
		total += (await scalar<number>(`SELECT COUNT(*) FROM ${u.table} WHERE ${u.column} = ?`, [id])) ?? 0;
	return total;
}

// ── simple tables ──
export function listSimple<T extends UserType | EquipmentType>(table: SimpleTable): Promise<T[]> {
	return db().select<T>(`SELECT id, description FROM ${table} ORDER BY description`);
}
export async function createSimple(table: SimpleTable, description: string): Promise<Id> {
	return (await db().execute(`INSERT INTO ${table} (description) VALUES (?)`, [description.trim()]))
		.lastInsertId;
}
export async function updateSimple(table: SimpleTable, id: Id, description: string): Promise<void> {
	await db().execute(`UPDATE ${table} SET description = ? WHERE id = ?`, [description.trim(), id]);
}
export async function deleteSimple(table: SimpleTable, id: Id): Promise<void> {
	await db().execute(`DELETE FROM ${table} WHERE id = ?`, [id]);
}

// ── statuses ──
export function listStatuses(type?: StatusType): Promise<Status[]> {
	return type
		? db().select<Status>('SELECT * FROM statuses WHERE status_type = ? ORDER BY id', [type])
		: db().select<Status>('SELECT * FROM statuses ORDER BY status_type, id');
}
export async function createStatus(status_type: StatusType, description: string): Promise<Id> {
	return (
		await db().execute('INSERT INTO statuses (status_type, description) VALUES (?, ?)', [
			status_type,
			description.trim()
		])
	).lastInsertId;
}
/** The scope of an existing status is fixed — changing it would break rows that reference it. */
export async function updateStatus(id: Id, description: string): Promise<void> {
	await db().execute('UPDATE statuses SET description = ? WHERE id = ?', [description.trim(), id]);
}
export async function deleteStatus(id: Id): Promise<void> {
	await db().execute('DELETE FROM statuses WHERE id = ?', [id]);
}

// ── job types ──
export function listJobTypes(): Promise<JobTypeListItem[]> {
	return db().select<JobTypeListItem>(
		`SELECT jt.*, s.description AS status FROM job_types jt
		 LEFT JOIN statuses s ON s.id = jt.status_id ORDER BY jt.description`
	);
}
export async function saveJobType(jt: Omit<JobType, 'id'>, id?: Id): Promise<Id> {
	const params = [jt.description.trim(), Number(jt.initial_price) || 0, nn(jt.status_id)];
	if (id) {
		await db().execute(
			'UPDATE job_types SET description = ?, initial_price = ?, status_id = ? WHERE id = ?',
			[...params, id]
		);
		return id;
	}
	return (
		await db().execute(
			'INSERT INTO job_types (description, initial_price, status_id) VALUES (?, ?, ?)',
			params
		)
	).lastInsertId;
}
export async function deleteJobType(id: Id): Promise<void> {
	await db().execute('DELETE FROM job_types WHERE id = ?', [id]);
}

export async function loadAllLookups(): Promise<Lookups> {
	const [userTypes, statuses, equipmentTypes, jobTypes] = await Promise.all([
		listSimple<UserType>('user_types'),
		listStatuses(),
		listSimple<EquipmentType>('equipment_types'),
		db().select<JobType>('SELECT * FROM job_types ORDER BY description')
	]);
	return { userTypes, statuses, equipmentTypes, jobTypes };
}
