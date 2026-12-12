/** Cached lookup tables. Call `lookupStore.load()` after any change in Settings. */
import { loadAllLookups } from '../db/repositories/lookups';
import type { EquipmentType, JobType, Status, StatusType, UserType } from '../types';

class LookupStore {
	userTypes = $state<UserType[]>([]);
	statuses = $state<Status[]>([]);
	equipmentTypes = $state<EquipmentType[]>([]);
	jobTypes = $state<JobType[]>([]);

	async load(): Promise<void> {
		const l = await loadAllLookups();
		this.userTypes = l.userTypes;
		this.statuses = l.statuses;
		this.equipmentTypes = l.equipmentTypes;
		this.jobTypes = l.jobTypes;
	}

	/** Statuses for one scope only — the single source for every status dropdown. */
	statusesFor(type: StatusType): Status[] {
		return this.statuses.filter((s) => s.status_type === type);
	}

	statusId(type: StatusType, description: string): number | null {
		return (
			this.statuses.find(
				(s) => s.status_type === type && s.description.toLowerCase() === description.toLowerCase()
			)?.id ?? null
		);
	}

	firstStatusId(type: StatusType): number | null {
		return this.statusesFor(type)[0]?.id ?? null;
	}

	userTypeId(description: string): number | null {
		return this.userTypes.find((u) => u.description === description)?.id ?? null;
	}
}

export const lookupStore = new LookupStore();
