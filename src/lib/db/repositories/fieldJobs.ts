import { db, nn, selectOne } from '../client';
import { round2, toNumber } from '../../utils/costs';
import type { FieldJob, FieldJobListItem, Id, Input } from '../../types';

const SELECT = `
	SELECT f.*, c.full_name AS client_name, u.full_name AS agent_name,
	       jt.description AS job_type, s.description AS status
	FROM field_jobs f
	JOIN customers c ON c.id = f.client_id
	LEFT JOIN users u ON u.id = f.user_id
	LEFT JOIN job_types jt ON jt.id = f.job_type_id
	LEFT JOIN statuses s ON s.id = f.status_id`;

export interface FieldJobFilter {
	search?: string;
	statusId?: Id | null;
	agentId?: Id | null;
}

export function listFieldJobs(f: FieldJobFilter = {}): Promise<FieldJobListItem[]> {
	const where: string[] = [];
	const params: unknown[] = [];
	if (f.search?.trim()) {
		const q = `%${f.search.trim()}%`;
		where.push('(c.full_name LIKE ? OR f.description LIKE ? OR f.errand_details LIKE ? OR jt.description LIKE ?)');
		params.push(q, q, q, q);
	}
	if (f.statusId) (where.push('f.status_id = ?'), params.push(f.statusId));
	if (f.agentId) (where.push('f.user_id = ?'), params.push(f.agentId));
	return db().select<FieldJobListItem>(
		`${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY f.date_opened DESC, f.id DESC`,
		params
	);
}

export function getFieldJob(id: Id): Promise<FieldJobListItem | null> {
	return selectOne<FieldJobListItem>(`${SELECT} WHERE f.id = ?`, [id]);
}

export async function saveFieldJob(j: Input<FieldJob>, id?: Id): Promise<Id> {
	const params = [
		nn(j.user_id),
		j.client_id,
		nn(j.job_type_id),
		j.date_opened,
		nn(j.date_closed),
		nn(j.description),
		round2(toNumber(j.total_cost)),
		nn(j.status_id),
		nn(j.errand_details),
		round2(toNumber(j.deposit))
	];
	if (id) {
		await db().execute(
			`UPDATE field_jobs SET user_id = ?, client_id = ?, job_type_id = ?, date_opened = ?, date_closed = ?,
			   description = ?, total_cost = ?, status_id = ?, errand_details = ?, deposit = ? WHERE id = ?`,
			[...params, id]
		);
		return id;
	}
	return (
		await db().execute(
			`INSERT INTO field_jobs (user_id, client_id, job_type_id, date_opened, date_closed, description,
			   total_cost, status_id, errand_details, deposit) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			params
		)
	).lastInsertId;
}

export async function deleteFieldJob(id: Id): Promise<void> {
	await db().execute('DELETE FROM field_jobs WHERE id = ?', [id]);
}
