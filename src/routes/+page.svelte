<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { requestShuffle, watchShuffle } from '$lib/shuffle-client';
	import ShuffleVisual from '$lib/shuffles/ShuffleVisual.svelte';
	import SensitivityWheel from '$lib/shuffles/SensitivityWheel.svelte';
	import { formatSensitivity, rollDuration, type Shuffle } from '$lib/shuffles/sensitivity';

	let range = $state<Pick<Shuffle['roll'], 'min' | 'max' | 'dpi'> | null>(null);
	let shuffle = $state<Shuffle | null>(null);
	let pending = $state(false);
	let connectionError = $state('');
	let actionError = $state('');
	let executeKey = $state('');
	const busy = $derived(pending || shuffle?.status === 'rolling');
	const message = $derived.by(() => {
		const error = connectionError || actionError;
		if (error) {
			return error;
		}
		if (shuffle?.status === 'failed') {
			return 'Config could not be saved. Check the server output path.';
		}
		if (shuffle?.executionError) {
			return shuffle.executionError;
		}
		return '';
	});

	onMount(() =>
		watchShuffle(
			(snapshot) => {
				connectionError = '';
				range = snapshot.range;
				executeKey = snapshot.executeKey;
				const next = snapshot.shuffle;
				if (!next) {
					if (
						shuffle?.status !== 'rolling' ||
						Date.now() - shuffle.roll.startedAt >= rollDuration
					) {
						shuffle = null;
					}
					return;
				}
				if (shuffle && next.roll.startedAt < shuffle.roll.startedAt) {
					return;
				}
				if (hasShuffleChanged(next)) {
					shuffle = next;
				}
			},
			(error) => {
				connectionError = error;
			}
		)
	);

	function hasShuffleChanged(next: Shuffle) {
		return (
			next.roll.id !== shuffle?.roll.id ||
			next.status !== shuffle.status ||
			next.confirmedAt !== shuffle.confirmedAt
		);
	}

	async function shuffleSettings() {
		if (busy || !range || connectionError) {
			return;
		}
		pending = true;
		actionError = '';
		try {
			shuffle = await requestShuffle();
		} catch (error) {
			if (error instanceof Error) {
				actionError = error.message;
			} else {
				actionError = 'Could not start the shuffle.';
			}
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Settings Shuffle | Control Room</title>
	<meta name="description" content="Control the Settings Shuffle OBS overlay." />
</svelte:head>

<main>
	<header>
		<h1>Mouse Sensitivity Shuffle</h1>
		<a href={resolve('/overlay')} target="_blank" rel="noreferrer">OBS overlay</a>
	</header>

	<div class="layout">
		<section aria-label="Shuffle controls">
			<div class="actions">
				<button onclick={shuffleSettings} disabled={busy || !range || !!connectionError}>
					{#if busy}
						Shuffling...
					{:else}
						Shuffle
					{/if}
				</button>
				<form action={resolve('/api/config')} method="get">
					<input type="hidden" name="id" value={shuffle?.roll.id ?? ''} />
					<button
						class="download"
						disabled={shuffle?.status !== 'ready' || busy || !!connectionError}
					>
						Download config
					</button>
				</form>
			</div>
			{#if message}
				<p class="error" role="status">{message}</p>
			{:else if shuffle?.status === 'ready'}
				<p class="config-status" role="status">
					{#if shuffle.sentAt !== undefined}
						<span class="confirmed">Sent {executeKey} via Pico</span>
					{:else if shuffle.confirmedAt === undefined}
						{#if executeKey}
							<span>Press <kbd>{executeKey}</kbd> in CS2</span>
						{/if}
					{:else}
						<span class="confirmed">Confirmed via {executeKey}</span>
					{/if}
					<code>sensitivity {formatSensitivity(Math.abs(shuffle.roll.value))}</code>
					{#if shuffle.roll.value < 0}
						<span>Inverted Y</span>
					{/if}
				</p>
			{/if}
		</section>

		<section aria-label="Shuffle preview">
			{#if shuffle}
				{#key shuffle.roll.id}
					<ShuffleVisual {shuffle} showHeading={false} />
				{/key}
			{:else if range}
				<SensitivityWheel min={range.min} max={range.max} dpi={range.dpi} showHeading={false} />
			{/if}
		</section>
	</div>
</main>

<style>
	:global(*) {
		box-sizing: border-box;
	}
	:global(body) {
		margin: 0;
		background: #10151e;
		color: #edf3fa;
		font-family: 'Segoe UI', sans-serif;
	}

	main {
		--accent: #bfe3ff;
		max-width: 840px;
		margin: 0 auto;
		padding: 28px 20px;
	}

	header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		border-bottom: 1px solid #303d50;
		padding-bottom: 16px;
	}

	h1 {
		margin: 0;
		font-size: 22px;
	}
	a {
		color: #bccce0;
	}
	a:hover {
		color: var(--accent);
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: center;
		gap: 24px;
		margin-top: 28px;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	button {
		min-height: 42px;
		padding: 0 12px;
		border: 1px solid transparent;
		border-radius: 6px;
		background: var(--accent);
		color: #101b2b;
		font:
			600 14px 'Segoe UI',
			sans-serif;
		cursor: pointer;
	}
	.download {
		background: #1c2635;
		border-color: #43536a;
		color: #e5edf8;
	}
	button:hover:not(:disabled) {
		filter: brightness(1.12);
	}
	button:disabled {
		cursor: default;
		opacity: 0.45;
	}
	:is(button, a):focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 4px;
	}
	p {
		margin: 14px 0 0;
		font-size: 14px;
	}
	.error {
		color: #ffb5b5;
	}
	.config-status {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 12px;
	}
	kbd {
		padding: 2px 4px;
		border: 1px solid #586b85;
		border-radius: 4px;
		background: #1c2635;
		color: #edf3fa;
		font-size: 0.9em;
	}
	.confirmed {
		color: var(--accent);
		font-weight: 600;
	}
	code {
		color: var(--accent);
	}

	@media (max-width: 640px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
</style>
