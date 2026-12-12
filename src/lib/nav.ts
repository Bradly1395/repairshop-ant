import type { IconName } from './components/Icon.svelte';

export interface NavItem {
	href: string;
	label: string;
	icon: IconName;
	/** Restricted to the Admin user type. */
	adminOnly?: boolean;
}

export const NAV: NavItem[] = [
	{ href: '/repairs', label: 'Repairs', icon: 'wrench' },
	{ href: '/field-jobs', label: 'Field Jobs', icon: 'truck' },
	{ href: '/customers', label: 'Customers & Devices', icon: 'users' },
	{ href: '/equipment', label: 'Equipment Registry', icon: 'monitor' },
	{ href: '/users', label: 'User Management', icon: 'shield', adminOnly: true },
	{ href: '/settings', label: 'Lookups & Settings', icon: 'settings', adminOnly: true }
];
