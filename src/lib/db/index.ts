/** Public entry point for the data layer: `import { initDatabase, users, repairs } from '#lib/db'`. */
export { initDatabase, runMigrations } from './init';
export { friendlyDbError } from './client';
export { STATUS_SCOPE_BY_TABLE } from './migrations';
export * as users from './repositories/users';
export * as lookups from './repositories/lookups';
export * as customers from './repositories/customers';
export * as equipment from './repositories/equipment';
export * as repairs from './repositories/repairs';
export * as fieldJobs from './repositories/fieldJobs';
export { SYSTEM_VALUES } from './seed';
