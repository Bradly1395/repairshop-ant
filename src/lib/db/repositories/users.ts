/** Staff accounts. Password hashes never leave this module except via `getAuthRecord`. */
import { db, nn, selectOne, scalar } from '../client';
import { hashPassword } from '../../auth/password';
import type { Id, SafeUser, User, UserInput } from '../../types';

const SAFE_SELECT = `
	SELECT u.id, u.full_name, u.user_name, u.user_type_id, u.status_id, u.email, u.phone,
	       u.image_url, u.created_at,
	       ut.description AS user_type, s.description AS status
	FROM users u
	JOIN user_types ut ON ut.id = u.user_type_id
	JOIN statuses   s  ON s.id  = u.status_id`;

export interface UserFilter {
	search?: string;
	userTypeId?: Id | null;
}

export async function listUsers(filter: UserFilter = {}): Promise<SafeUser[]> {
	const where: string[] = [];
	const params: unknown[] = [];
	if (filter.search?.trim()) {
		const q = `%${filter.search.trim()}%`;
		where.push('(u.full_name LIKE ? OR u.user_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)');
		params.push(q, q, q, q);
	}
	if (filter.userTypeId) {
		where.push('u.user_type_id = ?');
		params.push(filter.userTypeId);
	}
	const sql = `${SAFE_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY u.full_name`;
	return db().select<SafeUser>(sql, params);
}

/** Users eligible to be assigned work (active status), for technician/agent dropdowns. */
export async function listAssignableUsers(): Promise<SafeUser[]> {
	return db().select<SafeUser>(`${SAFE_SELECT} WHERE s.description = 'Active' ORDER BY u.full_name`);
}

export async function getUser(id: Id): Promise<SafeUser | null> {
	return selectOne<SafeUser>(`${SAFE_SELECT} WHERE u.id = ?`, [id]);
}

/** Only for the auth service: includes the password hash. */
export async function getAuthRecord(userName: string): Promise<(User & { status: string }) | null> {
	return selectOne<User & { status: string }>(
		`SELECT u.*, s.description AS status FROM users u
		 JOIN statuses s ON s.id = u.status_id WHERE u.user_name = ? COLLATE NOCASE`,
		[userName.trim()]
	);
}

export async function userNameTaken(userName: string, excludeId?: Id): Promise<boolean> {
	const n = await scalar<number>(
		'SELECT COUNT(*) FROM users WHERE user_name = ? COLLATE NOCASE AND id <> ?',
		[userName.trim(), excludeId ?? -1]
	);
	return (n ?? 0) > 0;
}

export async function createUser(input: UserInput, password: string): Promise<Id> {
	const hash = await hashPassword(password);
	const r = await db().execute(
		`INSERT INTO users (full_name, user_name, pass_hash, user_type_id, status_id, email, phone, image_url)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			input.full_name.trim(),
			input.user_name.trim(),
			hash,
			input.user_type_id,
			input.status_id,
			nn(input.email),
			nn(input.phone),
			nn(input.image_url)
		]
	);
	return r.lastInsertId;
}

export async function updateUser(id: Id, input: UserInput): Promise<void> {
	await db().execute(
		`UPDATE users SET full_name = ?, user_name = ?, user_type_id = ?, status_id = ?,
		        email = ?, phone = ?, image_url = ? WHERE id = ?`,
		[
			input.full_name.trim(),
			input.user_name.trim(),
			input.user_type_id,
			input.status_id,
			nn(input.email),
			nn(input.phone),
			nn(input.image_url),
			id
		]
	);
}

export async function setPassword(id: Id, password: string): Promise<void> {
	const hash = await hashPassword(password);
	await db().execute('UPDATE users SET pass_hash = ? WHERE id = ?', [hash, id]);
}

/** Number of active Admin accounts, optionally ignoring one user (to guard against lock-out). */
export async function countActiveAdmins(excludeId?: Id): Promise<number> {
	return (
		(await scalar<number>(
			`SELECT COUNT(*) FROM users u
			 JOIN user_types ut ON ut.id = u.user_type_id
			 JOIN statuses s ON s.id = u.status_id
			 WHERE ut.description = 'Admin' AND s.description = 'Active' AND u.id <> ?`,
			[excludeId ?? -1]
		)) ?? 0
	);
}
