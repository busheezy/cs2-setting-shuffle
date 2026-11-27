<script lang="ts">
	import { onMount } from 'svelte';
	import { fade, type TransitionConfig } from 'svelte/transition';
	import { cubicOut, cubicIn } from 'svelte/easing';
	import { watchShuffle } from '$lib/shuffle-client';
	import { dropDuration, resultDuration, type Shuffle } from '$lib/shuffles/sensitivity';
	import ShuffleVisual from '$lib/shuffles/ShuffleVisual.svelte';

	let active = $state<Shuffle | null>(null);
	const visibleShuffles = $derived.by(() => {
		if (!active) {
			return [];
		}
		return [active];
	});

	function wheelEnter(node: Element): TransitionConfig {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return fade(node, { duration: 180 });
		}

		return {
			duration: dropDuration,
			easing: cubicOut,
			css: (progress, remaining) => {
				const x = -180 * remaining;
				const y = -720 * remaining;
				const tilt = -32 * remaining;
				const scale = 0.65 + 0.35 * progress;
				const opacity = Math.min(1, progress * 1.6);

				return `transform: translate(${String(x)}px, ${String(y)}px) rotate(${String(tilt)}deg) scale(${String(scale)}); opacity: ${String(opacity)};`;
			}
		};
	}

	function wheelExit(node: Element): TransitionConfig {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			return fade(node, { duration: 180 });
		}

		return {
			duration: 760,
			css: (_, progress) => {
				const lift = cubicIn(progress);
				const x = 220 * lift;
				const y = -540 * lift;
				const tilt = 42 * lift;
				const scale = 1 - 0.46 * lift;
				const opacity = 1 - Math.min(1, lift * 1.35);

				return `transform: translate(${String(x)}px, ${String(y)}px) rotate(${String(tilt)}deg) scale(${String(scale)}); opacity: ${String(opacity)};`;
			}
		};
	}

	onMount(() =>
		watchShuffle(
			({ shuffle }) => {
				if (
					!shuffle ||
					(shuffle.completedAt && Date.now() - shuffle.completedAt >= resultDuration)
				) {
					active = null;
					return;
				}
				if (active?.roll.id !== shuffle.roll.id || active.status !== shuffle.status) {
					active = shuffle;
				}
			},
			() => undefined
		)
	);
</script>

<svelte:head><title>Settings Shuffle | OBS Overlay</title></svelte:head>

<main>
	{#each visibleShuffles as visibleShuffle (visibleShuffle.roll.id)}
		<div class="drop" in:wheelEnter|global out:wheelExit|global>
			<ShuffleVisual shuffle={visibleShuffle} sound />
		</div>
	{/each}
</main>

<style>
	:global(html),
	:global(body) {
		margin: 0;
		overflow: hidden;
		background: transparent;
	}
	:global(*) {
		box-sizing: border-box;
	}
	main {
		display: grid;
		place-items: center;
		width: 1920px;
		height: 1080px;
		overflow: hidden;
	}
	.drop {
		grid-area: 1 / 1;
		width: 460px;
	}
	@media (prefers-reduced-motion: reduce) {
		.drop {
			transform: none !important;
		}
	}
</style>
