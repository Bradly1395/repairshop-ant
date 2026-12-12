<script lang="ts">
	let {
		name,
		src = null,
		size = 32
	}: { name: string; src?: string | null; size?: number } = $props();

	let failed = $state(false);
	const initials = $derived(
		name
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((p) => p[0]?.toUpperCase())
			.join('') || '?'
	);
	// Stable hue from the name so each person keeps the same color.
	const hue = $derived([...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
	$effect(() => {
		void src;
		failed = false;
	});
</script>

{#if src && !failed}
	<img {src} alt={name} style:width="{size}px" style:height="{size}px" onerror={() => (failed = true)} />
{:else}
	<span
		class="initials"
		style:width="{size}px"
		style:height="{size}px"
		style:font-size="{Math.round(size * 0.38)}px"
		style:background="hsl({hue} 35% 88%)"
		style:color="hsl({hue} 45% 28%)">{initials}</span
	>
{/if}

<style>
	img,
	.initials {
		border-radius: 50%;
		flex: none;
		object-fit: cover;
	}
	.initials {
		display: inline-grid;
		place-items: center;
		font-weight: 700;
	}
</style>
