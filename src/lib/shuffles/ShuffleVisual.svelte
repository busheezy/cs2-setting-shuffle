<script lang="ts">
	import SensitivityWheel from './SensitivityWheel.svelte';
	import type { Shuffle } from './sensitivity';

	const {
		shuffle,
		sound = false,
		showHeading = true
	}: { shuffle: Shuffle; sound?: boolean; showHeading?: boolean } = $props();
	const visuals = { sensitivity: SensitivityWheel };
	const Visual = $derived(visuals[shuffle.roll.kind]);
</script>

<Visual
	min={shuffle.roll.min}
	max={shuffle.roll.max}
	dpi={shuffle.roll.dpi}
	{shuffle}
	{sound}
	{showHeading}
/>
