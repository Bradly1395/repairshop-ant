import type { IconName } from './components/Icon.svelte';
import type { MessageKey } from './i18n';

export interface NavItem {
	href: string;
	labelKey: MessageKey;
	icon: IconName;
	/** Restricted to the Admin user type. */
	adminOnly?: boolean;
}

export const NAV: NavItem[] = [
	{ href: '/repairs', labelKey: 'nav.repairs', icon: 'wrench' },
	{ href: '/field-jobs', labelKey: 'nav.fieldJobs', icon: 'truck' },
	{ href: '/customers', labelKey: 'nav.customers', icon: 'users' },
	{ href: '/equipment', labelKey: 'nav.equipment', icon: 'monitor' },
	{ href: '/users', labelKey: 'nav.users', icon: 'shield', adminOnly: true },
	{ href: '/settings', labelKey: 'nav.settings', icon: 'settings', adminOnly: true }
];
