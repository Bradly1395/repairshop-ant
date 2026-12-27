<script lang="ts" module>
	type Tone = 'green' | 'amber' | 'blue' | 'red' | 'slate' | 'violet';

	/** Keyword → tone. Unknown statuses fall back to slate so new lookup values still render. */
	const RULES: [RegExp, Tone][] = [
		[/^(active|completed|returned|ready|with customer)/i, 'green'],
		[/(awaiting|diagnos|scheduled|inactive|pending)/i, 'amber'],
		[/(in repair|in progress|received|in shop)/i, 'blue'],
		[/(disabled|cancel|void)/i, 'red'],
		[/(retired)/i, 'slate']
	];

	export function statusTone(description: string | null | undefined): Tone {
		if (!description) return 'slate';
		return RULES.find(([re]) => re.test(description))?.[1] ?? 'violet';
	}
</script>

<script lang="ts">
	import { tl } from '../i18n';

	let { status }: { status: string | null | undefined } = $props();
	const tone = $derived(statusTone(status));
</script>

{#if status}
	<span class="pill {tone}"><i></i>{tl(status)}</span>
{:else}
	<span class="muted">—</span>
{/if}

<style>
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 1px 8px 1px 7px;
		border-radius: 999px;
		font-size: 11.5px;
		font-weight: 600;
		white-space: nowrap;
		border: 1px solid;
	}
	i {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: currentColor;
	}
	.green { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
	.amber { background: #fffbeb; color: #b45309; border-color: #fde68a; }
	.blue { background: #eff6ff; color: #1d4ed8; border-color: #bfdbfe; }
	.red { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
	.slate { background: #f1f5f9; color: #475569; border-color: #cbd5e1; }
	.violet { background: #f5f3ff; color: #6d28d9; border-color: #ddd6fe; }
</style>
