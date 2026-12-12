/**
 * Per-view filter state. Kept in a module-level store so filters survive navigating between views.
 */
import type { Id } from '../types';

export type UserRoleFilter = 'all' | 'Admin' | 'Technician' | 'Reception' | 'Field Agent';

class Filters {
	users = $state<{ search: string; role: UserRoleFilter }>({ search: '', role: 'all' });
	repairs = $state<{ search: string; statusId: Id | null; openOnly: boolean; technicianId: Id | null }>({
		search: '',
		statusId: null,
		openOnly: true,
		technicianId: null
	});
	fieldJobs = $state<{ search: string; statusId: Id | null; agentId: Id | null }>({
		search: '',
		statusId: null,
		agentId: null
	});
	customers = $state<{ search: string }>({ search: '' });
	equipment = $state<{ search: string; typeId: Id | null; statusId: Id | null }>({
		search: '',
		typeId: null,
		statusId: null
	});
}

export const filters = new Filters();
